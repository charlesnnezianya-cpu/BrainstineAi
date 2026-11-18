import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Clock,
  Award,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  Loader2,
  Download,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/ToastProvider';
import { FullPageSpinner } from '@/components/Spinner';
import { exportSummaryToPdf } from '@/lib/pdfExport';
import { formatRelativeTime } from '@/lib/utils';
import type { Examination, GradedAnswer } from '@/types';

export default function ExamResultsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [exam, setExam] = useState<Examination | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedReviews, setExpandedReviews] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!id) return;
    async function loadResults() {
      const { data, error } = await supabase
        .from('examinations')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error || !data) {
        toast.error('Results not found.');
        navigate('/quiz');
        return;
      }

      const ex = data as Examination;
      if (ex.status !== 'completed') {
        navigate(`/exam/${ex.id}`);
        return;
      }
      setExam(ex);
      setLoading(false);
    }
    loadResults();
  }, [id]);

  const toggleReview = (index: number) => {
    setExpandedReviews((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return 'N/A';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  const handleExportPdf = () => {
    if (!exam || !exam.graded_answers) return;
    const graded = exam.graded_answers;
    let content = `# Examination Results: ${exam.title}\n\n`;
    content += `**Format:** ${exam.format} | **Difficulty:** ${exam.difficulty}\n`;
    content += `**Score:** ${exam.score} / ${exam.max_score} (${exam.percentage}%)\n`;
    content += `**Duration:** ${formatDuration(exam.duration_seconds)}\n`;
    content += `**Submitted:** ${exam.submitted_at ? formatRelativeTime(exam.submitted_at) : 'N/A'}\n\n`;
    content += `## Performance Assessment\n\n${exam.performance_assessment || 'N/A'}\n\n---\n\n`;
    content += `## Question Review\n\n`;

    exam.questions.forEach((q, i) => {
      const ga = graded.find((g) => g.question_index === i);
      content += `### Question ${i + 1}\n\n${q.question}\n\n`;
      if (q.type === 'objective') {
        content += `**Your answer:** ${ga?.answer || 'Not answered'}\n`;
        content += `**Correct answer:** ${q.correct_answer}\n`;
        content += `**Result:** ${ga?.is_correct ? 'Correct' : 'Incorrect'}\n`;
        content += `**Explanation:** ${q.explanation}\n\n`;
      } else {
        content += `**Your answer:** ${ga?.answer || 'Not answered'}\n`;
        content += `**Expected answer:** ${q.expected_answer}\n`;
        content += `**Marks:** ${ga?.awarded_marks} / ${ga?.max_marks}\n`;
        content += `**Feedback:** ${ga?.feedback}\n\n`;
      }
    });

    exportSummaryToPdf({
      title: `${exam.title} — Results`,
      content,
      subtitle: `Score: ${exam.percentage}% · ${formatDuration(exam.duration_seconds)}`,
    });
    toast.success('Results exported as PDF.');
  };

  if (loading) return <FullPageSpinner message="Loading results..." />;
  if (!exam || !exam.graded_answers) return null;

  const graded = exam.graded_answers;
  const correctCount = graded.filter((a) => a.is_correct).length;
  const incorrectCount = graded.filter((a) => !a.is_correct && a.answer !== null && a.answer !== '').length;
  const unansweredCount = graded.filter((a) => a.answer === null || a.answer === '').length;
  const percentage = exam.percentage || 0;

  const performanceColor =
    percentage >= 70 ? 'text-success-600 dark:text-success-400' :
    percentage >= 50 ? 'text-warning-600 dark:text-warning-400' :
    'text-error-600 dark:text-error-400';

  const performanceBg =
    percentage >= 70 ? 'from-success-500 to-success-600' :
    percentage >= 50 ? 'from-warning-500 to-warning-600' :
    'from-error-500 to-error-600';

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link to="/quiz" className="flex items-center gap-2 text-sm text-navy-600 hover:text-navy-900 dark:text-navy-300 dark:hover:text-navy-100 transition-colors no-select">
          <ArrowLeft size={16} /> Back to Quizzes
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={handleExportPdf} className="btn-ghost text-sm">
            <Download size={16} /> <span className="hidden sm:inline">Export PDF</span>
          </button>
          <Link to="/exam/history" className="btn-ghost text-sm">
            <Clock size={16} /> <span className="hidden sm:inline">History</span>
          </Link>
        </div>
      </div>

      {/* Score banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 p-6 lg:p-8 shadow-lg">
        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-500/15 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/3 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-2">
            <Award size={20} className="text-cyan-400" />
            <p className="text-navy-200 text-sm no-select">Examination Complete</p>
          </div>
          <h1 className="text-2xl lg:text-3xl font-display font-bold text-white mb-6">
            {exam.title}
          </h1>

          <div className="flex flex-wrap items-center gap-6">
            {/* Circular percentage */}
            <div className="relative w-28 h-28 flex-shrink-0">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
                <circle
                  cx="50" cy="50" r="42" fill="none"
                  stroke="url(#gradient)" strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 42}`}
                  strokeDashoffset={`${2 * Math.PI * 42 * (1 - percentage / 100)}`}
                  className="transition-all duration-1000"
                />
                <defs>
                  <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#22d3ee" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-display font-bold text-white">{percentage}%</span>
                <span className="text-xs text-navy-300 no-select">Score</span>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-navy-100 text-lg font-display font-semibold mb-1">
                {exam.score} / {exam.max_score} marks
              </p>
              <p className="text-navy-300 text-sm mb-4">
                {correctCount} correct · {incorrectCount} incorrect · {unansweredCount} unanswered
              </p>
              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-1.5 text-sm text-navy-200 no-select">
                  <Clock size={14} className="text-cyan-400" />
                  {formatDuration(exam.duration_seconds)}
                </div>
                <div className="flex items-center gap-1.5 text-sm text-navy-200 no-select">
                  <TrendingUp size={14} className="text-brand-400" />
                  {exam.format}
                </div>
                <div className="flex items-center gap-1.5 text-sm text-navy-200 no-select">
                  <Award size={14} className="text-cyan-400" />
                  {exam.difficulty}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Performance assessment */}
      {exam.performance_assessment && (
        <div className="card p-5">
          <h2 className="text-sm font-display font-bold text-navy-900 dark:text-white mb-2 flex items-center gap-2 no-select">
            <TrendingUp size={16} className="text-brand-500" /> AI Performance Assessment
          </h2>
          <div className="flex items-start gap-2">
            <AlertCircle size={14} className="text-navy-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-navy-400 dark:text-navy-500 mb-3 no-select">
              Automated evaluation — not guaranteed official academic marking.
            </p>
          </div>
          <p className="text-sm text-navy-700 dark:text-navy-300 leading-relaxed selectable">
            {exam.performance_assessment}
          </p>
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Questions', value: exam.questions.length, icon: TrendingUp, color: 'text-brand-600 dark:text-brand-400' },
          { label: 'Correct', value: correctCount, icon: CheckCircle2, color: 'text-success-600 dark:text-success-400' },
          { label: 'Incorrect', value: incorrectCount, icon: XCircle, color: 'text-error-600 dark:text-error-400' },
          { label: 'Unanswered', value: unansweredCount, icon: MinusCircle, color: 'text-navy-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card p-4">
            <Icon size={18} className={`${color} mb-2`} />
            <p className="text-xl font-display font-bold text-navy-900 dark:text-white">{value}</p>
            <p className="text-xs text-navy-500 dark:text-navy-400 no-select">{label}</p>
          </div>
        ))}
      </div>

      {/* Question-by-question review */}
      <div>
        <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white mb-4 no-select">
          Question Review
        </h2>
        <div className="space-y-3">
          {exam.questions.map((q, i) => {
            const ga = graded.find((g) => g.question_index === i) as GradedAnswer | undefined;
            const isExpanded = expandedReviews.has(i);
            const isCorrect = ga?.is_correct;
            const isUnanswered = !ga?.answer || ga.answer === '';

            return (
              <div key={i} className="card overflow-hidden">
                <button
                  onClick={() => toggleReview(i)}
                  className="w-full flex items-center gap-3 px-5 py-4 hover:bg-navy-50 transition-colors dark:hover:bg-navy-800/50 text-left"
                >
                  {/* Status indicator */}
                  <div className="flex-shrink-0">
                    {isUnanswered ? (
                      <MinusCircle size={20} className="text-navy-400" />
                    ) : isCorrect ? (
                      <CheckCircle2 size={20} className="text-success-600 dark:text-success-400" />
                    ) : (
                      <XCircle size={20} className="text-error-600 dark:text-error-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-navy-800 dark:text-navy-100 truncate">
                      Q{i + 1}. {q.question}
                    </p>
                    <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5 no-select">
                      {q.type === 'objective'
                        ? isCorrect ? 'Correct' : isUnanswered ? 'Not answered' : 'Incorrect'
                        : `${ga?.awarded_marks || 0} / ${ga?.max_marks || q.max_marks} marks`
                      }
                    </p>
                  </div>

                  {isExpanded ? <ChevronDown size={18} className="text-navy-400 flex-shrink-0" /> : <ChevronRight size={18} className="text-navy-400 flex-shrink-0" />}
                </button>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-1 border-t border-navy-200 dark:border-navy-800 animate-fade-in space-y-4">
                    {/* Question text */}
                    <div>
                      <p className="text-xs font-semibold text-navy-400 uppercase tracking-wide mb-1 no-select">Question</p>
                      <p className="text-sm text-navy-800 dark:text-navy-100 selectable">{q.question}</p>
                    </div>

                    {/* Student's answer */}
                    <div>
                      <p className="text-xs font-semibold text-navy-400 uppercase tracking-wide mb-1 no-select">
                        Your Answer {isUnanswered && '(Not Answered)'}
                      </p>
                      {q.type === 'objective' ? (
                        <div className={`rounded-lg p-3 text-sm ${
                          isCorrect
                            ? 'bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400'
                            : 'bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-400'
                        }`}>
                          {ga?.answer ? `${ga.answer}: ${q.options[ga.answer as 'A'|'B'|'C'|'D']}` : 'No answer provided'}
                        </div>
                      ) : (
                        <div className="rounded-lg p-3 bg-navy-50 dark:bg-navy-800/50 text-sm text-navy-700 dark:text-navy-300 selectable whitespace-pre-wrap">
                          {ga?.answer || 'No answer provided'}
                        </div>
                      )}
                    </div>

                    {/* Correct / Expected answer */}
                    <div>
                      <p className="text-xs font-semibold text-navy-400 uppercase tracking-wide mb-1 no-select">
                        {q.type === 'objective' ? 'Correct Answer' : 'Expected Answer'}
                      </p>
                      {q.type === 'objective' ? (
                        <div className="rounded-lg p-3 bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400 text-sm">
                          <strong>{q.correct_answer}:</strong> {q.options[q.correct_answer]}
                        </div>
                      ) : (
                        <div className="rounded-lg p-3 bg-navy-50 dark:bg-navy-800/50 text-sm text-navy-700 dark:text-navy-300 selectable whitespace-pre-wrap">
                          {q.expected_answer}
                        </div>
                      )}
                    </div>

                    {/* Explanation / Feedback */}
                    <div>
                      <p className="text-xs font-semibold text-navy-400 uppercase tracking-wide mb-1 no-select">
                        {q.type === 'objective' ? 'Explanation' : 'AI Feedback'}
                      </p>
                      <p className="text-sm text-navy-700 dark:text-navy-300 leading-relaxed selectable">
                        {q.type === 'objective' ? q.explanation : ga?.feedback}
                      </p>
                      {q.type === 'theory' && (
                        <p className="mt-2 text-xs text-navy-400 dark:text-navy-500">
                          Marking criteria: {q.marking_criteria}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2 pb-4">
        <Link to="/quiz" className="btn-primary">
          <TrendingUp size={16} /> Take Another Quiz
        </Link>
        <Link to="/dashboard" className="btn-secondary">
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
