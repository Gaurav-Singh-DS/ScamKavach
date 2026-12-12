import React, { useState } from 'react';
import { PhoneCall, ShieldAlert, X, AlertTriangle, MessageSquareWarning, CheckCircle2 } from 'lucide-react';
import { triggerEmergencyAlert } from '../api/client';

const TRIAGE_QUESTIONS = [
  {
    key: 'claims_authority' as const,
    en: 'Does the caller claim to be Police, CBI, RBI, Customs, or TRAI?',
    hi: 'क्या कॉल करने वाला खुद को पुलिस, CBI, RBI, कस्टम या TRAI अधिकारी बता रहा है?',
  },
  {
    key: 'forces_secrecy_or_stay' as const,
    en: 'Are they forcing you to stay on the call/video or keep it secret from family?',
    hi: 'क्या वे आपको कॉल/वीडियो पर बने रहने या परिवार से बात छिपाने के लिए कह रहे हैं?',
  },
  {
    key: 'demands_money_otp_screen' as const,
    en: 'Are they demanding money, OTP, bank details, or screen sharing (AnyDesk/TeamViewer)?',
    hi: 'क्या वे पैसे, OTP, बैंक जानकारी या स्क्रीन शेयरिंग (AnyDesk/TeamViewer) मांग रहे हैं?',
  },
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  lang: 'en' | 'hi';
}

