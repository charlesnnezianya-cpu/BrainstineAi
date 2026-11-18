import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  Bookmark,
  Settings,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { getInitials } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/summarizer', label: 'AI Summarizer', icon: Sparkles },
  { to: '/quiz', label: 'Quiz & Exam', icon: GraduationCap },
  { to: '/saved', label: 'Saved Summaries', icon: Bookmark },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const isActive = (path: string) =>
    location.pathname === path || (path !== '/dashboard' && location.pathname.startsWith(path));

  const sidebarContent = (
    <>
      <div className="px-5 py-5">
        <Link to="/dashboard" onClick={() => setMobileOpen(false)}>
          <Logo size="md" />
        </Link>
      </div>

      <nav className="flex-1 px-3 py-2 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 no-select ${
              isActive(to)
                ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                : 'text-navy-600 hover:bg-navy-100 hover:text-navy-900 dark:text-navy-300 dark:hover:bg-navy-800 dark:hover:text-navy-100'
            }`}
          >
            <Icon size={18} className={isActive(to) ? 'text-brand-600 dark:text-brand-400' : ''} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="px-3 py-4 border-t border-navy-200 dark:border-navy-800">
        <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-navy-50 dark:bg-navy-800/50">
          <div className="flex-shrink-0 w-9 h-9 rounded-full bg-gradient-to-br from-brand-500 to-navy-700 flex items-center justify-center text-white text-sm font-semibold no-select">
            {profile ? getInitials(profile.display_name) : '?'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-navy-800 truncate dark:text-navy-100">
              {profile?.display_name || 'Student'}
            </p>
            <p className="text-xs text-navy-500 truncate dark:text-navy-400">
              {profile?.email}
            </p>
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="mt-2 w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-600 hover:bg-error-50 hover:text-error-600 transition-all duration-200 no-select dark:text-navy-300 dark:hover:bg-error-500/10 dark:hover:text-error-400"
        >
          <LogOut size={18} />
          Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-navy-50 dark:bg-navy-950">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-navy-200 flex-col z-30 dark:bg-navy-900 dark:border-navy-800">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute left-0 top-0 bottom-0 w-64 bg-white flex flex-col animate-slide-in-right dark:bg-navy-900">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-navy-400 hover:text-navy-700 dark:hover:text-navy-200"
            >
              <X size={20} />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-navy-200 dark:bg-navy-900/80 dark:border-navy-800">
          <div className="flex items-center justify-between px-4 lg:px-8 h-16">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden text-navy-600 hover:text-navy-900 dark:text-navy-300 dark:hover:text-navy-100"
              >
                <Menu size={22} />
              </button>
              <div className="flex items-center gap-2 text-navy-500 dark:text-navy-400">
                <GraduationCap size={18} className="text-brand-500" />
                <span className="text-sm font-medium no-select hidden sm:inline">
                  Academic Companion
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="px-4 lg:px-8 py-6 max-w-7xl mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
