import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ToastProvider } from '@/components/ToastProvider';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppLayout from '@/components/AppLayout';
import WelcomePage from '@/pages/WelcomePage';
import SignInPage from '@/pages/auth/SignInPage';
import SignUpPage from '@/pages/auth/SignUpPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import DashboardPage from '@/pages/DashboardPage';
import SummarizerPage from '@/pages/SummarizerPage';
import SummaryViewerPage from '@/pages/SummaryViewerPage';
import SavedSummariesPage from '@/pages/SavedSummariesPage';
import SettingsPage from '@/pages/SettingsPage';
import QuizSetupPage from '@/pages/QuizSetupPage';
import ExamPage from '@/pages/ExamPage';
import ExamResultsPage from '@/pages/ExamResultsPage';
import ExamHistoryPage from '@/pages/ExamHistoryPage';
import { FullPageSpinner } from '@/components/Spinner';

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { loading } = useAuth();

  if (loading) return <FullPageSpinner />;

  return (
    <Routes>
      <Route path="/" element={<WelcomePage />} />
      <Route path="/signin" element={<PublicRoute><SignInPage /></PublicRoute>} />
      <Route path="/signup" element={<PublicRoute><SignUpPage /></PublicRoute>} />
      <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/dashboard" element={<ProtectedRoute><AppLayout><DashboardPage /></AppLayout></ProtectedRoute>} />
      <Route path="/summarizer" element={<ProtectedRoute><AppLayout><SummarizerPage /></AppLayout></ProtectedRoute>} />
      <Route path="/summary/:id" element={<ProtectedRoute><AppLayout><SummaryViewerPage /></AppLayout></ProtectedRoute>} />
      <Route path="/saved" element={<ProtectedRoute><AppLayout><SavedSummariesPage /></AppLayout></ProtectedRoute>} />
      <Route path="/quiz" element={<ProtectedRoute><AppLayout><QuizSetupPage /></AppLayout></ProtectedRoute>} />
      <Route path="/exam/:id" element={<ProtectedRoute><AppLayout><ExamPage /></AppLayout></ProtectedRoute>} />
      <Route path="/exam/:id/results" element={<ProtectedRoute><AppLayout><ExamResultsPage /></AppLayout></ProtectedRoute>} />
      <Route path="/exam/history" element={<ProtectedRoute><AppLayout><ExamHistoryPage /></AppLayout></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><AppLayout><SettingsPage /></AppLayout></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