export default function EmergencyModal({ isOpen, onClose, userId, lang }: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({
    claims_authority: false,
    forces_secrecy_or_stay: false,
    demands_money_otp_screen: false,
  });
  const [triggered, setTriggered] = useState(false);
  const [safeDone, setSafeDone] = useState(false);
  const [alertResult, setAlertResult] = useState<{
    guardian_name: string;
    guardian_phone: string;
    whatsapp_preview: string;
    sms_preview: string;
  } | null>(null);
  const [alertLoading, setAlertLoading] = useState(false);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setStep(0);
    setAnswers({ claims_authority: false, forces_secrecy_or_stay: false, demands_money_otp_screen: false });
    setTriggered(false);
    setSafeDone(false);
    setAlertResult(null);
    onClose();
  };

  const handleAnswer = (isYes: boolean) => {
    const qKey = TRIAGE_QUESTIONS[step].key;
    const updated = { ...answers, [qKey]: isYes };
    setAnswers(updated);

    if (isYes) {
      if (navigator.vibrate) navigator.vibrate([250, 100, 250]);
      setTriggered(true);
      return;
    }

    if (step < TRIAGE_QUESTIONS.length - 1) {
      setStep(step + 1);
    } else {
      setSafeDone(true);
    }
  };

  const handleAlertGuardian = async () => {
    setAlertLoading(true);
    try {
      const res = await triggerEmergencyAlert({ user_id: userId, ...answers });
      setAlertResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setAlertLoading(false);
    }
  };

  if (triggered) {
    return (
      <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-red-950 text-white flex flex-col overflow-y-auto p-4">
        <div className="max-w-lg mx-auto w-full flex-1 flex flex-col justify-center space-y-4 py-4">
          <div className="flex justify-end">
            <button type="button" onClick={resetAndClose} className="p-2 rounded-full bg-red-900 hover:bg-red-800" aria-label="Close">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="bg-red-600 border-2 border-yellow-300 rounded-3xl p-6 text-center shadow-2xl space-y-3">
            <AlertTriangle className="w-14 h-14 text-yellow-300 mx-auto animate-pulse" />
            <h2 className="text-2xl font-black uppercase text-yellow-200">HANG UP IMMEDIATELY!</h2>
            <h3 className="text-xl font-extrabold text-white">तुरंत फ़ोन काट दें! यह एक स्कैम है!</h3>
            <div className="bg-black/40 rounded-2xl p-4 text-left space-y-2 text-sm border border-red-400/50">
              <p className="font-bold text-yellow-200">"Digital Arrest" does NOT exist under Indian law.</p>
              <p className="font-bold text-white">
                भारतीय कानून में "डिजिटल अरेस्ट" जैसी कोई चीज़ नहीं होती। पुलिस, CBI या RBI कभी वीडियो कॉल पर गिरफ्तारी या पैसे की मांग नहीं करते।
              </p>
              <p className="text-xs text-red-100">Privacy note: No call audio is ever recorded by ScamKavach.</p>
            </div>
          </div>

          <a
            href="tel:1930"
            className="w-full min-h-[56px] bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-black py-4 px-5 rounded-2xl flex items-center justify-center gap-3 text-lg shadow-xl"
          >
            <PhoneCall className="w-6 h-6" />
            <span>{lang === 'hi' ? '1930 पर तुरंत कॉल करें' : 'TAP TO CALL 1930 (Helpline)'}</span>
          </a>

          <button
            type="button"
            onClick={handleAlertGuardian}
            disabled={alertLoading}
            className="w-full min-h-[52px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 text-base shadow-lg"
          >
            <MessageSquareWarning className="w-5 h-5" />
            <span>
              {alertLoading ? 'Logging Alert...' : lang === 'hi' ? 'फ़ैमिली गार्जियन को अलर्ट भेजें (Mock Preview)' : 'Alert Family Guardian (Mock Preview)'}
            </span>
          </button>

          {alertResult && (
            <div className="bg-slate-900 border border-emerald-400 rounded-2xl p-4 space-y-3 text-xs">
              <p className="text-emerald-300 font-bold">
                Logged for {alertResult.guardian_name} ({alertResult.guardian_phone})
              </p>
              <div className="bg-emerald-950/70 border border-emerald-700 rounded-xl p-3">
                <p className="text-[11px] uppercase text-emerald-400 font-bold mb-1">Simulated WhatsApp Preview</p>
                <p className="whitespace-pre-line">{alertResult.whatsapp_preview}</p>
              </div>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3">
                <p className="text-[11px] uppercase text-sky-400 font-bold mb-1">Simulated SMS Preview</p>
                <p>{alertResult.sms_preview}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 dark:text-slate-100 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-red-600 font-extrabold">
            <ShieldAlert className="w-6 h-6" />
            <span>{lang === 'hi' ? 'तुरंत कॉल जांच' : 'Scam Call Circuit Breaker'}</span>
          </div>
          <button type="button" onClick={resetAndClose} aria-label="Close" className="p-2 text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {safeDone ? (
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold">
              {lang === 'hi' ? 'कोई तुरंत डिजिटल अरेस्ट दबाव नहीं दिखा, फिर भी OTP/PIN साझा न करें।' : 'No immediate Digital Arrest pressure detected, but never share OTPs or PINs.'}
            </p>
            <button type="button" onClick={resetAndClose} className="min-h-[48px] px-5 bg-emerald-600 text-white rounded-xl text-sm font-bold">
              {lang === 'hi' ? 'ठीक है' : 'Close'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-1.5">
              {TRIAGE_QUESTIONS.map((_, idx) => (
                <div key={idx} className={`h-1.5 flex-1 rounded-full ${idx <= step ? 'bg-red-600' : 'bg-slate-200 dark:bg-slate-700'}`} />
              ))}
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-slate-500 uppercase">Question {step + 1} / {TRIAGE_QUESTIONS.length}</p>
              <p className="text-base font-bold">{TRIAGE_QUESTIONS[step].en}</p>
              <p className="text-sm font-semibold text-[#14366b] dark:text-amber-300">{TRIAGE_QUESTIONS[step].hi}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => handleAnswer(true)} className="min-h-[52px] bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl text-base shadow">
                {lang === 'hi' ? 'हाँ (YES)' : 'YES / हाँ'}
              </button>
              <button type="button" onClick={() => handleAnswer(false)} className="min-h-[52px] bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 font-bold rounded-xl text-base">
                {lang === 'hi' ? 'नहीं (NO)' : 'NO / नहीं'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
