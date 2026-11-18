import { useState, type FormEvent } from 'react';
import { User, Mail, Save, Sun, Moon, Monitor, Shield } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/components/ToastProvider';
import { getInitials } from '@/lib/utils';
import Spinner from '@/components/Spinner';
import type { Theme } from '@/types';

const themeOptions: { value: Theme; label: string; icon: typeof Sun; description: string }[] = [
  { value: 'light', label: 'Light', icon: Sun, description: 'Bright and clean' },
  { value: 'dark', label: 'Dark', icon: Moon, description: 'Easy on the eyes' },
  { value: 'system', label: 'System', icon: Monitor, description: 'Follow your device' },
];

export default function SettingsPage() {
  const { profile, updateProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();

  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      toast.error('Display name cannot be empty.');
      return;
    }
    setSaving(true);
    const { error } = await updateProfile({ display_name: displayName.trim() });
    if (error) {
      toast.error(error);
    } else {
      toast.success('Profile updated successfully.');
    }
    setSaving(false);
  };

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    if (profile) {
      updateProfile({ theme_preference: newTheme });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl lg:text-3xl font-display font-bold text-navy-900 dark:text-white mb-2">
          Settings
        </h1>
        <p className="text-navy-600 dark:text-navy-400">
          Manage your profile and appearance preferences.
        </p>
      </div>

      {/* Profile section */}
      <div className="card p-6">
        <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white mb-4 flex items-center gap-2 no-select">
          <User size={20} className="text-brand-500" /> Profile
        </h2>

        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-brand-500 to-navy-700 flex items-center justify-center text-white text-xl font-bold no-select">
            {profile ? getInitials(profile.display_name) : '?'}
          </div>
          <div>
            <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{profile?.display_name}</p>
            <p className="text-sm text-navy-500 dark:text-navy-400">{profile?.email}</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="label" htmlFor="displayName">Display Name</label>
            <div className="relative">
              <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="input pl-11"
                placeholder="Your display name"
              />
            </div>
          </div>

          <div>
            <label className="label">Email</label>
            <div className="relative">
              <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
              <input
                type="email"
                value={profile?.email || ''}
                disabled
                className="input pl-11 opacity-60 cursor-not-allowed"
              />
            </div>
            <p className="mt-1.5 text-xs text-navy-400 dark:text-navy-500">Email cannot be changed.</p>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? <Spinner size="sm" /> : <><Save size={16} /> Save Changes</>}
          </button>
        </form>
      </div>

      {/* Appearance section */}
      <div className="card p-6">
        <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white mb-4 flex items-center gap-2 no-select">
          <Sun size={20} className="text-brand-500" /> Appearance
        </h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mb-4 no-select">
          Choose how Brainstine looks. System follows your device's theme setting.
        </p>
        <div className="grid sm:grid-cols-3 gap-3">
          {themeOptions.map(({ value, label, icon: Icon, description }) => (
            <button
              key={value}
              onClick={() => handleThemeChange(value)}
              className={`rounded-xl p-4 border-2 text-left transition-all duration-200 ${
                theme === value
                  ? 'border-brand-400 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                  : 'border-navy-200 hover:border-navy-300 dark:border-navy-700 dark:hover:border-navy-600'
              }`}
            >
              <Icon size={20} className={`mb-2 ${theme === value ? 'text-brand-600 dark:text-brand-400' : 'text-navy-400'}`} />
              <p className={`text-sm font-medium ${theme === value ? 'text-brand-700 dark:text-brand-300' : 'text-navy-700 dark:text-navy-200'}`}>{label}</p>
              <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5">{description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Privacy section */}
      <div className="card p-6">
        <h2 className="text-lg font-display font-bold text-navy-900 dark:text-white mb-4 flex items-center gap-2 no-select">
          <Shield size={20} className="text-success-500" /> Privacy & Security
        </h2>
        <div className="space-y-3">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-navy-50 dark:bg-navy-800/50">
            <Shield size={18} className="text-success-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-navy-800 dark:text-navy-100">Your data is private</p>
              <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5">
                Your uploaded materials and summaries are protected by Row Level Security.
                Only you can access your own records.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 rounded-xl bg-navy-50 dark:bg-navy-800/50">
            <Mail size={18} className="text-brand-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-navy-800 dark:text-navy-100">Authentication</p>
              <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5">
                Your account is secured with email and password authentication via Supabase Auth.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
