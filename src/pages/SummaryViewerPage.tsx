import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Check,
  Bookmark,
  BookmarkCheck,
  Download,
  Sparkles,
  Send,
  ChevronDown,
  ChevronRight,
  Loader2,
  StickyNote,
  AlertCircle,
  Trash2,
  Clock,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { askFollowUp, generateSummary } from '@/lib/aiService';
import { exportSummaryToPdf } from '@/lib/pdfExport';
import Markdown from '@/components/Markdown';
import { useToast } from '@/components/ToastProvider';
import { FullPageSpinner } from '@/components/Spinner';
import { formatRelativeTime } from '@/lib/utils';
import type { Summary, FollowUpQa, SummaryType } from '@/types';
import type { LucideIcon } from 'lucide-react';

const summaryTypeLabels: Record<string, string> = {
  short: 'Short Summary',
  detailed: 'Detailed Summary',
  comprehensive: 'Comprehensive Study Notes',
};

export default function SummaryViewerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const questionInputRef = useRef<HTMLInputElement>(null);

  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [followUpQuestion, setFollowUpQuestion] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpHistory, setFollowUpHistory] = useState<FollowUpQa[]>([]);
  const [expandedFollowUps, setExpandedFollowUps] = useState<Set<number>>(new Set());
  const [revisionNotes, setRevisionNotes] = useState<string | null>(null);
  const [revisionLoading, setRevisionLoading] = useState(false);
  const [showRevisionNotes, setShowRevisionNotes] = useState(false);
  const [sourceMaterialText, setSourceMaterialText] = useState<string | undefined>(undefined);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    async function loadSummary() {
      const { data, error } = await supabase
        .from('summaries')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error || !data) {
        toast.error('Summary not found.');
        navigate('/dashboard');
        return;
      }

      const s = data as Summary;
      setSummary(s);
      setIsSaved(s.is_saved);
      setFollowUpHistory(s.follow_up_history || []);
      setRevisionNotes(s.revision_notes);
      if (s.material_id) {
        const { data: mat } = await supabase
          .from('materials')
          .select('extracted_text')
          .eq('id', s.material_id)
          .maybeSingle();
        if (mat?.extracted_text) setSourceMaterialText(mat.extracted_text);
      }
      setLoading(false);
    }
    loadSummary();
  }, [id]);

  const handleCopy = async () => {
    if (!summary) return;
    await navigator.clipboard.writeText(summary.content);
    setCopied(true);
    toast.success('Summary copied to clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleSave = async () => {
    if (!summary) return;
    const newSaved = !isSaved;
    setIsSaved(newSaved);
    const { error } = await supabase
      .from('summaries')
      .update({ is_saved: newSaved })
      .eq('id', summary.id);
    if (error) {
      setIsSaved(!newSaved);
      toast.error('Failed to update saved status.');
    } else {
      toast.success(newSaved ? 'Summary saved!' : 'Removed from saved.');
    }
  };

  const handleExportPdf = () => {
    if (!summary) return;
    exportSummaryToPdf({
      title: summary.title,
      content: summary.content,
      subtitle: `${summaryTypeLabels[summary.summary_type]} · ${formatRelativeTime(summary.created_at)}`,
      metadata: [
        { label: 'Type', value: summaryTypeLabels[summary.summary_type] },
        { label: 'Words', value: String(summary.word_count || 0) },
      ],
    });
    toast.success('PDF exported.');
  };

  const handleAskFollowUp = async () => {
    if (!followUpQuestion.trim() || !summary) return;
    setFollowUpLoading(true);

    try {
      const answer = await askFollowUp(
        followUpQuestion.trim(),
        summary.content,
        sourceMaterialText,
        followUpHistory,
      );
      const newQa: FollowUpQa = {
        question: followUpQuestion.trim(),
        answer,
        timestamp: new Date().toISOString(),
      };
      const updatedHistory = [...followUpHistory, newQa];
      setFollowUpHistory(updatedHistory);
      setFollowUpQuestion('');
      setExpandedFollowUps(new Set([updatedHistory.length - 1]));

      await supabase
        .from('summaries')
        .update({ follow_up_history: updatedHistory })
        .eq('id', summary.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to get answer.';
      if (msg.startsWith('AI_NOT_CONFIGURED')) {
        toast.error('AI service is not configured. Add the OPENAI_API_KEY secret to enable follow-up questions.');
      } else {
        toast.error(msg);
      }
    } finally {
      setFollowUpLoading(false);
    }
  };

  const handleGenerateRevisionNotes = async () => {
    if (!summary) return;
    if (revisionNotes) {
      setShowRevisionNotes(!showRevisionNotes);
      return;
    }
    setRevisionLoading(true);
    try {
      const result = await generateSummary(
        `Based on the following summary, generate concise REVISION NOTES designed for quick review before exams. Use bullet points, cover all key points, and keep it under 500 words.\n\n${summary.content}`,
        'short' as SummaryType,
        `${summary.title} — Revision Notes`,
      );
      setRevisionNotes(result.content);
      setShowRevisionNotes(true);
      await supabase
        .from('summaries')
        .update({ revision_notes: result.content })
        .eq('id', summary.id);
      toast.success('Revision notes generated!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate revision notes.';
      if (msg.startsWith('AI_NOT_CONFIGURED')) {
        toast.error('AI service is not configured. Add the OPENAI_API_KEY secret to enable revision notes.');
      } else {
        toast.error(msg);
      }
    } finally {
      setRevisionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!summary) return;
    const { error } = await supabase.from('summaries').delete().eq('id', summary.id);
    if (error) {
      toast.error('Failed to delete summary.');
      return;
    }
    toast.success('Summary deleted.');
    navigate('/dashboard');
  };

  const toggleFollowUp = (index: number) => {
    setExpandedFollowUps((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  if (loading) return <FullPageSpinner message="Loading summary..." />;
  if (!summary) return null;

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-2 text-sm text-navy-600 hover:text-navy-900 dark:text-navy-300 dark:hover:text-navy-100 transition-colors no-select">
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={handleCopy} className="btn-ghost text-sm" title="Copy summary">
            {copied ? <Check size={16} className="text-success-600" /> : <Copy size={16} />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button onClick={handleToggleSave} className="btn-ghost text-sm" title={isSaved ? 'Remove from saved' : 'Save summary'}>
            {isSaved ? <BookmarkCheck size={16} className="text-success-600" /> : <Bookmark size={16} />}
            <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
          </button>
          <button onClick={handleExportPdf} className="btn-ghost text-sm" title="Export as PDF">
            <Download size={16} />
            <span className="hidden sm:inline">PDF</span>
          </button>
          <button onClick={() => setDeleteConfirmOpen(true)} className="btn-ghost text-sm text-error-600 dark:text-error-400" title="Delete summary">
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Title section */}
      <div className="card p-6">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="badge bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <Sparkles size={12} /> {summaryTypeLabels[summary.summary_type]}
          </span>
          <span className="badge bg-navy-100 text-navy-600 dark:bg-navy-800 dark:text-navy-300">
            <Clock size={12} /> {formatRelativeTime(summary.created_at)}
          </span>
          {summary.word_count && (
            <span className="badge bg-navy-100 text-navy-600 dark:bg-navy-800 dark:text-navy-300">
              {summary.word_count} words
            </span>
          )}
        </div>
        <h1 className="text-2xl lg:text-3xl font-display font-bold text-navy-900 dark:text-white mb-2">
          {summary.title}
        </h1>
      </div>

      {/* Summary content */}
      <div className="card p-6 lg:p-8">
        <Markdown content={summary.content} />
      </div>

      {/* Revision notes section */}
      <div className="card overflow-hidden">
        <button
          onClick={handleGenerateRevisionNotes}
          disabled={revisionLoading}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-navy-50 transition-colors dark:hover:bg-navy-800/50 no-select"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent-500/10 flex items-center justify-center">
              <StickyNote size={18} className="text-accent-500" />
            </div>
            <div className="text-left">
              <p className="text-sm font-medium text-navy-800 dark:text-navy-100">
                {revisionNotes ? 'Revision Notes' : 'Generate Revision Notes'}
              </p>
              <p className="text-xs text-navy-500 dark:text-navy-400">
                {revisionNotes ? 'Click to expand/collapse' : 'Condensed notes for quick exam review'}
              </p>
            </div>
          </div>
          {revisionLoading ? (
            <Loader2 size={18} className="text-brand-500 animate-spin" />
          ) : revisionNotes ? (
            showRevisionNotes ? <ChevronDown size={18} className="text-navy-400" /> : <ChevronRight size={18} className="text-navy-400" />
          ) : (
            <Sparkles size={18} className="text-brand-500" />
          )}
        </button>
        {revisionNotes && showRevisionNotes && (
          <div className="px-6 pb-6 pt-2 border-t border-navy-200 dark:border-navy-800 animate-fade-in">
            <Markdown content={revisionNotes} />
          </div>
        )}
      </div>

      {/* Follow-up questions */}
      <div className="card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-brand-50 flex items-center justify-center dark:bg-brand-500/10">
            <Send size={18} className="text-brand-600 dark:text-brand-400" />
          </div>
          <div>
            <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white">Ask a Follow-up Question</h2>
            <p className="text-xs text-navy-500 dark:text-navy-400">Get simpler explanations, examples, or clarification</p>
          </div>
        </div>

        {/* Follow-up history */}
        {followUpHistory.length > 0 && (
          <div className="space-y-2 mb-4">
            {followUpHistory.map((qa, index) => (
              <div key={index} className="rounded-xl border border-navy-200 dark:border-navy-800 overflow-hidden">
                <button
                  onClick={() => toggleFollowUp(index)}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-navy-50 transition-colors dark:hover:bg-navy-800/50 text-left"
                >
                  <span className="text-sm font-medium text-navy-800 dark:text-navy-100 flex-1 truncate">
                    {qa.question}
                  </span>
                  {expandedFollowUps.has(index) ? (
                    <ChevronDown size={16} className="text-navy-400 flex-shrink-0" />
                  ) : (
                    <ChevronRight size={16} className="text-navy-400 flex-shrink-0" />
                  )}
                </button>
                {expandedFollowUps.has(index) && (
                  <div className="px-4 pb-4 pt-1 border-t border-navy-200 dark:border-navy-800 animate-fade-in">
                    <Markdown content={qa.answer} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Question input */}
        <div className="flex gap-2">
          <input
            ref={questionInputRef}
            type="text"
            value={followUpQuestion}
            onChange={(e) => setFollowUpQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !followUpLoading && handleAskFollowUp()}
            placeholder="Ask a question about this summary..."
            className="input flex-1"
            disabled={followUpLoading}
          />
          <button
            onClick={handleAskFollowUp}
            disabled={!followUpQuestion.trim() || followUpLoading}
            className="btn-primary"
          >
            {followUpLoading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {['Explain this in simpler terms', 'Give me an example', 'What are the key takeaways?'].map((suggestion) => (
            <button
              key={suggestion}
              onClick={() => { setFollowUpQuestion(suggestion); questionInputRef.current?.focus(); }}
              className="rounded-lg bg-navy-100 dark:bg-navy-800 px-3 py-1 text-xs text-navy-600 hover:bg-navy-200 transition-colors dark:text-navy-300 dark:hover:bg-navy-700 no-select"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      {/* Delete confirmation modal */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setDeleteConfirmOpen(false)} />
          <div className="relative w-full max-w-sm card p-6 animate-scale-in shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-error-100 flex items-center justify-center mx-auto mb-4 dark:bg-error-500/20">
              <AlertCircle size={24} className="text-error-600 dark:text-error-400" />
            </div>
            <h3 className="text-lg font-display font-bold text-navy-900 dark:text-white text-center mb-2">Delete this summary?</h3>
            <p className="text-sm text-navy-600 dark:text-navy-400 text-center mb-6">
              This action cannot be undone. The summary and all follow-up Q&A will be permanently removed.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirmOpen(false)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={handleDelete} className="btn-danger flex-1">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
