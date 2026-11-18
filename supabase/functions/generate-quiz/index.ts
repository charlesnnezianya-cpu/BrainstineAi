import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

interface GenerateQuizRequest {
  sourceType: "material" | "summary" | "text" | "topic";
  sourceContent: string;
  sourceTitle: string;
  format: "objective" | "theory" | "mixed";
  difficulty: "easy" | "intermediate" | "advanced" | "mixed";
  questionCount: number;
}

function buildSystemPrompt(format: string, difficulty: string, count: number): string {
  const difficultyMap: Record<string, string> = {
    easy: "straightforward questions that test basic recall and understanding",
    intermediate: "moderate questions that require comprehension and application of concepts",
    advanced: "challenging questions that test deep understanding, analysis, and synthesis",
    mixed: "a balanced mix of easy, intermediate, and advanced questions",
  };

  const difficultyDesc = difficultyMap[difficulty] || difficultyMap.mixed;

  let formatInstructions = "";
  if (format === "objective") {
    formatInstructions = `Generate exactly ${count} multiple-choice questions. Each question must have four options labeled A, B, C, and D with exactly one correct answer.`;
  } else if (format === "theory") {
    formatInstructions = `Generate exactly ${count} theory questions (a mix of short-answer and long-answer questions) that test understanding, explanation, and application. Each question must include an expected answer and marking criteria.`;
  } else {
    const objCount = Math.ceil(count / 2);
    const theoryCount = count - objCount;
    formatInstructions = `Generate exactly ${count} questions: ${objCount} multiple-choice questions (with options A, B, C, D and one correct answer) and ${theoryCount} theory questions (with expected answers and marking criteria). Mix them in a random order.`;
  }

  return `You are Brainstine, an expert academic quiz and examination generator. Your task is to generate high-quality, academically meaningful assessment questions.

${formatInstructions}

Difficulty: ${difficultyDesc}.

Rules:
- Base ALL questions strictly on the provided study material. Do not invent information or ask about topics not covered.
- Ensure questions are clear, well-structured, and academically appropriate.
- Avoid repetitive or poorly worded questions.
- For objective questions: ensure each question has exactly one defensible correct answer. Make distractors plausible but clearly incorrect.
- For theory questions: provide a thorough expected answer and clear marking criteria indicating how marks should be awarded.
- Generate a helpful explanation for each objective question that explains why the correct answer is right and why other options are wrong.

You MUST respond with ONLY valid JSON in this exact format (no markdown, no code fences, no commentary outside JSON):

{
  "questions": [
    ${format === "theory" ? `{
      "type": "theory",
      "question": "The question text",
      "expected_answer": "A model answer demonstrating what a full-marks response should contain",
      "marking_criteria": "Breakdown of how marks are awarded (e.g., 2 marks for defining X, 3 marks for explaining Y)",
      "max_marks": 10
    }` : ""}${format === "objective" ? `{
      "type": "objective",
      "question": "The question text",
      "options": { "A": "Option A text", "B": "Option B text", "C": "Option C text", "D": "Option D text" },
      "correct_answer": "A",
      "explanation": "Explanation of why A is correct and why B, C, D are incorrect"
    }` : ""}${format === "mixed" ? `{
      "type": "objective",
      "question": "The question text",
      "options": { "A": "Option A text", "B": "Option B text", "C": "Option C text", "D": "Option D text" },
      "correct_answer": "A",
      "explanation": "Explanation of why A is correct"
    },
    {
      "type": "theory",
      "question": "The question text",
      "expected_answer": "A model answer",
      "marking_criteria": "How marks are awarded",
      "max_marks": 10
    }` : ""}
  ]
}

Important: Return ONLY the JSON object. No markdown fences, no explanatory text before or after.`;
}

async function callOpenAI(systemPrompt: string, userContent: string): Promise<string> {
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
      temperature: 0.5,
      max_tokens: 4096,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("No content returned from AI provider");
  return content;
}

function parseQuestions(raw: string): unknown[] {
  // Strip markdown code fences if present
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "");
  }
  const parsed = JSON.parse(cleaned);
  if (!parsed.questions || !Array.isArray(parsed.questions)) {
    throw new Error("AI response missing 'questions' array");
  }
  return parsed.questions;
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

    const body: GenerateQuizRequest = await req.json();
    const { sourceType, sourceContent, sourceTitle, format, difficulty, questionCount } = body;

    if (!sourceContent || sourceContent.trim().length < 10) {
      return new Response(JSON.stringify({ error: "Source content is too short to generate meaningful questions." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (![10, 20, 30, 40].includes(questionCount)) {
      return new Response(JSON.stringify({ error: "Question count must be 10, 20, 30, or 40." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!OPENAI_API_KEY) {
      return new Response(JSON.stringify({
        error: "AI service is not configured. The OPENAI_API_KEY secret is missing.",
        setupRequired: true, envVar: "OPENAI_API_KEY",
        instructions: "Add your OpenAI API key as a secret named OPENAI_API_KEY in Supabase project settings under Edge Functions > Secrets.",
      }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // For large source content, truncate to stay within token limits
    const maxSourceLength = 12000;
    const truncatedContent = sourceContent.length > maxSourceLength
      ? sourceContent.slice(0, maxSourceLength) + "\n\n[Content truncated for processing...]"
      : sourceContent;

    const systemPrompt = buildSystemPrompt(format, difficulty, questionCount);
    const userContent = `Study material title: ${sourceTitle}\n\nStudy material content:\n${truncatedContent}\n\nGenerate ${questionCount} ${format} questions at ${difficulty} difficulty level based on this material.`;

    const rawResponse = await callOpenAI(systemPrompt, userContent);
    const questions = parseQuestions(rawResponse);

    if (questions.length === 0) {
      throw new Error("AI generated no questions. Please try again.");
    }

    // Authenticate and save examination
    const supabaseAnon = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user } } = await supabaseAnon.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: examRow, error: dbError } = await supabase
      .from("examinations")
      .insert({
        user_id: user.id,
        title: sourceTitle || "Untitled Quiz",
        format,
        difficulty,
        question_count: questions.length,
        source_type: sourceType,
        source_ref: null,
        status: "in_progress",
        questions: questions,
        student_answers: [],
      })
      .select("id")
      .single();

    if (dbError) {
      console.error("Database error saving examination:", dbError);
    }

    return new Response(JSON.stringify({
      examinationId: examRow?.id || null,
      questions,
      questionCount: questions.length,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("Generate quiz error:", err);
    return new Response(JSON.stringify({ error: err.message || "An unexpected error occurred during quiz generation." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
