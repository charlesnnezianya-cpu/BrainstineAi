import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Bookmark,
  FileText,
  Image,
  Mic,
  Type,
  ArrowRight,
  TrendingUp,
  Clock,
  GraduationCap,
  Award,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Summary, Material, Examination } from '@/types';
import { formatRelativeTime, countWords } from '@/lib/utils';
import { FullPageSpinner } from '@/components/Spinner';
import type { LucideIcon } from 'lucide-react';

const materialIcons: Record<string, LucideIcon> = {
  pdf: FileText,
  image: Image,
  audio: Mic,
  text: Type,
};

export default function DashboardPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [recentSummaries, setRecentSummaries] = useState<Summary[]>([]);
  const [savedSummaries, setSavedSummaries] = useState<Summary[]>([]);
  const [recentMaterials, setRecentMaterials] = useState<Material[]>([]);
  const [recentExams, setRecentExams] = useState<Examination[]>([]);
  const [stats, setStats] = useState({ totalSummaries: 0, savedCount: 0, materialsCount: 0, examCount: 0, avgScore: 0 });

  useEffect(() => {
    async function loadDashboard() {
      const [summariesRes, savedRes, materialsRes, examsRes] = await Promise.all([
        supabase.from('summaries').select('*').order('created_at', { ascending: false }).limit(5),
        supabase.from('summaries').select('*').eq('is_saved', true).order('updated_at', { ascending: false }).limit(4),
        supabase.from('materials').select('*').order('created_at', { ascending: false }).limit(5),
        supabase.from('examinations').select('*').eq('status', 'completed').order('created_at', { ascending: false }).limit(4),
      ]);

      const exams = (examsRes.data as Examination[]) || [];
      setRecentSummaries((summariesRes.data as Summary[]) || []);
      setSavedSummaries((savedRes.data as Summary[]) || []);
      setRecentMaterials((materialsRes.data as Material[]) || []);
      setRecentExams(exams);
      const avgScore = exams.length > 0 ? Math.round(exams.reduce((sum, e) => sum + (e.percentage || 0), 0) / exams.length) : 0;
      setStats({
        totalSummaries: summariesRes.data?.length || 0,
        savedCount: savedRes.data?.length || 0,
        materialsCount: materialsRes.data?.length || 0,
        examCount: exams.length,
        avgScore,
      });
      setLoading(false);
    }
    loadDashboard();
  }, []);

  if (loading) return <FullPageSpinner message="Loading your dashboard..." />;

  const firstName = profile?.display_name?.split(' ')[0] || 'there';

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Welcome header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 p-6 lg:p-8 shadow-lg">
        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-500/15 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/3 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl" />
        <div className="relative">
          <p className="text-navy-200 text-sm mb-1 no-select">Welcome back,</p>
          <h1 className="text-2xl lg:text-3xl font-display font-bold text-white mb-4">
            {firstName} <span className="inline-block animate-pulse-soft">👋</span>
          </h1>
          <p className="text-navy-200 max-w-lg mb-6">
            Ready to turn your study materials into clear, structured summaries?
            Upload a document and let Brainstine do the heavy lifting.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/summarizer"
              className="inline-flex items-center gap-2 rounded-xl bg-white text-navy-900 font-semibold px-5 py-2.5 text-sm hover:bg-navy-50 transition-all active:scale-[0.98] no-select shadow-md"
            >
              <Sparkles size={18} className="text-brand-600" />
              Start Summarizing
              <ArrowRight size={16} />
            </Link>
            <Link
              to="/quiz"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-500/20 text-white font-semibold px-5 py-2.5 text-sm hover:bg-brand-500/30 transition-all active:scale-[0.98] no-select border border-brand-400/30"
            >
              <GraduationCap size={18} className="text-cyan-400" />
              Take a Quiz
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Summaries', value: stats.totalSummaries, icon: Sparkles, color: 'text-brand-600 dark:text-brand-400' },
          { label: 'Saved', value: stats.savedCount, icon: Bookmark, color: 'text-success-600 dark:text-success-400' },
          { label: 'Materials', value: stats.materialsCount, icon: FileText, color: 'text-cyan-600 dark:text-cyan-400' },
          { label: 'Quizzes', value: stats.examCount, icon: GraduationCap, color: 'text-accent-500 dark:text-accent-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-display font-bold text-navy-900 dark:text-white">{value}</p>
                <p className="text-sm text-navy-500 dark:text-navy-400 no-select">{label}</p>
              </div>
              <Icon size={24} className={color} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent summaries */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white flex items-center gap-2 no-select">
              <Clock size={20} className="text-brand-500" />
              Recent Summaries
            </h2>
            <Link to="/saved" className="text-sm text-brand-600 hover:text-brand-700 dark:text-brand-400 transition-colors">
              View all
            </Link>
          </div>
          {recentSummaries.length === 0 ? (
            <div className="text-center py-10">
              <div className="w-12 h-12 rounded-full bg-navy-100 flex items-center justify-center mx-auto mb-3 dark:bg-navy-800">
                <Sparkles size={20} className="text-navy-400" />
              </div>
              <p className="text-sm text-navy-500 dark:text-navy-400">No summaries yet. Start by creating one!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentSummaries.map((s) => (
                <Link
                  key={s.id}
                  to={`/summary/${s.id}`}
                  className="flex items-center justify-between rounded-xl p-3 hover:bg-navy-50 transition-colors dark:hover:bg-navy-800/50 group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-navy-800 truncate dark:text-navy-100">{s.title}</p>
                    <p className="text-xs text-navy-500 dark:text-navy-400">
                      {s.summary_type} · {s.word_count || 0} words · {formatRelativeTime(s.created_at)}
                    </p>
                  </div>
                  <ArrowRight size={16} className="text-navy-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Saved summaries */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white flex items-center gap-2 no-select">
              <Bookmark size={20} className="text-success-500" />
              Saved Summaries
            </h2>
            <Link to="/saved" className="text-sm text-brand-600 hover:text-brand-700 dark:text-brand-400 transition-colors">
              View all
            </Link>
          </div>
          {savedSummaries.length === 0 ? (
            <div className="text-center py-10">
              <div className="w-12 h-12 rounded-full bg-navy-100 flex items-center justify-center mx-auto mb-3 dark:bg-navy-800">
                <Bookmark size={20} className="text-navy-400" />
              </div>
              <p className="text-sm text-navy-500 dark:text-navy-400">No saved summaries yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {savedSummaries.map((s) => (
                <Link
                  key={s.id}
                  to={`/summary/${s.id}`}
                  className="flex items-center justify-between rounded-xl p-3 hover:bg-navy-50 transition-colors dark:hover:bg-navy-800/50 group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-navy-800 truncate dark:text-navy-100">{s.title}</p>
                    <p className="text-xs text-navy-500 dark:text-navy-400">
                      {s.summary_type} · {formatRelativeTime(s.updated_at)}
                    </p>
                  </div>
                  <ArrowRight size={16} className="text-navy-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent exams */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white flex items-center gap-2 no-select">
            <GraduationCap size={20} className="text-accent-500" />
            Recent Examinations
          </h2>
          <Link to="/exam/history" className="text-sm text-brand-600 hover:text-brand-700 dark:text-brand-400 transition-colors">
            View all
          </Link>
        </div>
        {recentExams.length === 0 ? (
          <div className="text-center py-10">
            <div className="w-12 h-12 rounded-full bg-navy-100 flex items-center justify-center mx-auto mb-3 dark:bg-navy-800">
              <GraduationCap size={20} className="text-navy-400" />
            </div>
            <p className="text-sm text-navy-500 dark:text-navy-400 mb-4">No quizzes taken yet.</p>
            <Link to="/quiz" className="btn-primary">
              <GraduationCap size={16} /> Take Your First Quiz
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentExams.map((e) => (
              <Link
                key={e.id}
                to={`/exam/${e.id}/results`}
                className="rounded-xl border border-navy-200 p-4 hover:border-navy-300 hover:shadow-card-hover transition-all dark:border-navy-800 dark:hover:border-navy-700 group"
              >
                <div className="flex items-center justify-between mb-2">
                  <Award size={16} className={
                    (e.percentage || 0) >= 70 ? 'text-success-600 dark:text-success-400' :
                    (e.percentage || 0) >= 50 ? 'text-warning-600 dark:text-warning-400' :
                    'text-error-600 dark:text-error-400'
                  } />
                  <span className={`text-lg font-display font-bold ${
                    (e.percentage || 0) >= 70 ? 'text-success-600 dark:text-success-400' :
                    (e.percentage || 0) >= 50 ? 'text-warning-600 dark:text-warning-400' :
                    'text-error-600 dark:text-error-400'
                  }`}>{e.percentage || 0}%</span>
                </div>
                <p className="text-sm font-medium text-navy-800 truncate dark:text-navy-100">{e.title}</p>
                <p className="text-xs text-navy-500 dark:text-navy-400 mt-1">
                  {e.format} · {formatRelativeTime(e.submitted_at || e.created_at)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Recent materials */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white flex items-center gap-2 no-select">
            <TrendingUp size={20} className="text-cyan-500" />
            Recent Materials
          </h2>
        </div>
        {recentMaterials.length === 0 ? (
          <div className="text-center py-10">
            <div className="w-12 h-12 rounded-full bg-navy-100 flex items-center justify-center mx-auto mb-3 dark:bg-navy-800">
              <FileText size={20} className="text-navy-400" />
            </div>
            <p className="text-sm text-navy-500 dark:text-navy-400 mb-4">No materials uploaded yet.</p>
            <Link to="/summarizer" className="btn-primary">
              <Sparkles size={16} /> Upload Material
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentMaterials.map((m) => {
              const Icon = materialIcons[m.type] || FileText;
              return (
                <div key={m.id} className="rounded-xl border border-navy-200 p-4 dark:border-navy-800">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-brand-50 flex items-center justify-center flex-shrink-0 dark:bg-brand-500/10">
                      <Icon size={18} className="text-brand-600 dark:text-brand-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-navy-800 truncate dark:text-navy-100">{m.title}</p>
                      <p className="text-xs text-navy-500 dark:text-navy-400">
                        {m.type} · {formatRelativeTime(m.created_at)}
                      </p>
                      <span className={`mt-1.5 inline-flex badge ${
                        m.status === 'ready' ? 'bg-success-100 text-success-700 dark:bg-success-500/15 dark:text-success-400' :
                        m.status === 'failed' ? 'bg-error-100 text-error-700 dark:bg-error-500/15 dark:text-error-400' :
                        'bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400'
                      }`}>
                        {m.status === 'ready' && `${m.word_count || countWords(m.extracted_text || '')} words`}
                        {m.status === 'processing' && 'Processing...'}
                        {m.status === 'pending' && 'Pending'}
                        {m.status === 'failed' && 'Failed'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
