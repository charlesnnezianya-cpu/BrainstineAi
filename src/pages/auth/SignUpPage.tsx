import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, Check } from 'lucide-react';
import AuthLayout from './AuthLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ToastProvider';
import Spinner from '@/components/Spinner';

export default function SignUpPage() {
  const { signUp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const passwordChecks = {
    length: password.length >= 8,
    match: password.length > 0 && password === confirmPassword,
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const { error } = await signUp(email.trim(), password, displayName.trim());
    if (error) {
      setError(error);
      setLoading(false);
    } else {
      setSuccess(true);
      toast.success('Account created! Check your email to verify.');
    }
  };

  if (success) {
    return (
      <AuthLayout title="Check your email" subtitle="We've sent you a verification link.">
        <div className="text-center py-6">
          <div className="w-16 h-16 rounded-full bg-success-100 flex items-center justify-center mx-auto mb-6 dark:bg-success-500/20">
            <Mail size={28} className="text-success-600 dark:text-success-400" />
          </div>
          <p className="text-navy-700 dark:text-navy-300 mb-6 leading-relaxed">
            We sent a verification email to <strong className="text-navy-900 dark:text-white">{email}</strong>.
            Click the link in the email to verify your account, then sign in.
          </p>
          <Link to="/signin" className="btn-primary w-full">
            Go to Sign In <ArrowRight size={18} />
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start summarizing your study materials with AI.">
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-xl bg-error-50 border border-error-200 px-4 py-3 text-sm text-error-700 dark:bg-error-500/10 dark:border-error-500/20 dark:text-error-400 animate-fade-in">
            {error}
          </div>
        )}

        <div>
          <label className="label" htmlFor="displayName">Display Name</label>
          <div className="relative">
            <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
            <input
              id="displayName"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="input pl-11"
              placeholder="Your name"
              autoComplete="name"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="email">Email</label>
          <div className="relative">
            <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input pl-11"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input pl-11 pr-11"
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600 dark:hover:text-navy-200 transition-colors"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {password.length > 0 && (
            <div className="mt-2 flex items-center gap-3 text-xs">
              <span className={`flex items-center gap-1 ${passwordChecks.length ? 'text-success-600 dark:text-success-400' : 'text-navy-400'}`}>
                <Check size={12} /> 8+ characters
              </span>
            </div>
          )}
        </div>

        <div>
          <label className="label" htmlFor="confirmPassword">Confirm Password</label>
          <div className="relative">
            <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input pl-11 pr-11"
              placeholder="Re-enter your password"
              autoComplete="new-password"
            />
          </div>
          {confirmPassword.length > 0 && password !== confirmPassword && (
            <p className="mt-2 text-xs text-error-600 dark:text-error-400">Passwords do not match</p>
          )}
        </div>

        <button type="submit" disabled={loading} className="btn-primary w-full text-base py-3">
          {loading ? <Spinner size="sm" /> : <>Create Account <ArrowRight size={18} /></>}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-navy-600 dark:text-navy-400">
        Already have an account?{' '}
        <Link to="/signin" className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 transition-colors">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
