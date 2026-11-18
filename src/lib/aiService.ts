import { supabase } from './supabase';
import type { SummaryType, FollowUpQa, ExamSource, ExamFormat, ExamDifficulty, ExamQuestionData, StudentAnswer } from '@/types';

interface SummarizeResponse {
  content: string;
  summaryId: string | null;
  wordCount: number;
}

interface SummarizeError {
  error: string;
  setupRequired?: boolean;
  envVar?: string;
  instructions?: string;
}

type AiError = SummarizeError;

async function getAuthHeader(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Not authenticated');
  return `Bearer ${session.access_token}`;
}

export async function generateSummary(
  text: string,
  summaryType: SummaryType,
  title?: string,
  materialId?: string,
): Promise<SummarizeResponse> {
  const authHeader = await getAuthHeader();
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  const response = await fetch(`${supabaseUrl}/functions/v1/summarize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({ text, summaryType, title, materialId }),
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    const err = data as SummarizeError;
    if (err.setupRequired) {
      throw new Error(`AI_NOT_CONFIGURED:${err.envVar}:${err.instructions || ''}`);
    }
    throw new Error(err.error || `Summarization failed (${response.status})`);
  }

  return data as SummarizeResponse;
}

export async function askFollowUp(
  question: string,
  summaryContent: string,
  sourceText?: string,
  history?: FollowUpQa[],
): Promise<string> {
  const authHeader = await getAuthHeader();
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  const response = await fetch(`${supabaseUrl}/functions/v1/follow-up`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({
      question,
      summaryContent,
      sourceText,
      history: history?.map((h) => ({ question: h.question, answer: h.answer })),
    }),
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    const err = data as SummarizeError;
    if (err.setupRequired) {
      throw new Error(`AI_NOT_CONFIGURED:${err.envVar}:${err.instructions || ''}`);
    }
    throw new Error(err.error || `Follow-up failed (${response.status})`);
  }

  return data.answer as string;
}

// ===== Quiz & Examination =====

interface GenerateQuizResponse {
  examinationId: string | null;
  questions: ExamQuestionData[];
  questionCount: number;
}

interface GradedAnswerResult {
  question_index: number;
  question_type: 'objective' | 'theory';
  answer: string | null;
  is_correct: boolean;
  awarded_marks: number;
  max_marks: number;
  feedback: string;
}

interface GradeExamResponse {
  gradedAnswers: GradedAnswerResult[];
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  performanceAssessment: string;
  durationSeconds: number;
}

export async function generateQuiz(params: {
  sourceType: ExamSource;
  sourceContent: string;
  sourceTitle: string;
  format: ExamFormat;
  difficulty: ExamDifficulty;
  questionCount: number;
}): Promise<GenerateQuizResponse> {
  const authHeader = await getAuthHeader();
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  const response = await fetch(`${supabaseUrl}/functions/v1/generate-quiz`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(params),
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    const err = data as AiError;
    if (err.setupRequired) {
      throw new Error(`AI_NOT_CONFIGURED:${err.envVar}:${err.instructions || ''}`);
    }
    throw new Error(err.error || `Quiz generation failed (${response.status})`);
  }

  return data as GenerateQuizResponse;
}

export async function gradeExam(params: {
  examinationId: string;
  studentAnswers: StudentAnswer[];
  questions: ExamQuestionData[];
  durationSeconds: number;
}): Promise<GradeExamResponse> {
  const authHeader = await getAuthHeader();
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  const response = await fetch(`${supabaseUrl}/functions/v1/grade-exam`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(params),
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    const err = data as AiError;
    if (err.setupRequired) {
      throw new Error(`AI_NOT_CONFIGURED:${err.envVar}:${err.instructions || ''}`);
    }
    throw new Error(err.error || `Grading failed (${response.status})`);
  }

  return data as GradeExamResponse;
}
