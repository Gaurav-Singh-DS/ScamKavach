import React from 'react';
import { ShieldCheck, BookOpen, Award, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type TabId = 'check' | 'learn' | 'rewards' | 'family';

interface Props {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
}

export default function BottomNav({ activeTab, setActiveTab }: Props) {
  const { t } = useTranslation();
  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'check', label: t('navCheck'), icon: ShieldCheck },
    { id: 'learn', label: t('navLearn'), icon: BookOpen },
    { id: 'rewards', label: t('navRewards'), icon: Award },
    { id: 'family', label: t('navFamily'), icon: Users },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-lg"
    >
      <div className="max-w-5xl mx-auto flex">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex-1 min-h-[56px] py-2 flex flex-col items-center justify-center gap-1 text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#14366b] ${
                active
                  ? 'text-[#14366b] dark:text-amber-400 bg-blue-50/70 dark:bg-slate-800 border-t-2 border-[#14366b] dark:border-amber-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
