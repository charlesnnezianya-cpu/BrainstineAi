import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  FileText,
  Image,
  Mic,
  Type,
  X,
  Sparkles,
  AlertCircle,
  Loader2,
  CheckCircle2,
  FileAudio,
  ClipboardPaste,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ToastProvider';
import { supabase } from '@/lib/supabase';
import { generateSummary } from '@/lib/aiService';
import {
  extractTextFromPdf,
  extractTextFromImage,
  transcribeAudio,
} from '@/lib/contentExtraction';
import { formatBytes, countWords } from '@/lib/utils';
import type { SummaryType, MaterialType } from '@/types';
import type { LucideIcon } from 'lucide-react';

type Stage = 'upload' | 'processing' | 'ready' | 'summarizing';

interface UploadedFile {
  file: File;
  type: MaterialType;
  progress: number;
  status: 'uploading' | 'extracting' | 'done' | 'error';
  extractedText: string;
  error?: string;
}

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

const acceptedTypes: Record<MaterialType, { exts: string[]; mimes: string[]; icon: LucideIcon; label: string }> = {
  pdf: { exts: ['.pdf'], mimes: ['application/pdf'], icon: FileText, label: 'PDF' },
  image: { exts: ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'], mimes: ['image/png', 'image/jpeg', 'image/webp', 'image/bmp', 'image/gif'], icon: Image, label: 'Image' },
  audio: { exts: ['.mp3', '.wav', '.m4a', '.ogg', '.webm'], mimes: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/ogg', 'audio/webm'], icon: Mic, label: 'Audio' },
  text: { exts: ['.txt', '.md'], mimes: ['text/plain', 'text/markdown'], icon: Type, label: 'Text' },
};

function detectFileType(file: File): MaterialType | null {
  const ext = '.' + file.name.split('.').pop()?.toLowerCase();
  for (const [type, config] of Object.entries(acceptedTypes)) {
    if (config.mimes.includes(file.type) || config.exts.includes(ext)) {
      return type as MaterialType;
    }
  }
  return null;
}

const summaryTypes: { value: SummaryType; label: string; description: string; icon: LucideIcon }[] = [
  { value: 'short', label: 'Short Summary', description: 'A concise overview of the key points', icon: Sparkles },
  { value: 'detailed', label: 'Detailed Summary', description: 'Thorough explanation of important concepts', icon: FileText },
  { value: 'comprehensive', label: 'Comprehensive Study Notes', description: 'Extensive, structured academic notes', icon: Type },
];

export default function SummarizerPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const [stage, setStage] = useState<Stage>('upload');
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [showPasteMode, setShowPasteMode] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedSummaryType, setSelectedSummaryType] = useState<SummaryType>('detailed');
  const [summaryTitle, setSummaryTitle] = useState('');
  const [extractionProgress, setExtractionProgress] = useState(0);
  const [extractionStatus, setExtractionStatus] = useState('');
  const [error, setError] = useState('');

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current++;
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current = 0;
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) handleFile(files[0]);
  }, []);

  const handleFile = async (file: File) => {
    setError('');

    if (file.size > MAX_FILE_SIZE) {
      setError(`File is too large (${formatBytes(file.size)}). Maximum size is 25MB.`);
      toast.error('File too large. Maximum size is 25MB.');
      return;
    }

    const type = detectFileType(file);
    if (!type) {
      setError(`Unsupported file type: ${file.name}. Supported formats: PDF, images (PNG, JPG, WebP), audio (MP3, WAV, M4A, OGG, WebM), and text files.`);
      toast.error('Unsupported file type.');
      return;
    }

    setShowPasteMode(false);
    setPastedText('');
    setUploadedFile({ file, type, progress: 0, status: 'extracting', extractedText: '' });
    setStage('processing');
    setExtractionProgress(0);
    setSummaryTitle(file.name.replace(/\.[^.]+$/, ''));

    try {
      let text = '';
      if (type === 'pdf') {
        setExtractionStatus('Extracting text from PDF...');
        text = await extractTextFromPdf(file, (p) => setExtractionProgress(p * 100));
      } else if (type === 'image') {
        setExtractionStatus('Running OCR on image...');
        text = await extractTextFromImage(file, (p) => setExtractionProgress(p * 100));
      } else if (type === 'audio') {
        setExtractionStatus('Transcribing audio...');
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('Not authenticated');
        text = await transcribeAudio(file, session.access_token, (p) => setExtractionProgress(p * 100));
      } else {
        setExtractionStatus('Reading text file...');
        text = await file.text();
        setExtractionProgress(100);
      }

      if (!text || text.trim().length < 10) {
        throw new Error('Could not extract enough text from this file. The document may be empty, scanned without text layers, or too short.');
      }

      setUploadedFile((prev) => prev ? { ...prev, status: 'done', extractedText: text } : prev);
      setStage('ready');
      toast.success(`Extracted ${countWords(text)} words from your ${type} file.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Extraction failed.';
      setUploadedFile((prev) => prev ? { ...prev, status: 'error', error: msg } : prev);
      setError(msg);
      toast.error(msg);
      setStage('upload');
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  };

  const removeFile = () => {
    setUploadedFile(null);
    setStage('upload');
    setExtractionProgress(0);
    setError('');
    setSummaryTitle('');
  };

  const handleGenerateSummary = async () => {
    const text = uploadedFile?.extractedText || pastedText;
    if (!text || text.trim().length < 10) {
      toast.error('Not enough text to summarize.');
      return;
    }

    setStage('summarizing');
    setError('');

    let materialId: string | undefined;
    if (uploadedFile) {
      const { data, error: dbError } = await supabase
        .from('materials')
        .insert({
          title: summaryTitle || uploadedFile.file.name,
          type: uploadedFile.type,
          status: 'ready',
          file_size: uploadedFile.file.size,
          mime_type: uploadedFile.file.type,
          extracted_text: uploadedFile.extractedText,
          word_count: countWords(uploadedFile.extractedText),
        })
        .select('id')
        .single();
      if (!dbError && data) materialId = data.id;
    }

    try {
      const result = await generateSummary(
        text,
        selectedSummaryType,
        summaryTitle || 'Untitled Summary',
        materialId,
      );
      toast.success('Summary generated successfully!');
      navigate(`/summary/${result.summaryId}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Summarization failed.';
      if (msg.startsWith('AI_NOT_CONFIGURED')) {
        const [, envVar, ...rest] = msg.split(':');
        const instructions = rest.join(':');
        setError(
          `AI service is not configured. The ${envVar} secret is required for summarization. ` +
          (instructions || 'Please add it in your Supabase project settings under Edge Functions > Secrets.') +
          ' You can still upload and extract text from materials — summarization will be available once the key is added.'
        );
      } else {
        setError(msg);
        toast.error(msg);
      }
      setStage('ready');
    }
  };

  const hasContent = (uploadedFile?.extractedText && uploadedFile.extractedText.length > 0) || (pastedText.trim().length > 10);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl lg:text-3xl font-display font-bold text-navy-900 dark:text-white mb-2">
          AI Study Material Summarizer
        </h1>
        <p className="text-navy-600 dark:text-navy-400">
          Upload a PDF, image, audio file, or paste text — Brainstine will extract the content and generate a structured academic summary.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-error-50 border border-error-200 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:border-error-500/20 dark:text-error-400 animate-fade-in flex items-start gap-3">
          <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
          <p className="flex-1">{error}</p>
          <button onClick={() => setError('')} className="text-error-400 hover:text-error-600 dark:hover:text-error-300">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Upload / Processing / Ready stages */}
      {stage === 'upload' && !showPasteMode && (
        <div
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className={`relative rounded-2xl border-2 border-dashed transition-all duration-200 ${
            isDragging
              ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-500/10'
              : 'border-navy-300 dark:border-navy-700'
          }`}
        >
          <div className="p-10 lg:p-16 text-center">
            <div className={`w-20 h-20 rounded-2xl mx-auto mb-6 flex items-center justify-center transition-all duration-300 ${
              isDragging ? 'bg-brand-500/20 scale-110' : 'bg-brand-50 dark:bg-brand-500/10'
            }`}>
              <Upload size={36} className={isDragging ? 'text-brand-600' : 'text-brand-500'} />
            </div>
            <h3 className="text-xl font-display font-bold text-navy-900 mb-2 dark:text-white">
              {isDragging ? 'Drop your file here' : 'Drag & drop your study material'}
            </h3>
            <p className="text-navy-500 dark:text-navy-400 mb-6">
              or click to browse — PDF, images, audio, and text files supported (max 25MB)
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button onClick={() => fileInputRef.current?.click()} className="btn-primary">
                <Upload size={18} /> Select File
              </button>
              <button
                onClick={() => { setShowPasteMode(true); setUploadedFile(null); }}
                className="btn-secondary"
              >
                <ClipboardPaste size={18} /> Paste Text
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              accept=".pdf,.png,.jpg,.jpeg,.webp,.bmp,.gif,.txt,.md,.mp3,.wav,.m4a,.ogg,.webm"
              className="hidden"
            />

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              {(Object.entries(acceptedTypes) as [MaterialType, typeof acceptedTypes[MaterialType]][]).map(([type, config]) => (
                <div key={type} className="flex items-center gap-2 text-sm text-navy-500 dark:text-navy-400 no-select">
                  <config.icon size={16} className="text-brand-500" />
                  {config.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Paste text mode */}
      {stage === 'upload' && showPasteMode && (
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-display font-bold text-navy-900 dark:text-white">Paste your text</h3>
            <button onClick={() => setShowPasteMode(false)} className="btn-ghost">
              <X size={16} /> Cancel
            </button>
          </div>
          <textarea
            value={pastedText}
            onChange={(e) => { setPastedText(e.target.value); setSummaryTitle('Pasted Text'); }}
            placeholder="Paste your study material text here..."
            className="input min-h-[200px] lg:min-h-[300px] resize-y"
          />
          <div className="flex items-center justify-between">
            <p className="text-sm text-navy-500 dark:text-navy-400">
              {pastedText.trim() ? `${countWords(pastedText)} words` : 'Start typing or paste text'}
            </p>
            <button
              onClick={() => { setShowPasteMode(false); setStage('ready'); }}
              disabled={pastedText.trim().length < 10}
              className="btn-primary"
            >
              <CheckCircle2 size={18} /> Use This Text
            </button>
          </div>
        </div>
      )}

      {/* Processing stage */}
      {stage === 'processing' && uploadedFile && (
        <div className="card p-8 lg:p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-brand-50 flex items-center justify-center mx-auto mb-6 dark:bg-brand-500/10">
            <Loader2 size={32} className="text-brand-500 animate-spin" />
          </div>
          <h3 className="text-xl font-display font-bold text-navy-900 mb-2 dark:text-white">
            {extractionStatus}
          </h3>
          <p className="text-navy-500 dark:text-navy-400 mb-6">{uploadedFile.file.name}</p>
          <div className="max-w-md mx-auto">
            <div className="h-2 rounded-full bg-navy-100 overflow-hidden dark:bg-navy-800">
              <div
                className="h-full bg-gradient-to-r from-brand-500 to-cyan-500 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(5, extractionProgress)}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-navy-500 dark:text-navy-400">{Math.round(extractionProgress)}%</p>
          </div>
        </div>
      )}

      {/* Ready stage — show extracted content and summary options */}
      {(stage === 'ready' || stage === 'summarizing') && (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left: extracted content */}
          <div className="lg:col-span-2 space-y-4">
            {uploadedFile && (
              <div className="card p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-brand-50 flex items-center justify-center dark:bg-brand-500/10">
                      {(() => {
                        const Icon = acceptedTypes[uploadedFile.type].icon;
                        return <Icon size={20} className="text-brand-600 dark:text-brand-400" />;
                      })()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{uploadedFile.file.name}</p>
                      <p className="text-xs text-navy-500 dark:text-navy-400">
                        {formatBytes(uploadedFile.file.size)} · {countWords(uploadedFile.extractedText)} words extracted
                      </p>
                    </div>
                  </div>
                  <button onClick={removeFile} className="btn-ghost text-sm">
                    <X size={16} /> Remove
                  </button>
                </div>
                <div className="rounded-xl bg-navy-50 dark:bg-navy-800/50 p-4 max-h-64 overflow-y-auto scrollbar-thin">
                  <p className="text-sm text-navy-600 dark:text-navy-300 whitespace-pre-wrap selectable">
                    {uploadedFile.extractedText.slice(0, 1000)}
                    {uploadedFile.extractedText.length > 1000 && '...'}
                  </p>
                </div>
              </div>
            )}

            {!uploadedFile && pastedText && (
              <div className="card p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium text-navy-800 dark:text-navy-100">Pasted Text</h3>
                  <button onClick={() => { setPastedText(''); setStage('upload'); setShowPasteMode(false); }} className="btn-ghost text-sm">
                    <X size={16} /> Clear
                  </button>
                </div>
                <div className="rounded-xl bg-navy-50 dark:bg-navy-800/50 p-4 max-h-64 overflow-y-auto scrollbar-thin">
                  <p className="text-sm text-navy-600 dark:text-navy-300 whitespace-pre-wrap selectable">
                    {pastedText.slice(0, 1000)}
                    {pastedText.length > 1000 && '...'}
                  </p>
                </div>
              </div>
            )}

            <div className="card p-5">
              <label className="label" htmlFor="title">Summary Title</label>
              <input
                id="title"
                type="text"
                value={summaryTitle}
                onChange={(e) => setSummaryTitle(e.target.value)}
                className="input"
                placeholder="Give your summary a title"
              />
            </div>
          </div>

          {/* Right: summary type selection */}
          <div className="space-y-4">
            <div className="card p-5">
              <h3 className="text-sm font-display font-bold text-navy-900 mb-4 dark:text-white no-select">
                Choose Summary Type
              </h3>
              <div className="space-y-2">
                {summaryTypes.map(({ value, label, description, icon: Icon }) => (
                  <button
                    key={value}
                    onClick={() => setSelectedSummaryType(value)}
                    disabled={stage === 'summarizing'}
                    className={`w-full text-left rounded-xl p-3 border transition-all duration-200 ${
                      selectedSummaryType === value
                        ? 'border-brand-400 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                        : 'border-navy-200 hover:border-navy-300 dark:border-navy-700 dark:hover:border-navy-600'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Icon size={18} className={`mt-0.5 ${selectedSummaryType === value ? 'text-brand-600 dark:text-brand-400' : 'text-navy-400'}`} />
                      <div>
                        <p className={`text-sm font-medium ${selectedSummaryType === value ? 'text-brand-700 dark:text-brand-300' : 'text-navy-700 dark:text-navy-200'}`}>{label}</p>
                        <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5">{description}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleGenerateSummary}
              disabled={!hasContent || stage === 'summarizing'}
              className="btn-primary w-full text-base py-3"
            >
              {stage === 'summarizing' ? (
                <><Loader2 size={18} className="animate-spin" /> Generating Summary...</>
              ) : (
                <><Sparkles size={18} /> Generate Summary</>
              )}
            </button>
            {stage === 'summarizing' && (
              <p className="text-xs text-center text-navy-500 dark:text-navy-400 no-select">
                This may take 10-30 seconds depending on document size
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
