import React, { useEffect, useState } from 'react';
import { Users, ShieldCheck, PhoneCall, ExternalLink, Clock, Save, CheckSquare } from 'lucide-react';
import { updateGuardian } from '../api/client';
import { UserProfile } from '../types';

interface Props {
  userId: string;
  userProfile: UserProfile | null;
  lang: 'en' | 'hi';
  onUpdated: () => void;
}

export default function FamilyTab({ userId, userProfile, lang, onUpdated }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(true);
  const [savedMsg, setSavedMsg] = useState('');
  const [evidenceChecks, setEvidenceChecks] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (userProfile) {
      setName(userProfile.guardian_name);
      setPhone(userProfile.guardian_phone);
    }
  }, [userProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    await updateGuardian({ user_id: userId, guardian_name: name, guardian_phone: phone });
    setSavedMsg(lang === 'hi' ? 'गार्जियन संपर्क सेव हो गया!' : 'Guardian contact saved!');
    onUpdated();
  };

  const evidenceItems = [
    { en: 'Screenshot of scam SMS / WhatsApp chat', hi: 'स्कैम SMS / WhatsApp चैट का स्क्रीनशॉट' },
    { en: 'Transaction ID / UTR number & bank reference', hi: 'ट्रांज़ैक्शन ID / UTR नंबर' },
    { en: 'Scammer phone number / UPI ID / URL', hi: 'ठग का फ़ोन नंबर / UPI आईडी / लिंक' },
  ];

  return (
    <div className="space-y-4">
      {/* Family Kavach Circle */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-[#14366b] dark:text-white">
            <Users className="w-5 h-5" />
            <h2>{lang === 'hi' ? 'फ़ैमिली कवच सर्कल' : 'Family Kavach Circle'}</h2>
          </div>
          <span className="text-xs font-bold bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full">
            🔥 7-Day Shared Streak
          </span>
        </div>

        <label className="flex items-center gap-2.5 text-xs bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="w-4 h-4 accent-[#14366b]"
          />
          <span>
            {lang === 'hi'
              ? 'मैं आपातकालीन कॉल के समय अपने गार्जियन को अलर्ट भेजने की सहमति देता हूँ।'
              : 'I consent to sending simulated emergency alerts to my trusted contact during scam calls.'}
          </span>
        </label>

        <form onSubmit={handleSave} className="space-y-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Guardian Name"
            className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm"
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Guardian Phone"
            className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full min-h-[52px] bg-[#14366b] hover:bg-[#0c2348] text-white font-bold rounded-2xl text-sm flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{lang === 'hi' ? 'गार्जियन सेव करें' : 'Save Trusted Contact'}</span>
          </button>
          {savedMsg && <p className="text-xs text-emerald-600 font-bold text-center">{savedMsg}</p>}
        </form>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1.5">
          <p className="text-xs font-bold text-slate-500 uppercase">
            {lang === 'hi' ? 'अलर्ट इतिहास (Mocked)' : 'Recent Alert History (Mocked)'}
          </p>
          <div className="text-xs bg-slate-50 dark:bg-slate-800 rounded-xl p-2.5 flex items-center justify-between">
            <span>Demo SOS Preview sent to {userProfile?.guardian_name || 'Guardian'}</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
        </div>
      </div>

      {/* Golden-Hour Recovery Kit */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border-2 border-red-300 dark:border-red-900 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-extrabold">
          <Clock className="w-5 h-5" />
          <h3>{lang === 'hi' ? 'गोल्डन-आवर रिकवरी किट (पैसे कटने पर)' : 'Golden-Hour Recovery Kit'}</h3>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {lang === 'hi'
            ? 'फ्रॉड के पहले 1 घंटे में 1930 पर कॉल करने से पैसे फ्रीज़ होने की संभावना सबसे अधिक होती है।'
            : 'Acting within the first 60 minutes gives the highest chance of freezing stolen funds.'}
        </p>

        <a
          href="tel:1930"
          className="w-full min-h-[52px] bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl flex items-center justify-center gap-2 text-sm shadow"
        >
          <PhoneCall className="w-5 h-5" />
          <span>{lang === 'hi' ? 'स्टेप 1: अभी 1930 पर कॉल करें' : 'Step 1: Call 1930 Immediately'}</span>
        </a>

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
            <CheckSquare className="w-4 h-4 text-[#14366b] dark:text-amber-400" />
            <span>{lang === 'hi' ? 'स्टेप 2: शिकायत से पहले सबूत तैयार रखें:' : 'Step 2: Evidence Summary Before Filing:'}</span>
          </p>
          {evidenceItems.map((item, idx) => (
            <label key={idx} className="flex items-center gap-2 text-xs bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={!!evidenceChecks[idx]}
                onChange={(e) => setEvidenceChecks((c) => ({ ...c, [idx]: e.target.checked }))}
                className="w-4 h-4 accent-[#14366b]"
              />
              <span>{lang === 'hi' ? item.hi : item.en}</span>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noreferrer"
            className="min-h-[48px] bg-[#14366b] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>cybercrime.gov.in</span>
          </a>
          <a
            href="https://sancharsaathi.gov.in"
            target="_blank"
            rel="noreferrer"
            className="min-h-[48px] bg-slate-800 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>sancharsaathi.gov.in</span>
          </a>
        </div>
      </div>
    </div>
  );
}
