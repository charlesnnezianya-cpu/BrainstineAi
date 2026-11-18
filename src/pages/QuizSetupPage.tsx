import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Sparkles,
  ClipboardPaste,
  Lightbulb,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ListChecks,
  PenLine,
  LayoutGrid,
  Gauge,
  Clock,
  Hash,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { generateQuiz } from '@/lib/aiService';
import { useToast } from '@/components/ToastProvider';
import { formatRelativeTime } from '@/lib/utils';
import type { Material, Summary, ExamFormat, ExamDifficulty, ExamSource } from '@/types';
import type { LucideIcon } from 'lucide-react';

type SourceMode = 'material' | 'summary' | 'text' | 'topic';

const sourceOptions: { mode: SourceMode; label: string; icon: LucideIcon; description: string }[] = [
  { mode: 'material', label: 'Study Material', icon: FileText, description: 'Use an uploaded document' },
  { mode: 'summary', label: 'Saved Summary', icon: Sparkles, description: 'Use an AI-generated summary' },
  { mode: 'text', label: 'Paste Text', icon: ClipboardPaste, description: 'Paste content directly' },
  { mode: 'topic', label: 'Enter Topic', icon: Lightbulb, description: 'Type a subject manually' },
];

const formatOptions: { value: ExamFormat; label: string; icon: LucideIcon; description: string }[] = [
  { value: 'objective', label: 'Objective', icon: ListChecks, description: 'Multiple-choice (A, B, C, D)' },
  { value: 'theory', label: 'Theory', icon: PenLine, description: 'Short & long answer questions' },
  { value: 'mixed', label: 'Mixed', icon: LayoutGrid, description: 'Combination of both' },
];

const difficultyOptions: { value: ExamDifficulty; label: string; description: string }[] = [
  { value: 'easy', label: 'Easy', description: 'Basic recall' },
  { value: 'intermediate', label: 'Intermediate', description: 'Comprehension & application' },
  { value: 'advanced', label: 'Advanced', description: 'Deep analysis & synthesis' },
  { value: 'mixed', label: 'Mixed', description: 'Balanced variety' },
];

const quantityOptions = [10, 20, 30, 40];

const timerOptions = [
  { value: 0, label: 'No timer' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '60 min' },
  { value: 90, label: '90 min' },
];

