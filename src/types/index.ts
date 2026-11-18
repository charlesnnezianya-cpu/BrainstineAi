export type Theme = 'light' | 'dark' | 'system';

export type SummaryType = 'short' | 'detailed' | 'comprehensive';

export type MaterialType = 'pdf' | 'image' | 'text' | 'audio';

export type MaterialStatus = 'pending' | 'processing' | 'ready' | 'failed';

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  theme_preference: Theme;
  created_at: string;
  updated_at: string;
}

export interface Material {
  id: string;
  user_id: string;
  title: string;
  type: MaterialType;
  status: MaterialStatus;
  storage_path: string | null;
  file_size: number | null;
  mime_type: string | null;
  extracted_text: string | null;
  word_count: number | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface Summary {
  id: string;
  user_id: string;
  material_id: string | null;
  title: string;
  summary_type: SummaryType;
  content: string;
  source_text_preview: string | null;
  word_count: number | null;
  is_saved: boolean;
  revision_notes: string | null;
  follow_up_history: FollowUpQa[];
  created_at: string;
  updated_at: string;
}

export interface FollowUpQa {
  question: string;
  answer: string;
  timestamp: string;
}

// ===== Quiz & Examination Types =====

export type ExamFormat = 'objective' | 'theory' | 'mixed';
export type ExamDifficulty = 'easy' | 'intermediate' | 'advanced' | 'mixed';
export type ExamStatus = 'in_progress' | 'completed' | 'abandoned';
export type QuestionType = 'objective' | 'theory';
export type ExamSource = 'material' | 'summary' | 'text' | 'topic';

export interface ObjectiveQuestion {
  type: 'objective';
  question: string;
  options: { A: string; B: string; C: string; D: string };
  correct_answer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface TheoryQuestion {
  type: 'theory';
  question: string;
  expected_answer: string;
  marking_criteria: string;
  max_marks: number;
}

export type ExamQuestionData = ObjectiveQuestion | TheoryQuestion;

export interface StudentAnswer {
  question_index: number;
  question_type: QuestionType;
  // For objective: 'A' | 'B' | 'C' | 'D' | null
  // For theory: the student's written answer string
  answer: string | null;
}

export interface GradedAnswer extends StudentAnswer {
  is_correct: boolean;
  awarded_marks: number;
  max_marks: number;
  feedback: string;
}

export interface Examination {
  id: string;
  user_id: string;
  title: string;
  format: ExamFormat;
  difficulty: ExamDifficulty;
  question_count: number;
  source_type: ExamSource;
  source_ref: string | null;
  status: ExamStatus;
  questions: ExamQuestionData[];
  student_answers: StudentAnswer[];
  graded_answers: GradedAnswer[] | null;
  score: number | null;
  max_score: number | null;
  percentage: number | null;
  duration_seconds: number | null;
  started_at: string;
  submitted_at: string | null;
  performance_assessment: string | null;
  created_at: string;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile>;
        Update: Partial<Profile>;
      };
      materials: {
        Row: Material;
        Insert: Partial<Material>;
        Update: Partial<Material>;
      };
      summaries: {
        Row: Summary;
        Insert: Partial<Summary>;
        Update: Partial<Summary>;
      };
      examinations: {
        Row: Examination;
        Insert: Partial<Examination>;
        Update: Partial<Examination>;
      };
    };
  };
}
