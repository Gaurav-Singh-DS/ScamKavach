import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { PhoneOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getUserProfile } from './api/client';
import { UserProfile } from './types';
import Header from './components/Header';
import BottomNav, { TabId } from './components/BottomNav';
import ScamChecker from './components/ScamChecker';
import LearnTab from './components/LearnTab';
import RewardsTab from './components/RewardsTab';
import FamilyTab from './components/FamilyTab';
import EmergencyModal from './components/EmergencyModal';
import DemoPanel from './components/DemoPanel';
import LoginScreen from './components/LoginScreen';
import { MascotMood } from './components/KavachMascot';

export default function App() {
  const { i18n, t } = useTranslation();
  const reduceMotion = useReducedMotion();

  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [darkMode, setDarkMode] = useState(false);
  const [fontScale, setFontScale] = useState<'normal' | 'large' | 'xl'>('normal');
  const [activeTab, setActiveTab] = useState<TabId>('check');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('scamkavach_logged_in') === 'true';
  });
  const [activeUserId, setActiveUserId] = useState(() => localStorage.getItem('scamkavach_user_id') || 'demo_user_a');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [demoPanelOpen, setDemoPanelOpen] = useState(false);
  const [mascotMood, setMascotMood] = useState<MascotMood>('calm');
  const [graphRefreshKey, setGraphRefreshKey] = useState(0);
  const [demoPrefill, setDemoPrefill] = useState<{ text: string; url: string; upiId: string; autoRun?: boolean } | null>(null);

  const fetchProfile = useCallback(async () => {
    try {
      const data = await getUserProfile(activeUserId);
      setUserProfile(data);
    } catch (err) {
      console.error('Failed to load profile:', err);
    }
  }, [activeUserId]);

  useEffect(() => {
    localStorage.setItem('scamkavach_user_id', activeUserId);
    fetchProfile();
  }, [activeUserId, fetchProfile]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const handleToggleLang = () => {
    const next = lang === 'en' ? 'hi' : 'en';
    setLang(next);
    i18n.changeLanguage(next);
  };

  const handleCycleFontScale = () => {
    setFontScale((prev) => (prev === 'normal' ? 'large' : prev === 'large' ? 'xl' : 'normal'));
  };

  const handleAuthenticated = (user: { user_id: string; display_name: string; mobile: string }) => {
    setActiveUserId(user.user_id);
    localStorage.setItem('scamkavach_user_id', user.user_id);
    localStorage.setItem('scamkavach_logged_in', 'true');
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('scamkavach_logged_in');
    setIsAuthenticated(false);
  };

  const fontClass = fontScale === 'xl' ? 'text-lg' : fontScale === 'large' ? 'text-[17px]' : 'text-base';

  if (!isAuthenticated) {
    return (
      <LoginScreen
        lang={lang}
        onToggleLang={handleToggleLang}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className={`min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-36 flex flex-col ${fontClass}`}>
      <Header
        lang={lang}
        onToggleLang={handleToggleLang}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        fontScale={fontScale}
        onCycleFontScale={handleCycleFontScale}
        userProfile={userProfile}
        activeUserId={activeUserId}
        onSwitchUser={setActiveUserId}
        mascotMood={mascotMood}
        onOpenDemoPanel={() => setDemoPanelOpen(true)}
        onLogout={handleLogout}
      />

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5 flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            {activeTab === 'check' && (
              <ScamChecker
                userId={activeUserId}
                lang={lang}
                onPointsUpdated={fetchProfile}
                onReported={() => setGraphRefreshKey((k) => k + 1)}
                onMoodChange={setMascotMood}
                externalPrefill={demoPrefill}
              />
            )}
            {activeTab === 'learn' && (
              <LearnTab userId={activeUserId} lang={lang} onPointsUpdated={fetchProfile} />
            )}
            {activeTab === 'rewards' && (
              <RewardsTab
                lang={lang}
                userProfile={userProfile}
                refreshKey={graphRefreshKey}
                onPointsUpdated={fetchProfile}
                onMoodChange={setMascotMood}
              />
            )}
            {activeTab === 'family' && (
              <FamilyTab
                userId={activeUserId}
                userProfile={userProfile}
                lang={lang}
                onUpdated={fetchProfile}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Floating "On a call now" panic button */}
      <div className="fixed bottom-16 right-4 left-4 z-30 pointer-events-none max-w-5xl mx-auto flex justify-end">
        <button
          type="button"
          onClick={() => setEmergencyOpen(true)}
          className="pointer-events-auto min-h-[52px] bg-red-600 hover:bg-red-700 active:scale-95 text-white font-extrabold px-4 py-3 rounded-full shadow-2xl border-2 border-white dark:border-slate-900 flex items-center gap-2 text-xs sm:text-sm transition"
        >
          <PhoneOff className="w-5 h-5 animate-pulse" />
          <span>{t('onCallNow')}</span>
        </button>
      </div>

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      <EmergencyModal
        isOpen={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        userId={activeUserId}
        lang={lang}
      />

      <DemoPanel
        isOpen={demoPanelOpen}
        onClose={() => setDemoPanelOpen(false)}
        onTriggerCheckDemo={(payload) => setDemoPrefill(payload)}
        onNavigateTab={setActiveTab}
        onRefreshAll={() => {
          fetchProfile();
          setGraphRefreshKey((k) => k + 1);
        }}
        onMoodChange={setMascotMood}
      />
    </div>
  );
}
