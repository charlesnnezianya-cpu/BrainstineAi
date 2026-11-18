import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  backLink?: string;
  backLabel?: string;
}

export default function AuthLayout({ title, subtitle, children, backLink = '/', backLabel = 'Back to home' }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-navy-50 dark:bg-navy-950">
      {/* Left panel - branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950">
        <div className="absolute top-20 right-20 w-72 h-72 bg-brand-500/20 rounded-full blur-3xl" />
        <div className="absolute bottom-20 left-20 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl" />

        <div className="relative flex flex-col justify-between p-12 text-white w-full">
          <Link to="/">
            <Logo size="lg" />
          </Link>

          <div className="max-w-md">
            <h2 className="text-3xl font-display font-bold mb-4 leading-tight">
              Transform your study materials into clear, structured summaries
            </h2>
            <p className="text-navy-200 leading-relaxed">
              Upload PDFs, images, audio, or paste text directly.
              Brainstine uses AI to generate the academic summaries you need —
              short, detailed, or comprehensive.
            </p>

            <div className="mt-8 space-y-3">
              {[
                'Three summary types for every study need',
                'Follow-up questions and revision notes',
                'Export to PDF and save for later',
                'Secure — your data stays private',
              ].map((item) => (
                <div key={item} className="flex items-center gap-3 text-navy-200">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  {item}
                </div>
              ))}
            </div>
          </div>

          <p className="text-sm text-navy-300 no-select">
            Brainstine — Your Personal AI-Powered Academic Companion
          </p>
        </div>
      </div>

      {/* Right panel - form */}
      <div className="flex-1 flex flex-col">
        <div className="flex items-center justify-between px-4 lg:px-8 h-16">
          <Link to="/" className="flex items-center gap-2 text-sm text-navy-600 hover:text-navy-900 transition-colors dark:text-navy-300 dark:hover:text-navy-100 no-select">
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">{backLabel}</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="lg:hidden">
              <Logo size="sm" />
            </span>
            <ThemeToggle />
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-4 py-8">
          <div className="w-full max-w-md animate-fade-in-up">
            <h1 className="text-2xl lg:text-3xl font-display font-bold text-navy-900 mb-2 dark:text-white">
              {title}
            </h1>
            <p className="text-navy-600 mb-8 dark:text-navy-400">
              {subtitle}
            </p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
