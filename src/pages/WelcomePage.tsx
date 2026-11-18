import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, FileText, Image, Mic, BookOpen, Zap, Shield, Brain } from 'lucide-react';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { useAuth } from '@/contexts/AuthContext';

const features = [
  {
    icon: FileText,
    title: 'PDF Summaries',
    description: 'Upload your PDFs and get structured academic summaries in seconds.',
  },
  {
    icon: Image,
    title: 'Image OCR',
    description: 'Snap a photo of your textbook or notes — we extract and summarize the text.',
  },
  {
    icon: Mic,
    title: 'Audio Transcription',
    description: 'Upload voice notes and lectures. We transcribe and summarize them for you.',
  },
  {
    icon: BookOpen,
    title: 'Three Summary Types',
    description: 'Choose from short, detailed, or comprehensive study notes tailored to your needs.',
  },
  {
    icon: Sparkles,
    title: 'Follow-up Questions',
    description: 'Ask questions about your summaries and get simpler explanations on demand.',
  },
  {
    icon: Zap,
    title: 'Revision Notes',
    description: 'Generate condensed revision notes designed for quick pre-exam review.',
  },
];

export default function WelcomePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-b from-navy-50 via-white to-navy-50 dark:from-navy-950 dark:via-navy-900 dark:to-navy-950">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-navy-200 dark:bg-navy-900/80 dark:border-navy-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 lg:px-8 h-16">
          <Logo size="md" />
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <Link to="/dashboard" className="btn-primary">
                Go to Dashboard <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/signin" className="btn-ghost">
                  Sign In
                </Link>
                <Link to="/signup" className="btn-primary">
                  Get Started <ArrowRight size={16} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-50/50 via-transparent to-cyan-500/5 dark:from-brand-500/5 dark:via-transparent dark:to-cyan-500/5" />
        <div className="absolute top-20 right-10 w-72 h-72 bg-brand-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-10 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 lg:px-8 py-20 lg:py-32 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 border border-brand-200 px-4 py-1.5 text-sm font-medium text-brand-700 mb-6 animate-fade-in-up dark:bg-brand-500/10 dark:border-brand-500/20 dark:text-brand-300">
            <Sparkles size={14} />
            AI-Powered Study Companion
          </div>

          <h1 className="text-4xl lg:text-6xl font-display font-extrabold text-navy-900 tracking-tight mb-6 animate-fade-in-up dark:text-white" style={{ animationDelay: '0.05s' }}>
            Your Personal AI-Powered
            <br />
            <span className="bg-gradient-to-r from-brand-600 to-cyan-500 bg-clip-text text-transparent">
              Academic Companion
            </span>
          </h1>

          <p className="text-lg lg:text-xl text-navy-600 max-w-2xl mx-auto mb-10 leading-relaxed animate-fade-in-up dark:text-navy-300" style={{ animationDelay: '0.1s' }}>
            Brainstine helps you upload learning materials, understand difficult topics,
            and generate well-structured academic summaries — all powered by AI.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in-up" style={{ animationDelay: '0.15s' }}>
            <Link to={user ? '/dashboard' : '/signup'} className="btn-primary text-base px-7 py-3">
              {user ? 'Go to Dashboard' : 'Get Started Free'}
              <ArrowRight size={18} />
            </Link>
            <Link to="/signin" className="btn-secondary text-base px-7 py-3">
              Sign In
            </Link>
          </div>

          <div className="mt-12 flex items-center justify-center gap-8 text-sm text-navy-500 dark:text-navy-400 animate-fade-in-up no-select" style={{ animationDelay: '0.2s' }}>
            <div className="flex items-center gap-2">
              <Shield size={16} className="text-success-600" />
              Secure & Private
            </div>
            <div className="flex items-center gap-2">
              <Brain size={16} className="text-brand-500" />
              AI-Powered
            </div>
            <div className="flex items-center gap-2">
              <BookOpen size={16} className="text-cyan-500" />
              Study Smarter
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-4 lg:px-8 py-16 lg:py-24">
        <div className="text-center mb-12">
          <h2 className="text-3xl lg:text-4xl font-display font-bold text-navy-900 mb-4 dark:text-white">
            Everything you need to study smarter
          </h2>
          <p className="text-lg text-navy-600 max-w-2xl mx-auto dark:text-navy-300">
            From PDFs to voice notes, Brainstine handles all your study materials
            and transforms them into organized, digestible summaries.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map(({ icon: Icon, title, description }, i) => (
            <div
              key={title}
              className="card-hover p-6 animate-fade-in-up"
              style={{ animationDelay: `${i * 0.05}s` }}
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-500/10 to-cyan-500/10 flex items-center justify-center mb-4">
                <Icon size={24} className="text-brand-600 dark:text-brand-400" />
              </div>
              <h3 className="text-lg font-display font-bold text-navy-900 mb-2 dark:text-white">
                {title}
              </h3>
              <p className="text-sm text-navy-600 leading-relaxed dark:text-navy-400">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-5xl mx-auto px-4 lg:px-8 py-16">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-800 to-navy-950 p-10 lg:p-16 text-center shadow-xl">
          <div className="absolute top-0 right-0 w-64 h-64 bg-brand-500/20 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl" />
          <div className="relative">
            <h2 className="text-3xl lg:text-4xl font-display font-bold text-white mb-4">
              Ready to transform your studying?
            </h2>
            <p className="text-lg text-navy-200 mb-8 max-w-xl mx-auto">
              Join Brainstine today and turn your study materials into
              clear, structured summaries that actually help you learn.
            </p>
            <Link
              to={user ? '/dashboard' : '/signup'}
              className="inline-flex items-center gap-2 rounded-xl bg-white text-navy-900 font-semibold px-7 py-3 text-base hover:bg-navy-50 transition-all active:scale-[0.98] no-select shadow-lg"
            >
              {user ? 'Go to Dashboard' : 'Get Started Free'}
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-navy-200 dark:border-navy-800">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="text-sm text-navy-500 dark:text-navy-400 no-select">
            Brainstine — Your Personal AI-Powered Academic Companion
          </p>
        </div>
      </footer>
    </div>
  );
}
