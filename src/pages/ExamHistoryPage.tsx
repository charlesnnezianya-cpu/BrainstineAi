import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  History,
  Clock,
  Award,
  TrendingUp,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
  ListChecks,
  PenLine,
  LayoutGrid,
  Search,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/ToastProvider';
import { formatRelativeTime } from '@/lib/utils';
import type { Examination } from '@/types';
import type { LucideIcon } from 'lucide-react';

const formatIcons: Record<string, LucideIcon> = {
  objective: ListChecks,
  theory: PenLine,
  mixed: LayoutGrid,
};

export default function ExamHistoryPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<Examination[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('examinations')
      .select('*')
      .order('created_at', { ascending: false });
    setExams((data as Examination[]) || []);
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    setExams((prev) => prev.filter((e) => e.id !== id));
    await supabase.from('examinations').delete().eq('id', id);
    toast.success('Examination record deleted.');
  };

  const filtered = exams.filter((e) =>
    e.title.toLowerCase().includes(search.toLowerCase())
  );

  const completedExams = filtered.filter((e) => e.status === 'completed');
  const inProgressExams = filtered.filter((e) => e.status === 'in_progress');

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl lg:text-3xl font-display font-bold text-navy-900 dark:text-white mb-2">
          Examination History
        </h1>
        <p className="text-navy-600 dark:text-navy-400">
          Review your past quizzes and examinations, revisit results, and track your progress.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search examinations..."
          className="input pl-11"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={28} className="text-brand-500 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-navy-100 flex items-center justify-center mx-auto mb-4 dark:bg-navy-800">
            <History size={28} className="text-navy-400" />
          </div>
          <h3 className="text-lg font-display font-bold text-navy-800 mb-2 dark:text-navy-100">
            {search ? 'No examinations found' : 'No examinations yet'}
          </h3>
          <p className="text-sm text-navy-500 dark:text-navy-400 mb-6">
            {search ? 'Try a different search term.' : 'Take your first quiz to see your history here.'}
          </p>
          <Link to="/quiz" className="btn-primary">
            <TrendingUp size={16} /> Take a Quiz
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* In-progress exams */}
          {inProgressExams.length > 0 && (
            <div>
              <h2 className="text-sm font-display font-bold text-navy-500 dark:text-navy-400 mb-3 no-select uppercase tracking-wide">
                In Progress
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {inProgressExams.map((exam) => {
                  const Icon = formatIcons[exam.format] || ListChecks;
                  return (
                    <div key={exam.id} className="card-hover p-5 group">
                      <Link to={`/exam/${exam.id}`} className="block">
                        <div className="flex items-start justify-between mb-3">
                          <div className="w-10 h-10 rounded-lg bg-warning-50 flex items-center justify-center dark:bg-warning-500/10">
                            <Icon size={18} className="text-warning-600 dark:text-warning-400" />
                          </div>
                          <span className="badge bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400 no-select">
                            In Progress
                          </span>
                        </div>
                        <h3 className="text-sm font-display font-bold text-navy-900 mb-1 line-clamp-2 dark:text-white">
                          {exam.title}
                        </h3>
                        <p className="text-xs text-navy-500 dark:text-navy-400">
                          {exam.question_count} questions · {exam.format} · {exam.difficulty}
                        </p>
                        <p className="text-xs text-navy-400 dark:text-navy-500 mt-2">
                          Started {formatRelativeTime(exam.started_at)}
                        </p>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Completed exams */}
          {completedExams.length > 0 && (
            <div>
              <h2 className="text-sm font-display font-bold text-navy-500 dark:text-navy-400 mb-3 no-select uppercase tracking-wide">
                Completed ({completedExams.length})
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {completedExams.map((exam) => {
                  const Icon = formatIcons[exam.format] || ListChecks;
                  const pct = exam.percentage || 0;
                  const pctColor =
                    pct >= 70 ? 'text-success-600 dark:text-success-400' :
                    pct >= 50 ? 'text-warning-600 dark:text-warning-400' :
                    'text-error-600 dark:text-error-400';
                  const correctCount = exam.graded_answers?.filter((a) => a.is_correct).length || 0;

                  return (
                    <div key={exam.id} className="card-hover p-5 group">
                      <Link to={`/exam/${exam.id}/results`} className="block">
                        <div className="flex items-start justify-between mb-3">
                          <div className="w-10 h-10 rounded-lg bg-brand-50 flex items-center justify-center dark:bg-brand-500/10">
                            <Icon size={18} className="text-brand-600 dark:text-brand-400" />
                          </div>
                          <div className="text-right">
                            <p className={`text-lg font-display font-bold ${pctColor}`}>{pct}%</p>
                          </div>
                        </div>
                        <h3 className="text-sm font-display font-bold text-navy-900 mb-1 line-clamp-2 dark:text-white">
                          {exam.title}
                        </h3>
                        <div className="flex items-center gap-3 text-xs text-navy-500 dark:text-navy-400 mb-2">
                          <span className="flex items-center gap-1">
                            <CheckCircle2 size={12} className="text-success-500" />
                            {correctCount}
                          </span>
                          <span className="flex items-center gap-1">
                            <ListChecks size={12} /> {exam.question_count}
                          </span>
                          {exam.duration_seconds && (
                            <span className="flex items-center gap-1">
                              <Clock size={12} /> {Math.floor(exam.duration_seconds / 60)}m
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-navy-400 dark:text-navy-500">
                          {exam.format} · {exam.difficulty} · {formatRelativeTime(exam.submitted_at || exam.created_at)}
                        </p>
                      </Link>
                      <div className="mt-3 pt-3 border-t border-navy-100 dark:border-navy-800">
                        <button
                          onClick={() => handleDelete(exam.id)}
                          className="text-xs text-navy-500 hover:text-error-600 transition-colors no-select flex items-center gap-1"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
