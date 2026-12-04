import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Cloud,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Loader2,
  KeyRound,
  Database,
  Phone,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isValidPhoneNumber } from '../../utils/phone';
import logoImg from '../../assets/rupeetrack-logo.png';

type AuthMode = 'login' | 'register' | 'forgot';

export const AuthView: React.FC = () => {
  const { isFirebaseConfigured, login, register, loginWithGoogle, resetPassword } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [seedSampleData, setSeedSampleData] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'forgot') {
      setIsSubmitting(true);
      try {
        await resetPassword(email);
        setSuccessMsg('Password reset link sent! Please check your email inbox.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not send reset email.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (!isValidPhoneNumber(phoneNumber, false)) {
        setError('Please enter a valid 10-to-15 digit phone number (e.g. +91 98765 43210).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password, seedSampleData, phoneNumber);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row text-slate-800 antialiased">
      {/* Left Brand / Features Panel */}
      <div className="lg:w-5/12 xl:w-1/2 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white px-6 py-5 sm:p-10 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 lg:mb-10">
            <img
              src={logoImg}
              alt="RupeeTrack Logo"
              className="w-10 h-10 lg:w-11 lg:h-11 rounded-xl object-cover shadow-lg shadow-blue-600/30 ring-1 ring-white/15"
            />
            <div>
              <h1 className="text-lg lg:text-xl font-bold tracking-tight text-white">RupeeTrack</h1>
              <p className="text-[11px] lg:text-xs text-blue-400 font-medium">
                Personal Expense &amp; Financial Management
              </p>
            </div>
          </div>

          <div className="hidden lg:block">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-white max-w-lg">
              Your personal finances, synced securely in the cloud.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-md leading-relaxed">
              Track daily expenses, income, lending recoveries, borrowings, and recurring EMIs with
              user-isolated Firebase database management.
            </p>

            <div className="mt-10 space-y-5 max-w-md">
              <div className="flex items-start gap-3.5">
                <div className="p-2 rounded-lg bg-blue-500/15 text-blue-400 shrink-0">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Real-Time Firebase Sync</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every transaction, account balance, and EMI schedule is backed up in Firestore in
                    real time.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Private User-Wise Accounts</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Each registered user has an isolated database space protected by Firebase Auth
                    and Firestore security rules.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400 shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">INR &amp; Indian Cash Flow</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Built for ₹ INR formatting, UPI/Bank wallets, lending &amp; borrowing tracking,
                    and exportable Excel/PDF reports.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="hidden lg:block relative z-10 text-xs text-slate-500 mt-10">
          Powered by Firebase Authentication &amp; Cloud Firestore
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 bg-slate-50 flex items-start lg:items-center justify-center p-4 sm:p-8 lg:p-10">
        <div className="w-full max-w-md">
          {!isFirebaseConfigured ? (
            <div className="bg-white rounded-2xl shadow-sm border border-amber-200 p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3 text-amber-700">
                <div className="p-2.5 rounded-xl bg-amber-100">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Firebase Setup Required
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add your Firebase Web App credentials to connect Auth &amp; Firestore.
                  </p>
                </div>
              </div>

              <div className="text-xs text-slate-600 space-y-2.5 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p className="font-semibold text-slate-800">Quick Setup Steps:</p>
                <ol className="list-decimal list-inside space-y-1.5">
                  <li>
                    Copy <code className="px-1.5 py-0.5 bg-slate-200 rounded">.env.example</code> to{' '}
                    <code className="px-1.5 py-0.5 bg-slate-200 rounded">.env</code> in the project
                    root.
                  </li>
                  <li>
                    Fill in your Firebase project values (<code className="px-1 bg-slate-200 rounded">VITE_FIREBASE_*</code>)
                    from Firebase Console → Project Settings.
                  </li>
                  <li>
                    Enable <strong>Email/Password</strong> (and optionally Google) in Firebase
                    Authentication.
                  </li>
                  <li>
                    Create a <strong>Cloud Firestore</strong> database and apply{' '}
                    <code className="px-1.5 py-0.5 bg-slate-200 rounded">firestore.rules</code>.
                  </li>
                  <li>Restart the Vite dev server to load the environment variables.</li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 p-6 sm:p-8">
              {/* Mode Switcher */}
              {mode !== 'forgot' ? (
                <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-6">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      mode === 'login'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      mode === 'register'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              ) : (
                <div className="mb-6">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    &larr; Back to Sign In
                  </button>
                </div>
              )}

              <div className="mb-6">
                <h2 className="text-xl font-bold text-slate-900">
                  {mode === 'login' && 'Welcome back'}
                  {mode === 'register' && 'Create your RupeeTrack account'}
                  {mode === 'forgot' && 'Reset your password'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {mode === 'login' &&
                    'Sign in to access your personal expenses, accounts, and cloud reports.'}
                  {mode === 'register' &&
                    'Register to store your financial records privately in Firebase.'}
                  {mode === 'forgot' &&
                    'Enter your registered email and we will send a password reset link.'}
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Kailash"
                          className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Mobile / Phone Number{' '}
                        <span className="text-slate-400 font-normal">(for profile &amp; SMS sync)</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700">Password</label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'register' ? 'Minimum 6 characters' : '••••••••'}
                        className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={seedSampleData}
                        onChange={(e) => setSeedSampleData(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-xs text-slate-600 leading-relaxed">
                        <strong className="text-slate-800 block">
                          Load sample demo transactions
                        </strong>
                        Pre-fill example expenses, loans, and EMIs so you can explore dashboards
                        immediately (you can reset anytime in Settings).
                      </span>
                    </label>
                  </>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm shadow-blue-600/20 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Please wait...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {mode === 'login' && 'Sign In'}
                        {mode === 'register' && 'Create Account'}
                        {mode === 'forgot' && 'Send Reset Link'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {mode !== 'forgot' && (
                <>
                  <div className="relative my-5">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase">
                      <span className="bg-white px-2.5 text-slate-400 font-semibold">Or</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
