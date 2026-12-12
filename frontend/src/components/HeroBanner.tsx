import React from 'react';
import { ShieldCheck, Lock, Sparkles } from 'lucide-react';
import KavachMascot, { MascotMood } from './KavachMascot';

interface Props {
  lang: 'en' | 'hi';
  mood: MascotMood;
}

export default function HeroBanner({ lang, mood }: Props) {
  return (
    <div className="bg-gradient-to-r from-[#14366b] via-[#1b468a] to-[#0f2954] text-white rounded-3xl p-4 sm:p-5 shadow-md border border-blue-400/20 flex items-center justify-between gap-4">
      <div className="space-y-1.5 min-w-0">
        <div className="inline-flex items-center gap-1.5 bg-amber-400/20 border border-amber-300/40 text-amber-200 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
          <Sparkles className="w-3 h-3" />
          <span>{lang === 'hi' ? 'कवच दोस्त • AI सुरक्षा साथी' : 'Kavach Buddy • AI Scam Shield'}</span>
        </div>
        <h2 className="text-base sm:text-lg font-extrabold leading-snug">
          {lang === 'hi'
            ? 'कोई भी संदिग्ध मैसेज, QR या लिंक जांचें — निजी डेटा सुरक्षित रहता है!'
            : 'Check any suspicious SMS, link, UPI or QR — your private details stay masked.'}
        </h2>
        <div className="flex flex-wrap gap-3 text-[11px] text-blue-100/90 pt-0.5">
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-emerald-300" />
            {lang === 'hi' ? 'OTP व फ़ोन नंबर छिपाए जाते हैं' : 'OTPs & Phones Masked'}
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
            {lang === 'hi' ? 'तुरंत हिंदी व अंग्रेज़ी कारण' : 'Plain Hindi & English Reasons'}
          </span>
        </div>
      </div>

      <div className="shrink-0 bg-white/10 rounded-2xl p-2 border border-white/15">
        <KavachMascot mood={mood} size={72} withCape />
      </div>
    </div>
  );
}
