import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Flag,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Circle,
  Send,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { gradeExam } from '@/lib/aiService';
import { useToast } from '@/components/ToastProvider';
import { FullPageSpinner } from '@/components/Spinner';
import type { Examination, ExamQuestionData, StudentAnswer } from '@/types';

export default function ExamPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [exam, setExam] = useState<Examination | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string | null>>({});
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [error, setError] = useState('');
  const startTimeRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!id) return;
    async function loadExam() {
      const { data, error } = await supabase
        .from('examinations')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error || !data) {
        toast.error('Examination not found.');
        navigate('/quiz');
        return;
      }

      const ex = data as Examination;
      if (ex.status === 'completed') {
        navigate(`/exam/${ex.id}/results`);
        return;
      }

      setExam(ex);
      // Restore answers from DB if any
      const restored: Record<number, string | null> = {};
      (ex.student_answers || []).forEach((a) => {
        restored[a.question_index] = a.answer;
      });
      setAnswers(restored);
      startTimeRef.current = Date.now();

      // Load timer config
      const timerConfig = sessionStorage.getItem(`exam-timer-${ex.id}`);
      if (timerConfig) {
        try {
          const { timerMinutes } = JSON.parse(timerConfig);
          if (timerMinutes > 0) {
            setTimeLeft(timerMinutes * 60);
          }
        } catch { /* ignore */ }
      }
      setLoading(false);
    }
    loadExam();
  }, [id]);

  // Timer countdown
  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(interval);
          if (!submittedRef.current) {
            handleSubmit(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft]);

  // Save answers to DB periodically
  const saveAnswers = useCallback(async (answersMap: Record<number, string | null>) => {
    if (!exam) return;
    const studentAnswers: StudentAnswer[] = exam.questions.map((q, i) => ({
      question_index: i,
      question_type: q.type,
      answer: answersMap[i] ?? null,
    }));
    await supabase
      .from('examinations')
      .update({ student_answers: studentAnswers })
      .eq('id', exam.id);
  }, [exam]);

  const setAnswer = (value: string | null) => {
    const newAnswers = { ...answers, [currentIndex]: value };
    setAnswers(newAnswers);
  };

  const goToQuestion = (index: number) => {
    if (index >= 0 && index < (exam?.questions.length || 0)) {
      setCurrentIndex(index);
    }
  };

  const handleSubmit = async (autoSubmit = false) => {
    if (submittedRef.current) return;
    if (!exam) return;

    if (!autoSubmit) {
      setShowSubmitConfirm(true);
      return;
    }

    submittedRef.current = true;
    setShowSubmitConfirm(false);
    setSubmitting(true);

    const durationSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);

    const studentAnswers: StudentAnswer[] = exam.questions.map((q, i) => ({
      question_index: i,
      question_type: q.type,
      answer: answers[i] ?? null,
    }));

    try {
      const result = await gradeExam({
        examinationId: exam.id,
        studentAnswers,
        questions: exam.questions,
        durationSeconds,
      });
      toast.success('Examination submitted and graded!');
      navigate(`/exam/${exam.id}/results`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Grading failed.';
      if (msg.startsWith('AI_NOT_CONFIGURED')) {
        setError(
          'AI grading is not configured. The OPENAI_API_KEY secret is required for grading. ' +
          'Your answers have been saved, but grading could not be completed.'
        );
      } else {
        setError(msg);
      }
      setSubmitting(false);
      submittedRef.current = false;
    }
  };

  if (loading) return <FullPageSpinner message="Loading examination..." />;
  if (!exam) return null;

  const questions = exam.questions;
  const totalQuestions = questions.length;
  const currentQ = questions[currentIndex];
  const answeredCount = Object.values(answers).filter((v) => v !== null && v !== undefined && v !== '').length;
  const progress = (answeredCount / totalQuestions) * 100;

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const isLowTime = timeLeft !== null && timeLeft <= 60;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col animate-fade-in">
      {/* Exam header */}
      <div className="card p-4 lg:p-5 mb-4 sticky top-16 z-10">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <h1 className="text-lg font-display font-bold text-navy-900 dark:text-white truncate no-select">
              {exam.title}
            </h1>
            <p className="text-xs text-navy-500 dark:text-navy-400 no-select">
              {exam.format} · {exam.difficulty} · {totalQuestions} questions
            </p>
          </div>
          <div className="flex items-center gap-4">
            {timeLeft !== null && (
              <div className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold no-select ${
                isLowTime
                  ? 'bg-error-100 text-error-700 dark:bg-error-500/15 dark:text-error-400 animate-pulse-soft'
                  : 'bg-navy-100 text-navy-700 dark:bg-navy-800 dark:text-navy-200'
              }`}>
                <Clock size={16} />
                {formatTime(timeLeft)}
              </div>
            )}
            <button
              onClick={() => handleSubmit(false)}
              disabled={submitting}
              className="btn-primary text-sm"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              Submit
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs text-navy-500 dark:text-navy-400 mb-1.5 no-select">
            <span>Answered: {answeredCount} / {totalQuestions}</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="h-2 rounded-full bg-navy-100 overflow-hidden dark:bg-navy-800">
            <div
              className="h-full bg-gradient-to-r from-brand-500 to-cyan-500 rounded-full transition-all duration-300"
              style={{ width: `${Math.max(2, progress)}%` }}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-error-50 border border-error-200 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:border-error-500/20 dark:text-error-400 animate-fade-in flex items-start gap-3 mb-4">
          <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
          <p className="flex-1">{error}</p>
        </div>
      )}

      <div className="flex-1 grid lg:grid-cols-[1fr_220px] gap-4">
        {/* Question area */}
        <div className="card p-6 lg:p-8">
          <div className="flex items-center justify-between mb-5">
            <span className="badge bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300 no-select">
              Question {currentIndex + 1} of {totalQuestions}
            </span>
            <span className="text-xs text-navy-400 dark:text-navy-500 no-select">
              {currentQ.type === 'objective' ? 'Multiple Choice' : 'Theory'}
            </span>
          </div>

          <h2 className="text-lg font-display font-semibold text-navy-900 dark:text-white mb-6 leading-relaxed selectable">
            {currentQ.question}
          </h2>

          {/* Objective question */}
          {currentQ.type === 'objective' && (
            <div className="space-y-3">
              {(['A', 'B', 'C', 'D'] as const).map((letter) => (
                <button
                  key={letter}
                  onClick={() => setAnswer(letter)}
                  className={`w-full flex items-center gap-4 rounded-xl p-4 border-2 text-left transition-all duration-200 ${
                    answers[currentIndex] === letter
                      ? 'border-brand-400 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                      : 'border-navy-200 hover:border-navy-300 dark:border-navy-700 dark:hover:border-navy-600'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 ${
                    answers[currentIndex] === letter
                      ? 'bg-brand-500 text-white'
                      : 'bg-navy-100 text-navy-600 dark:bg-navy-800 dark:text-navy-300'
                  }`}>
                    {letter}
                  </div>
                  <span className={`text-sm ${answers[currentIndex] === letter ? 'text-brand-700 dark:text-brand-200' : 'text-navy-700 dark:text-navy-200'}`}>
                    {currentQ.options[letter]}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Theory question */}
          {currentQ.type === 'theory' && (
            <div>
              <textarea
                value={answers[currentIndex] || ''}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Write your answer here..."
                className="input min-h-[200px] resize-y selectable"
              />
              <p className="mt-2 text-xs text-navy-400 dark:text-navy-500">
                This question will be graded by AI based on the expected answer and marking criteria.
              </p>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="mt-8 flex items-center justify-between">
            <button
              onClick={() => goToQuestion(currentIndex - 1)}
              disabled={currentIndex === 0}
              className="btn-secondary"
            >
              <ChevronLeft size={18} /> Previous
            </button>
            {currentIndex < totalQuestions - 1 ? (
              <button
                onClick={() => goToQuestion(currentIndex + 1)}
                className="btn-primary"
              >
                Next <ChevronRight size={18} />
              </button>
            ) : (
              <button
                onClick={() => handleSubmit(false)}
                disabled={submitting}
                className="btn-primary"
              >
                <Send size={16} /> Submit Exam
              </button>
            )}
          </div>
        </div>

        {/* Question navigation panel */}
        <div className="card p-4 h-fit lg:sticky lg:top-44">
          <h3 className="text-sm font-display font-bold text-navy-900 dark:text-white mb-3 no-select">
            Questions
          </h3>
          <div className="grid grid-cols-5 lg:grid-cols-4 gap-2">
            {questions.map((_, i) => {
              const isAnswered = answers[i] !== null && answers[i] !== undefined && answers[i] !== '';
              const isCurrent = i === currentIndex;
              return (
                <button
                  key={i}
                  onClick={() => goToQuestion(i)}
                  className={`relative w-full aspect-square rounded-lg text-xs font-semibold flex items-center justify-center transition-all no-select ${
                    isCurrent
                      ? 'bg-brand-500 text-white ring-2 ring-brand-300 ring-offset-2 dark:ring-offset-navy-900'
                      : isAnswered
                        ? 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400'
                        : 'bg-navy-100 text-navy-500 dark:bg-navy-800 dark:text-navy-400'
                  }`}
                >
                  {i + 1}
                  {isAnswered && !isCurrent && (
                    <CheckCircle2 size={10} className="absolute -top-1 -right-1 text-success-600 dark:text-success-400 bg-white dark:bg-navy-900 rounded-full" />
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-4 pt-4 border-t border-navy-200 dark:border-navy-800 space-y-2">
            <div className="flex items-center gap-2 text-xs text-navy-500 dark:text-navy-400 no-select">
              <div className="w-3 h-3 rounded bg-success-100 dark:bg-success-500/20" /> Answered
            </div>
            <div className="flex items-center gap-2 text-xs text-navy-500 dark:text-navy-400 no-select">
              <div className="w-3 h-3 rounded bg-navy-100 dark:bg-navy-800" /> Unanswered
            </div>
            <div className="flex items-center gap-2 text-xs text-navy-500 dark:text-navy-400 no-select">
              <div className="w-3 h-3 rounded bg-brand-500" /> Current
            </div>
          </div>
        </div>
      </div>

      {/* Submit confirmation modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setShowSubmitConfirm(false)} />
          <div className="relative w-full max-w-md card p-6 animate-scale-in shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-brand-100 flex items-center justify-center mx-auto mb-4 dark:bg-brand-500/20">
              <Flag size={24} className="text-brand-600 dark:text-brand-400" />
            </div>
            <h3 className="text-lg font-display font-bold text-navy-900 dark:text-white text-center mb-2">
              Submit Examination?
            </h3>
            <p className="text-sm text-navy-600 dark:text-navy-400 text-center mb-2">
              You have answered <strong>{answeredCount}</strong> out of <strong>{totalQuestions}</strong> questions.
            </p>
            {answeredCount < totalQuestions && (
              <p className="text-sm text-warning-600 dark:text-warning-400 text-center mb-6">
                {totalQuestions - answeredCount} question(s) are unanswered and will receive no marks.
              </p>
            )}
            {answeredCount === totalQuestions && (
              <p className="text-sm text-success-600 dark:text-success-400 text-center mb-6">
                All questions answered. Ready to submit!
              </p>
            )}
            <div className="flex gap-3">
              <button onClick={() => setShowSubmitConfirm(false)} className="btn-secondary flex-1">
                Keep Working
              </button>
              <button
                onClick={() => handleSubmit(true)}
                disabled={submitting}
                className="btn-primary flex-1"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                Submit Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submitting overlay */}
      {submitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/40 backdrop-blur-sm animate-fade-in">
          <div className="card p-8 flex flex-col items-center gap-4">
            <Loader2 size={32} className="text-brand-500 animate-spin" />
            <p className="text-sm font-medium text-navy-700 dark:text-navy-200 no-select">
              Grading your examination...
            </p>
            <p className="text-xs text-navy-400 dark:text-navy-500 no-select">
              This may take a moment for theory questions.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
