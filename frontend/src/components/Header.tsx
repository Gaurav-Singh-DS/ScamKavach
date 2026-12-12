import React, { useState } from 'react';
import { Award, Languages, LogOut, Moon, Sun, Type } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import KavachMascot, { MascotMood } from './KavachMascot';
import { UserProfile } from '../types';

interface Props {
  lang: 'en' | 'hi';
  onToggleLang: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  fontScale: 'normal' | 'large' | 'xl';
  onCycleFontScale: () => void;
  userProfile: UserProfile | null;
  activeUserId: string;
  onSwitchUser: (id: string) => void;
  mascotMood: MascotMood;
  onOpenDemoPanel: () => void;
  onLogout: () => void;
}

export default function Header({
  lang,
  onToggleLang,
  darkMode,
  onToggleDark,
  fontScale,
  onCycleFontScale,
  userProfile,
  activeUserId,
  onSwitchUser,
  mascotMood,
  onOpenDemoPanel,
  onLogout,
}: Props) {
  const { t } = useTranslation();
  const [tapCount, setTapCount] = useState(0);

  const handleMascotTap = () => {
    const next = tapCount + 1;
    if (next >= 3) {
      setTapCount(0);
      onOpenDemoPanel();
    } else {
      setTapCount(next);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#14366b] dark:bg-slate-900 text-white shadow-md border-b border-white/10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleMascotTap}
            title="ScamKavach (tap 3x for Demo Mode)"
            className="shrink-0 focus:outline-none focus:ring-2 focus:ring-amber-400 rounded-lg"
          >
            <KavachMascot mood={mascotMood} size={40} />
          </button>
          <div className="min-w-0">
            <h1 className="font-extrabold text-base leading-tight tracking-tight truncate">
              {t('appName')}
            </h1>
            <p className="text-[11px] text-blue-100/80 truncate">{t('tagline')}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            aria-label="Active User"
            value={activeUserId}
            onChange={(e) => onSwitchUser(e.target.value)}
            className="text-xs bg-white/10 text-white border border-white/20 rounded-lg px-1.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="demo_user_a" className="text-slate-900">User A</option>
            <option value="demo_user_b" className="text-slate-900">User B</option>
          </select>

          <div
            aria-label="Kavach Points"
            className="flex items-center gap-1 bg-amber-500/20 border border-amber-400/50 text-amber-300 px-2 py-1 rounded-lg text-xs font-bold"
          >
            <Award className="w-3.5 h-3.5" />
            <span>{userProfile?.kavach_points ?? 0}</span>
            {(userProfile?.pending_points ?? 0) > 0 && (
              <span className="text-[10px] text-amber-200">(+{userProfile?.pending_points})</span>
            )}
          </div>

          <button
            type="button"
            onClick={onCycleFontScale}
            aria-label={`Text size: ${fontScale}`}
            title={`Text size: ${fontScale}`}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <Type className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            aria-label="Toggle Hindi or English"
            className="flex items-center gap-1 bg-amber-500 hover:bg-amber-400 text-slate-950 px-2.5 py-1.5 rounded-lg text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-white"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'हिं' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
            className="p-2 rounded-lg bg-white/10 hover:bg-red-600/80 text-white focus:outline-none focus:ring-2 focus:ring-amber-400 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
