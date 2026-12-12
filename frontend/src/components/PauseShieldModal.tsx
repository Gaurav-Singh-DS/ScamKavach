import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ShieldAlert, X, CheckCircle2 } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  lang: 'en' | 'hi';
  targetValue: string;
}

export default function PauseShieldModal({ isOpen, onClose, lang, targetValue }: Props) {
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [answers, setAnswers] = useState<Record<number, boolean | null>>({ 0: null, 1: null, 2: null });
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    setSecondsLeft(20);
    setAnswers({ 0: null, 1: null, 2: null });
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const questions = [
    {
      en: 'Did someone rush you to pay immediately?',
      hi: 'क्या किसी ने आपको तुरंत पैसे भेजने की जल्दी मचाई?',
    },
    {
      en: 'Did they ask you to enter a UPI PIN or share an OTP to "receive" money?',
      hi: 'क्या उन्होंने पैसे "पाने" के लिए UPI PIN या OTP डालने को कहा?',
    },
    {
      en: 'Did you start this payment yourself without any caller instructing you?',
      hi: 'क्या आपने यह भुगतान बिना किसी कॉल के दबाव के खुद शुरू किया?',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pause before pay cooling off shield"
      className="fixed inset-0 z-50 bg-[#14366b]/95 text-white flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#14366b] dark:text-amber-400 font-extrabold">
            <ShieldAlert className="w-6 h-6" />
            <span>{lang === 'hi' ? 'भुगतान से पहले 20 सेकंड रुकें' : 'Pause-Before-Pay Shield'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {targetValue && (
          <p className="text-xs bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-xl px-3 py-2 font-mono break-all">
            {targetValue}
          </p>
        )}

        {/* Breathing Cooling-Off Circle */}
        <div className="flex flex-col items-center justify-center py-2 space-y-2">
          <motion.div
            animate={
              reduceMotion || secondsLeft === 0
                ? undefined
                : { scale: [1, 1.18, 1], opacity: [0.85, 1, 0.85] }
            }
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="w-24 h-24 rounded-full bg-blue-100 dark:bg-blue-950 border-4 border-[#14366b] dark:border-blue-400 flex items-center justify-center"
          >
            <span className="text-2xl font-black text-[#14366b] dark:text-white">
              {secondsLeft > 0 ? `${secondsLeft}s` : '✓'}
            </span>
          </motion.div>
          <p className="text-xs text-slate-600 dark:text-slate-400 text-center">
            {secondsLeft > 0
              ? lang === 'hi'
                ? 'गहरी सांस लें। जल्दबाज़ी में कोई UPI भुगतान न करें।'
                : 'Take a breath. Never rush a UPI payment or link click.'
              : lang === 'hi'
              ? '20 सेकंड पूरे हुए। नीचे के सवालों से खुद पुष्टि करें।'
              : 'Cooling-off complete. Verify the 3 checks below.'}
          </p>
        </div>

        <div className="space-y-2.5">
          {questions.map((q, idx) => (
            <div key={idx} className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-3 space-y-2">
              <p className="text-sm font-semibold">{lang === 'hi' ? q.hi : q.en}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAnswers((a) => ({ ...a, [idx]: true }))}
                  className={`flex-1 min-h-[44px] rounded-xl text-xs font-bold border ${
                    answers[idx] === true
                      ? 'bg-[#14366b] text-white border-[#14366b]'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {lang === 'hi' ? 'हाँ' : 'Yes'}
                </button>
                <button
                  type="button"
                  onClick={() => setAnswers((a) => ({ ...a, [idx]: false }))}
                  className={`flex-1 min-h-[44px] rounded-xl text-xs font-bold border ${
                    answers[idx] === false
                      ? 'bg-[#14366b] text-white border-[#14366b]'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {lang === 'hi' ? 'नहीं' : 'No'}
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={secondsLeft > 0}
          className="w-full min-h-[52px] rounded-2xl bg-red-600 hover:bg-red-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {secondsLeft > 0
              ? lang === 'hi'
                ? `${secondsLeft} सेकंड प्रतीक्षा करें...`
                : `Wait ${secondsLeft}s before proceeding...`
              : lang === 'hi'
              ? 'मैं सुरक्षित रहूँगा — बंद करें'
              : 'I Understand the Risk — Close Shield'}
          </span>
        </button>
      </div>
    </div>
  );
}
