import React, { useState } from 'react';
import { Eye, EyeOff, Languages, Lock, Phone, Sparkles, User as UserIcon, LogIn, UserPlus } from 'lucide-react';
import KavachMascot from './KavachMascot';
import { loginUser, registerUser } from '../api/client';

interface Props {
  lang: 'en' | 'hi';
  onToggleLang: () => void;
  onAuthenticated: (user: { user_id: string; display_name: string; mobile: string }) => void;
}

export default function LoginScreen({ lang, onToggleLang, onAuthenticated }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAutofillDemo = (demoMobile: string, demoPass: string) => {
    setMode('login');
    setMobile(demoMobile);
    setPassword(demoPass);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'login') {
        const res = await loginUser({ mobile, password });
        onAuthenticated(res);
      } else {
        const res = await registerUser({
          mobile,
          password,
          display_name: displayName || 'Kavach User',
        });
        onAuthenticated(res);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#14366b] via-[#18407e] to-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-4">
        {/* Top language switch */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onToggleLang}
            className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 rounded-xl text-xs font-bold backdrop-blur"
          >
            <Languages className="w-4 h-4" />
            <span>{lang === 'en' ? 'हिंदी में देखें' : 'Switch to English'}</span>
          </button>
        </div>

        {/* Main Auth Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-2xl border border-white/10 space-y-5">
          {/* Mascot & Brand */}
          <div className="flex flex-col items-center text-center space-y-2">
            <KavachMascot mood="calm" size={76} withCape />
            <div>
              <h1 className="text-2xl font-black text-[#14366b] dark:text-white">
                {lang === 'hi' ? 'स्कैम कवच' : 'ScamKavach'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'hi'
                  ? 'भारत का AI स्कैम सुरक्षा कवच — लॉगिन करें या नया खाता बनाएं'
                  : 'AI Scam Defense for India — Sign in or create your account'}
              </p>
            </div>
          </div>

          {/* Login / Create Account Tabs */}
          <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[44px] rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                mode === 'login'
                  ? 'bg-[#14366b] text-white shadow'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>{lang === 'hi' ? 'लॉगिन' : 'Login'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`min-h-[44px] rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                mode === 'register'
                  ? 'bg-[#14366b] text-white shadow'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>{lang === 'hi' ? 'नया खाता' : 'Create Account'}</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'hi' ? 'आपका नाम' : 'Full Name'}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={lang === 'hi' ? 'जैसे: आरव शर्मा' : 'e.g. Aarav Sharma'}
                    className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl pl-10 pr-3 py-3 text-sm focus:ring-2 focus:ring-[#14366b] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'hi' ? '10-अंकीय मोबाइल नंबर' : '10-Digit Mobile Number'}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="9876543210"
                  className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl pl-10 pr-3 py-3 text-sm focus:ring-2 focus:ring-[#14366b] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'hi' ? 'पासवर्ड' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl pl-10 pr-10 py-3 text-sm focus:ring-2 focus:ring-[#14366b] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-700"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5 font-semibold">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[52px] bg-[#14366b] hover:bg-[#0c2348] disabled:opacity-60 text-white font-extrabold rounded-2xl text-sm shadow-lg transition"
            >
              {loading
                ? lang === 'hi'
                  ? 'प्रतीक्षा करें...'
                  : 'Please wait...'
                : mode === 'login'
                ? lang === 'hi'
                  ? 'लॉगिन करें'
                  : 'Sign In to ScamKavach'
                : lang === 'hi'
                ? 'खाता बनाएं'
                : 'Create Account & Continue'}
            </button>
          </form>

          {/* Demo Autofill Section */}
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-300">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>
                {lang === 'hi'
                  ? 'डेमो ऑटोफ़िल (1 क्लिक में नंबर व पासवर्ड भरें)'
                  : 'Demo Autofill (1-Click Mobile & Password)'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleAutofillDemo('9876543210', 'Kavach@123')}
                className="min-h-[44px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold rounded-xl text-xs px-2.5 py-2 shadow-sm transition"
              >
                {lang === 'hi' ? 'डेमो यूज़र A भरें' : 'Autofill User A'}
              </button>
              <button
                type="button"
                onClick={() => handleAutofillDemo('9123456780', 'Kavach@123')}
                className="min-h-[44px] bg-white dark:bg-slate-800 hover:bg-slate-100 text-[#14366b] dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-extrabold rounded-xl text-xs px-2.5 py-2 shadow-sm transition"
              >
                {lang === 'hi' ? 'डेमो यूज़र B भरें' : 'Autofill User B'}
              </button>
            </div>
            <p className="text-[11px] text-amber-800 dark:text-amber-200/80">
              Demo Credentials: <code>9876543210</code> / <code>Kavach@123</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
