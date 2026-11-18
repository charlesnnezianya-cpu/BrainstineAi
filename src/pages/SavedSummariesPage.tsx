import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Search,
  Sparkles,
  FileText,
  Type,
  Clock,
  ArrowRight,
  Trash2,
  Loader2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/ToastProvider';
import { formatRelativeTime } from '@/lib/utils';
import type { Summary, SummaryType } from '@/types';
import type { LucideIcon } from 'lucide-react';

const typeConfig: Record<SummaryType, { label: string; icon: LucideIcon }> = {
  short: { label: 'Short Summary', icon: Sparkles },
  detailed: { label: 'Detailed Summary', icon: FileText },
  comprehensive: { label: 'Comprehensive Notes', icon: Type },
};

export default function SavedSummariesPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [filter, setFilter] = useState<'all' | 'saved'>('saved');
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadSummaries();
  }, [filter]);

  const loadSummaries = async () => {
    setLoading(true);
    let query = supabase.from('summaries').select('*').order('created_at', { ascending: false });
    if (filter === 'saved') query = query.eq('is_saved', true);
    const { data } = await query;
    setSummaries((data as Summary[]) || []);
    setLoading(false);
  };

  const handleUnsave = async (id: string) => {
    setSummaries((prev) => prev.filter((s) => s.id !== id));
    await supabase.from('summaries').update({ is_saved: false }).eq('id', id);
    toast.success('Removed from saved.');
  };

  const handleDelete = async (id: string) => {
    setSummaries((prev) => prev.filter((s) => s.id !== id));
    await supabase.from('summaries').delete().eq('id', id);
    toast.success('Summary deleted.');
  };

  const filtered = summaries.filter((s) =>
    s.title.toLowerCase().includes(search.toLowerCase()) ||
    s.content.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl lg:text-3xl font-display font-bold text-navy-900 dark:text-white mb-2">
          {filter === 'saved' ? 'Saved Summaries' : 'All Summaries'}
        </h1>
        <p className="text-navy-600 dark:text-navy-400">
          {filter === 'saved'
            ? 'Your bookmarked summaries for quick access.'
            : 'Browse and manage all your generated summaries.'}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="inline-flex rounded-xl bg-navy-100 p-1 dark:bg-navy-800 no-select">
          <button
            onClick={() => setFilter('saved')}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-all ${filter === 'saved' ? 'bg-white text-brand-600 shadow-sm dark:bg-navy-700 dark:text-brand-400' : 'text-navy-500 hover:text-navy-700 dark:text-navy-400'}`}
          >
            <Bookmark size={14} className="inline mr-1.5" /> Saved
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-all ${filter === 'all' ? 'bg-white text-brand-600 shadow-sm dark:bg-navy-700 dark:text-brand-400' : 'text-navy-500 hover:text-navy-700 dark:text-navy-400'}`}
          >
            All
          </button>
        </div>
        <div className="relative flex-1 max-w-md">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search summaries..."
            className="input pl-11"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={28} className="text-brand-500 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-navy-100 flex items-center justify-center mx-auto mb-4 dark:bg-navy-800">
            <Bookmark size={28} className="text-navy-400" />
          </div>
          <h3 className="text-lg font-display font-bold text-navy-800 mb-2 dark:text-navy-100">
            {search ? 'No summaries found' : filter === 'saved' ? 'No saved summaries yet' : 'No summaries yet'}
          </h3>
          <p className="text-sm text-navy-500 dark:text-navy-400 mb-6">
            {search ? 'Try a different search term.' : 'Generate your first summary to get started.'}
          </p>
          <Link to="/summarizer" className="btn-primary">
            <Sparkles size={16} /> Create Summary
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((summary) => {
            const config = typeConfig[summary.summary_type];
            const Icon = config.icon;
            return (
              <div key={summary.id} className="card-hover p-5 group">
                <Link to={`/summary/${summary.id}`} className="block">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-brand-50 flex items-center justify-center dark:bg-brand-500/10">
                      <Icon size={18} className="text-brand-600 dark:text-brand-400" />
                    </div>
                    {summary.is_saved && (
                      <Bookmark size={16} className="text-success-500 fill-success-500" />
                    )}
                  </div>
                  <h3 className="text-sm font-display font-bold text-navy-900 mb-1 line-clamp-2 dark:text-white">
                    {summary.title}
                  </h3>
                  <p className="text-xs text-navy-500 dark:text-navy-400 mb-3">
                    {config.label} · {summary.word_count || 0} words
                  </p>
                  <p className="text-xs text-navy-400 dark:text-navy-500 line-clamp-2 mb-3">
                    {summary.content.replace(/[#*`>\-]/g, '').slice(0, 120)}...
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-navy-400 dark:text-navy-500 flex items-center gap-1 no-select">
                      <Clock size={12} /> {formatRelativeTime(summary.created_at)}
                    </span>
                    <ArrowRight size={16} className="text-brand-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </Link>
                <div className="mt-3 pt-3 border-t border-navy-100 dark:border-navy-800 flex gap-2">
                  {summary.is_saved && (
                    <button onClick={() => handleUnsave(summary.id)} className="text-xs text-navy-500 hover:text-warning-600 transition-colors no-select">
                      Unsave
                    </button>
                  )}
                  <button onClick={() => handleDelete(summary.id)} className="text-xs text-navy-500 hover:text-error-600 transition-colors no-select ml-auto">
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
