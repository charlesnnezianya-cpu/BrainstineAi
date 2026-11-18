import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

interface ObjectiveAnswer {
  question_index: number;
  question_type: "objective";
  answer: string | null;
}

interface TheoryAnswer {
  question_index: number;
  question_type: "theory";
  answer: string | null;
}

type StudentAnswer = ObjectiveAnswer | TheoryAnswer;

interface ObjectiveQuestion {
  type: "objective";
  question: string;
  options: { A: string; B: string; C: string; D: string };
  correct_answer: "A" | "B" | "C" | "D";
  explanation: string;
}

interface TheoryQuestion {
  type: "theory";
  question: string;
  expected_answer: string;
  marking_criteria: string;
  max_marks: number;
}

type ExamQuestion = ObjectiveQuestion | TheoryQuestion;

interface GradeExamRequest {
  examinationId: string;
  studentAnswers: StudentAnswer[];
  questions: ExamQuestion[];
  durationSeconds: number;
}

interface GradedObjective {
  question_index: number;
  question_type: "objective";
  answer: string | null;
  is_correct: boolean;
  awarded_marks: number;
  max_marks: number;
  feedback: string;
}

interface GradedTheory {
  question_index: number;
  question_type: "theory";
  answer: string | null;
  is_correct: boolean;
  awarded_marks: number;
  max_marks: number;
  feedback: string;
}

type GradedAnswer = GradedObjective | GradedTheory;

async function gradeTheoryWithAI(
  question: TheoryQuestion,
  studentAnswer: string,
): Promise<{ awarded_marks: number; feedback: string }> {
  const systemPrompt = `You are Brainstine, an expert academic examiner. Evaluate the student's answer against the expected answer and marking criteria.

Rules:
- Be fair and constructive. Award marks based on how well the answer addresses the key points.
- Provide specific feedback explaining what the student got right, what they missed, and how they could improve.
- Clearly identify any important missing points.
- This is an automated evaluation, not guaranteed official academic marking. Be encouraging but honest.
- Return ONLY valid JSON (no markdown, no code fences):

{
  "awarded_marks": <number, between 0 and ${question.max_marks}>,
  "feedback": "<detailed feedback as a string>"
}`;

  const userContent = `Question: ${question.question}

Expected answer: ${question.expected_answer}

Marking criteria: ${question.marking_criteria}
Maximum marks: ${question.max_marks}

Student's answer: ${studentAnswer || "[No answer provided]"}

Evaluate this answer and award appropriate marks out of ${question.max_marks}.`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      temperature: 0.2,
      max_tokens: 1024,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI grading error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("No grading response from AI");

  let cleaned = content.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "");
  }
  const parsed = JSON.parse(cleaned);
  const awarded = Math.max(0, Math.min(question.max_marks, Math.round(parsed.awarded_marks || 0)));
  return { awarded_marks: awarded, feedback: parsed.feedback || "No feedback available." };
}