export default function QuizSetupPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [sourceMode, setSourceMode] = useState<SourceMode>('material');
  const [materials, setMaterials] = useState<Material[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('');
  const [selectedSummaryId, setSelectedSummaryId] = useState<string>('');
  const [pastedText, setPastedText] = useState('');
  const [topicText, setTopicText] = useState('');
  const [format, setFormat] = useState<ExamFormat>('objective');
  const [difficulty, setDifficulty] = useState<ExamDifficulty>('intermediate');
  const [questionCount, setQuestionCount] = useState(10);
  const [timerMinutes, setTimerMinutes] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadData() {
      const [matRes, sumRes] = await Promise.all([
        supabase.from('materials').select('*').eq('status', 'ready').order('created_at', { ascending: false }),
        supabase.from('summaries').select('*').order('created_at', { ascending: false }),
      ]);
      setMaterials((matRes.data as Material[]) || []);
      setSummaries((sumRes.data as Summary[]) || []);
    }
    loadData();
  }, []);

  const handleGenerate = async () => {
    setError('');

    let sourceContent = '';
    let sourceTitle = '';
    let sourceType: ExamSource;

    if (sourceMode === 'material') {
      const mat = materials.find((m) => m.id === selectedMaterialId);
      if (!mat) {
        setError('Please select a study material.');
        return;
      }
      sourceContent = mat.extracted_text || '';
      sourceTitle = mat.title;
      sourceType = 'material';
    } else if (sourceMode === 'summary') {
      const sum = summaries.find((s) => s.id === selectedSummaryId);
      if (!sum) {
        setError('Please select a saved summary.');
        return;
      }
      sourceContent = sum.content;
      sourceTitle = sum.title;
      sourceType = 'summary';
    } else if (sourceMode === 'text') {
      if (pastedText.trim().length < 10) {
        setError('Please paste at least a few sentences of text.');
        return;
      }
      sourceContent = pastedText;
      sourceTitle = 'Pasted Text Quiz';
      sourceType = 'text';
    } else {
      if (topicText.trim().length < 3) {
        setError('Please enter a subject or topic.');
        return;
      }
      sourceContent = `Generate questions about the following academic topic: ${topicText.trim()}`;
      sourceTitle = topicText.trim();
      sourceType = 'topic';
    }

    if (sourceContent.trim().length < 10 && sourceType !== 'topic') {
      setError('The selected source does not have enough text content to generate questions.');
      return;
    }

    setLoading(true);
    try {
      const result = await generateQuiz({
        sourceType,
        sourceContent,
        sourceTitle,
        format,
        difficulty,
        questionCount,
      });

      if (!result.examinationId) {
        throw new Error('Failed to create examination record.');
      }

      // Store timer config in sessionStorage for the exam page
      sessionStorage.setItem(`exam-timer-${result.examinationId}`, JSON.stringify({ timerMinutes }));

      toast.success('Quiz generated! Get ready to start.');
      navigate(`/exam/${result.examinationId}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Quiz generation failed.';
      if (msg.startsWith('AI_NOT_CONFIGURED')) {
        const parts = msg.split(':');
        setError(
          `AI service is not configured. The ${parts[1]} secret is required for quiz generation. ` +
          (parts[2] || 'Please add it in your Supabase project settings under Edge Functions > Secrets.')
        );
      } else {
        setError(msg);
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl lg:text-3xl font-display font-bold text-navy-900 dark:text-white mb-2">
          AI Quiz & Examination
        </h1>
        <p className="text-navy-600 dark:text-navy-400">
          Generate quizzes from your study materials and test your knowledge with AI-graded assessments.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-error-50 border border-error-200 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:border-error-500/20 dark:text-error-400 animate-fade-in flex items-start gap-3">
          <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
          <p className="flex-1">{error}</p>
        </div>
      )}

      {/* Step 1: Source Selection */}
      <div className="card p-6">
        <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white mb-1 no-select">
          1. Choose Your Source
        </h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mb-4 no-select">
          Where should the questions come from?
        </p>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          {sourceOptions.map(({ mode, label, icon: Icon, description }) => (
            <button
              key={mode}
              onClick={() => setSourceMode(mode)}
              className={`rounded-xl p-4 border-2 text-left transition-all duration-200 ${
                sourceMode === mode
                  ? 'border-brand-400 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                  : 'border-navy-200 hover:border-navy-300 dark:border-navy-700 dark:hover:border-navy-600'
              }`}
            >
              <Icon size={20} className={`mb-2 ${sourceMode === mode ? 'text-brand-600 dark:text-brand-400' : 'text-navy-400'}`} />
              <p className={`text-sm font-medium ${sourceMode === mode ? 'text-brand-700 dark:text-brand-300' : 'text-navy-700 dark:text-navy-200'}`}>{label}</p>
              <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5">{description}</p>
            </button>
          ))}
        </div>

        {/* Source-specific content */}
        {sourceMode === 'material' && (
          <div>
            {materials.length === 0 ? (
              <div className="text-center py-6 rounded-xl bg-navy-50 dark:bg-navy-800/50">
                <p className="text-sm text-navy-500 dark:text-navy-400 mb-3">No uploaded materials yet.</p>
                <button onClick={() => navigate('/summarizer')} className="btn-primary">
                  <FileText size={16} /> Upload Material
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto scrollbar-thin">
                {materials.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMaterialId(m.id)}
                    className={`w-full flex items-center gap-3 rounded-xl p-3 border text-left transition-all ${
                      selectedMaterialId === m.id
                        ? 'border-brand-400 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                        : 'border-navy-200 hover:border-navy-300 dark:border-navy-700 dark:hover:border-navy-600'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-brand-50 flex items-center justify-center flex-shrink-0 dark:bg-brand-500/10">
                      <FileText size={16} className="text-brand-600 dark:text-brand-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-navy-800 truncate dark:text-navy-100">{m.title}</p>
                      <p className="text-xs text-navy-500 dark:text-navy-400">{m.word_count || 0} words · {formatRelativeTime(m.created_at)}</p>
                    </div>
                    {selectedMaterialId === m.id && <CheckCircle2 size={18} className="text-brand-600 flex-shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {sourceMode === 'summary' && (
          <div>
            {summaries.length === 0 ? (
              <div className="text-center py-6 rounded-xl bg-navy-50 dark:bg-navy-800/50">
                <p className="text-sm text-navy-500 dark:text-navy-400 mb-3">No summaries yet.</p>
                <button onClick={() => navigate('/summarizer')} className="btn-primary">
                  <Sparkles size={16} /> Create Summary
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto scrollbar-thin">
                {summaries.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSummaryId(s.id)}
                    className={`w-full flex items-center gap-3 rounded-xl p-3 border text-left transition-all ${
                      selectedSummaryId === s.id
                        ? 'border-brand-400 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                        : 'border-navy-200 hover:border-navy-300 dark:border-navy-700 dark:hover:border-navy-600'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-brand-50 flex items-center justify-center flex-shrink-0 dark:bg-brand-500/10">
                      <Sparkles size={16} className="text-brand-600 dark:text-brand-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-navy-800 truncate dark:text-navy-100">{s.title}</p>
                      <p className="text-xs text-navy-500 dark:text-navy-400">{s.summary_type} · {s.word_count || 0} words</p>
                    </div>
                    {selectedSummaryId === s.id && <CheckCircle2 size={18} className="text-brand-600 flex-shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {sourceMode === 'text' && (
          <textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="Paste the study material text you want questions generated from..."
            className="input min-h-[150px] resize-y"
          />
        )}

        {sourceMode === 'topic' && (
          <div>
            <input
              type="text"
              value={topicText}
              onChange={(e) => setTopicText(e.target.value)}
              placeholder="e.g., Photosynthesis, World War II, Linear Algebra..."
              className="input"
            />
            <p className="mt-2 text-xs text-navy-400 dark:text-navy-500">
              Note: Topic-based questions are generated from AI's general knowledge. For best results, use uploaded materials or pasted text.
            </p>
          </div>
        )}
      </div>

      {/* Step 2: Format & Difficulty */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white mb-1 no-select flex items-center gap-2">
            <LayoutGrid size={18} className="text-brand-500" /> 2. Question Format
          </h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mb-4 no-select">Choose your exam style</p>
          <div className="space-y-2">
            {formatOptions.map(({ value, label, icon: Icon, description }) => (
              <button
                key={value}
                onClick={() => setFormat(value)}
                className={`w-full flex items-center gap-3 rounded-xl p-3 border text-left transition-all ${
                  format === value
                    ? 'border-brand-400 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                    : 'border-navy-200 hover:border-navy-300 dark:border-navy-700 dark:hover:border-navy-600'
                }`}
              >
                <Icon size={18} className={format === value ? 'text-brand-600 dark:text-brand-400' : 'text-navy-400'} />
                <div className="flex-1">
                  <p className={`text-sm font-medium ${format === value ? 'text-brand-700 dark:text-brand-300' : 'text-navy-700 dark:text-navy-200'}`}>{label}</p>
                  <p className="text-xs text-navy-500 dark:text-navy-400">{description}</p>
                </div>
                {format === value && <CheckCircle2 size={18} className="text-brand-600" />}
              </button>
            ))}
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white mb-1 no-select flex items-center gap-2">
            <Gauge size={18} className="text-brand-500" /> 3. Difficulty Level
          </h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mb-4 no-select">How challenging should it be?</p>
          <div className="grid grid-cols-2 gap-2">
            {difficultyOptions.map(({ value, label, description }) => (
              <button
                key={value}
                onClick={() => setDifficulty(value)}
                className={`rounded-xl p-3 border text-left transition-all ${
                  difficulty === value
                    ? 'border-brand-400 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                    : 'border-navy-200 hover:border-navy-300 dark:border-navy-700 dark:hover:border-navy-600'
                }`}
              >
                <p className={`text-sm font-medium ${difficulty === value ? 'text-brand-700 dark:text-brand-300' : 'text-navy-700 dark:text-navy-200'}`}>{label}</p>
                <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5">{description}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Step 4: Quantity & Timer */}
      <div className="card p-6">
        <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white mb-1 no-select flex items-center gap-2">
          <Hash size={18} className="text-brand-500" /> 4. Quantity & Timer
        </h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mb-4 no-select">Set the number of questions and optional time limit</p>

        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <label className="label">Number of Questions</label>
            <div className="grid grid-cols-4 gap-2">
              {quantityOptions.map((qty) => (
                <button
                  key={qty}
                  onClick={() => setQuestionCount(qty)}
                  className={`rounded-xl py-3 text-sm font-semibold border transition-all ${
                    questionCount === qty
                      ? 'border-brand-400 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-300'
                      : 'border-navy-200 text-navy-600 hover:border-navy-300 dark:border-navy-700 dark:text-navy-300 dark:hover:border-navy-600'
                  }`}
                >
                  {qty}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label flex items-center gap-2"><Clock size={14} /> Timer (Optional)</label>
            <div className="grid grid-cols-5 gap-2">
              {timerOptions.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setTimerMinutes(t.value)}
                  className={`rounded-xl py-2.5 text-xs font-medium border transition-all ${
                    timerMinutes === t.value
                      ? 'border-brand-400 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-300'
                      : 'border-navy-200 text-navy-600 hover:border-navy-300 dark:border-navy-700 dark:text-navy-300 dark:hover:border-navy-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-navy-400 dark:text-navy-500">
              The exam auto-submits when the timer expires.
            </p>
          </div>
        </div>
      </div>

      {/* Generate button */}
      <div className="flex justify-center pt-2">
        <button
          onClick={handleGenerate}
          disabled={loading}
          className="btn-primary text-base px-8 py-3"
        >
          {loading ? (
            <><Loader2 size={18} className="animate-spin" /> Generating Quiz...</>
          ) : (
            <><Sparkles size={18} /> Generate Quiz</>
          )}
        </button>
      </div>

      {loading && (
        <p className="text-center text-sm text-navy-500 dark:text-navy-400 no-select">
          AI is creating your questions. This may take 15-40 seconds depending on quantity.
        </p>
      )}
    </div>
  );
}