async function generatePerformanceAssessment(
  percentage: number,
  totalQuestions: number,
  correctCount: number,
  incorrectCount: number,
  unansweredCount: number,
): Promise<string> {
  const systemPrompt = `You are Brainstine, an expert academic advisor. Provide a brief, encouraging performance assessment for a student who just completed an examination.

Return 2-3 sentences of constructive feedback. Be specific about strengths and areas for improvement. Be encouraging but honest. Do not use markdown formatting — just plain text.`;

  const userContent = `Examination results:
- Total questions: ${totalQuestions}
- Correct answers: ${correctCount}
- Incorrect answers: ${incorrectCount}
- Unanswered questions: ${unansweredCount}
- Percentage: ${percentage}%

Provide a brief performance assessment.`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      temperature: 0.4,
      max_tokens: 256,
    }),
  });

  if (!response.ok) return "Performance assessment unavailable.";
  const data = await response.json();
  return data.choices?.[0]?.message?.content || "Performance assessment unavailable.";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body: GradeExamRequest = await req.json();
    const { examinationId, studentAnswers, questions, durationSeconds } = body;

    if (!examinationId || !questions || !Array.isArray(questions)) {
      return new Response(JSON.stringify({ error: "Missing required fields." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Grade objective questions automatically
    const gradedAnswers: GradedAnswer[] = [];
    let totalScore = 0;
    let maxScore = 0;

    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      const studentAnswer = studentAnswers.find((a) => a.question_index === i);

      if (question.type === "objective") {
        const q = question as ObjectiveQuestion;
        const selectedAnswer = studentAnswer?.answer || null;
        const isCorrect = selectedAnswer !== null && selectedAnswer === q.correct_answer;
        const marks = isCorrect ? 1 : 0;
        totalScore += marks;
        maxScore += 1;
        gradedAnswers.push({
          question_index: i,
          question_type: "objective",
          answer: selectedAnswer,
          is_correct: isCorrect,
          awarded_marks: marks,
          max_marks: 1,
          feedback: isCorrect
            ? "Correct!"
            : selectedAnswer === null
              ? "No answer provided."
              : `Incorrect. The correct answer is ${q.correct_answer}.`,
        });
      } else if (question.type === "theory") {
        const q = question as TheoryQuestion;
        const studentText = studentAnswer?.answer || null;

        if (!OPENAI_API_KEY) {
          // Cannot grade theory without AI — give 0 with explanation
          gradedAnswers.push({
            question_index: i,
            question_type: "theory",
            answer: studentText,
            is_correct: false,
            awarded_marks: 0,
            max_marks: q.max_marks,
            feedback: "AI grading is not configured. This answer could not be evaluated. Add the OPENAI_API_KEY secret to enable theory grading.",
          });
          maxScore += q.max_marks;
        } else if (!studentText || studentText.trim().length < 2) {
          gradedAnswers.push({
            question_index: i,
            question_type: "theory",
            answer: studentText,
            is_correct: false,
            awarded_marks: 0,
            max_marks: q.max_marks,
            feedback: "No answer provided. Review the expected answer below to understand what was required.",
          });
          maxScore += q.max_marks;
        } else {
          const result = await gradeTheoryWithAI(q, studentText);
          totalScore += result.awarded_marks;
          maxScore += q.max_marks;
          gradedAnswers.push({
            question_index: i,
            question_type: "theory",
            answer: studentText,
            is_correct: result.awarded_marks >= q.max_marks * 0.5,
            awarded_marks: result.awarded_marks,
            max_marks: q.max_marks,
            feedback: result.feedback,
          });
        }
      }
    }

    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 1000) / 10 : 0;
    const correctCount = gradedAnswers.filter((a) => a.is_correct).length;
    const incorrectCount = gradedAnswers.filter((a) => !a.is_correct && a.answer !== null).length;
    const unansweredCount = gradedAnswers.filter((a) => a.answer === null || a.answer === "").length;

    // Generate performance assessment
    let performanceAssessment = "";
    if (OPENAI_API_KEY) {
      try {
        performanceAssessment = await generatePerformanceAssessment(
          percentage, questions.length, correctCount, incorrectCount, unansweredCount,
        );
      } catch {
        performanceAssessment = "Performance assessment unavailable.";
      }
    } else {
      performanceAssessment = `You scored ${percentage}% on this examination. ${correctCount} correct, ${incorrectCount} incorrect, ${unansweredCount} unanswered.`;
    }

    // Save to database
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { error: dbError } = await supabase
      .from("examinations")
      .update({
        status: "completed",
        student_answers: studentAnswers,
        graded_answers: gradedAnswers,
        score: totalScore,
        max_score: maxScore,
        percentage: percentage,
        duration_seconds: durationSeconds,
        submitted_at: new Date().toISOString(),
        performance_assessment: performanceAssessment,
      })
      .eq("id", examinationId);

    if (dbError) {
      console.error("Database error saving grades:", dbError);
    }

    return new Response(JSON.stringify({
      gradedAnswers,
      score: totalScore,
      maxScore,
      percentage,
      correctCount,
      incorrectCount,
      unansweredCount,
      performanceAssessment,
      durationSeconds,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("Grade exam error:", err);
    return new Response(JSON.stringify({ error: err.message || "An unexpected error occurred during grading." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
