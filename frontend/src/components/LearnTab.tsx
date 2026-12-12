import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CloudLightning, HelpCircle, PlayCircle, MessageSquare, CheckCircle2, XCircle, Award, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getDailyQuiz, getScamWeather, sendDrillTurn, submitDailyQuiz } from '../api/client';
import { QuizQuestion, ScamWeather } from '../types';

const AUTOPSY_STEPS = [
  {
    step: 1,
    en: 'Hook: Urgent SMS arrives — "Electricity will be cut tonight at 9:30 PM"',
    hi: 'जाल: तुरंत SMS आता है — "आज रात 9:30 बजे बिजली कट जाएगी"',
    stoppable: false,
  },
  {
    step: 2,
    en: 'Trap: Asks you to call a personal 10-digit mobile number instead of official helpline',
    hi: 'फंदा: आधिकारिक नंबर के बजाय किसी पर्सनल 10-अंकीय नंबर पर कॉल करने को कहा जाता है',
    stoppable: true,
    tipEn: 'STOP HERE: Official DISCOMs never use personal mobile numbers.',
    tipHi: 'यहीं रुकें: बिजली विभाग कभी पर्सनल मोबाइल नंबर से संदेश नहीं भेजता।',
  },
  {
    step: 3,
    en: 'Escalation: Sends an .apk file or asks ₹12 via personal UPI to steal OTPs/PIN',
    hi: 'खतरा: .apk फ़ाइल भेजता है या OTP/PIN चुराने के लिए ₹12 UPI करने को कहता है',
    stoppable: true,
    tipEn: 'LAST CHANCE: Never install .apk files from WhatsApp/SMS.',
    tipHi: 'आखिरी मौका: WhatsApp/SMS से आई .apk फ़ाइल कभी इंस्टॉल न करें।',
  },
];

interface Props {
  userId: string;
  lang: 'en' | 'hi';
  onPointsUpdated: () => void;
}

export default function LearnTab({ userId, lang, onPointsUpdated }: Props) {
  const { t } = useTranslation();
  const [section, setSection] = useState<'quiz' | 'autopsy' | 'drill'>('quiz');
  const [weather, setWeather] = useState<ScamWeather | null>(null);

  // Quiz state
  const [quizData, setQuizData] = useState<{
    already_completed: boolean;
    previous_score: number | null;
    questions: QuizQuestion[];
  } | null>(null);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{
    message_en: string;
    message_hi: string;
    details: { question_id: string; correct: boolean; correct_index: number; explanation_en: string; explanation_hi: string }[];
  } | null>(null);
  const [quizError, setQuizError] = useState('');

  // Autopsy state
  const [autopsyStep, setAutopsyStep] = useState(1);

  // Safe Scam Drill state
  const [drillMessages, setDrillMessages] = useState<{ sender: 'bot' | 'user'; text: string }[]>([
    {
      sender: 'bot',
      text:
        lang === 'hi'
          ? '[अभ्यास स्कैमर - सुरक्षित सिमुलेशन]: नमस्ते, आपका बिजली मीटर KYC पेंडिंग है। कृपया 10 मिनट में ₹12 भेजें।'
          : '[Practice Scammer - Safe Simulation]: Hello, your electricity meter KYC is pending. Please send ₹12 in 10 minutes.',
    },
  ]);
  const [drillInput, setDrillInput] = useState('');
  const [drillTurn, setDrillTurn] = useState(0);
  const [drillScore, setDrillScore] = useState<number | null>(null);
  const [drillLoading, setDrillLoading] = useState(false);

  useEffect(() => {
    getScamWeather().then(setWeather).catch(() => {});
    getDailyQuiz(userId)
      .then((d) => {
        setQuizData(d);
        setQuizResult(null);
        setSelected({});
      })
      .catch((e) => setQuizError((e as Error).message));
  }, [userId]);

  const handleQuizSubmit = async () => {
    if (!quizData) return;
    setQuizError('');
    try {
      const res = await submitDailyQuiz({
        user_id: userId,
        answers: quizData.questions.map((q) => ({
          question_id: q.id,
          selected_index: selected[q.id] ?? -1,
        })),
      });
      setQuizResult(res);
      onPointsUpdated();
    } catch (err) {
      setQuizError((err as Error).message);
    }
  };

  const handleDrillSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drillInput.trim() || drillLoading) return;
    const msg = drillInput.trim();
    setDrillInput('');
    setDrillMessages((prev) => [...prev, { sender: 'user', text: msg }]);
    setDrillLoading(true);
    try {
      const res = await sendDrillTurn({
        user_id: userId,
        scenario: 'electricity_kyc',
        user_message: msg,
        turn_index: drillTurn + 1,
        lang,
      });
      setDrillMessages((prev) => [...prev, { sender: 'bot', text: lang === 'hi' ? res.reply_hi : res.reply_en }]);
      setDrillTurn((n) => n + 1);
      if (res.spotted_red_flag) {
        setDrillScore(95);
        onPointsUpdated();
      } else if (res.drill_complete) {
        setDrillScore(70);
      }
    } catch {
      setDrillMessages((prev) => [...prev, { sender: 'bot', text: 'Simulation paused. Try refusing the request!' }]);
    } finally {
      setDrillLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Scam Weather Forecast Card */}
      {weather && (
        <div className="bg-gradient-to-r from-[#14366b] to-blue-900 text-white rounded-3xl p-4 shadow space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-extrabold text-sm">
              <CloudLightning className="w-5 h-5 text-amber-400" />
              <span>{lang === 'hi' ? 'आज का स्कैम मौसम' : 'Daily Scam Weather'}</span>
            </div>
            <span className="text-[10px] font-bold bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full">
              {weather.alert_level}
            </span>
          </div>
          <p className="text-sm font-semibold">{lang === 'hi' ? weather.forecast_hi : weather.forecast_en}</p>
          <p className="text-[11px] text-blue-200">{weather.source_note}</p>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'quiz' as const, icon: HelpCircle, en: 'Daily Quiz', hi: 'क्विज़' },
          { id: 'autopsy' as const, icon: PlayCircle, en: 'Scam Autopsy', hi: 'स्कैम रीप्ले' },
          { id: 'drill' as const, icon: MessageSquare, en: 'Safe Drill', hi: 'अभ्यास चैट' },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`min-h-[48px] rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                active
                  ? 'bg-[#14366b] text-white border-[#14366b]'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{lang === 'hi' ? item.hi : item.en}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Daily Quiz */}
      {section === 'quiz' && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800">
            <h2 className="font-extrabold text-base text-[#14366b] dark:text-white">{t('quizTitle')}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('quizSub')}</p>
          </div>

          {quizData?.already_completed && !quizResult && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-3xl p-5 text-center space-y-2">
              <Award className="w-10 h-10 text-emerald-600 mx-auto" />
              <p className="font-bold text-sm">
                {lang === 'hi'
                  ? `आपने आज का क्विज़ पूरा कर लिया है! स्कोर: ${quizData.previous_score}/3`
                  : `You completed today's quiz! Score: ${quizData.previous_score}/3`}
              </p>
            </div>
          )}

          {quizResult && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 rounded-2xl p-4 font-bold text-sm text-emerald-900 dark:text-emerald-200">
              {lang === 'hi' ? quizResult.message_hi : quizResult.message_en}
            </div>
          )}

          {!quizData?.already_completed &&
            quizData?.questions.map((q, idx) => {
              const opts = lang === 'hi' ? q.options_hi : q.options_en;
              const detail = quizResult?.details.find((d) => d.question_id === q.id);
              return (
                <div key={q.id} className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
                  <p className="text-xs font-bold text-[#14366b] dark:text-amber-400 uppercase">Scenario {idx + 1}/3</p>
                  <p className="text-sm font-bold">{lang === 'hi' ? q.question_hi : q.question_en}</p>
                  <div className="space-y-2">
                    {opts.map((opt, oIdx) => {
                      const isSel = selected[q.id] === oIdx;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={!!quizResult}
                          onClick={() => setSelected((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className={`w-full min-h-[48px] text-left p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                            detail && oIdx === detail.correct_index
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 font-bold'
                              : isSel
                              ? 'border-[#14366b] bg-blue-50 dark:bg-slate-800 font-bold'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <span>{opt}</span>
                          {detail && oIdx === detail.correct_index && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                          {detail && isSel && !detail.correct && <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {detail && (
                    <p className="text-xs bg-slate-100 dark:bg-slate-800 p-2.5 rounded-xl">
                      💡 {lang === 'hi' ? detail.explanation_hi : detail.explanation_en}
                    </p>
                  )}
                </div>
              );
            })}

          {quizError && <p className="text-xs text-red-600">{quizError}</p>}

          {!quizData?.already_completed && !quizResult && quizData && (
            <button
              type="button"
              onClick={handleQuizSubmit}
              disabled={Object.keys(selected).length < quizData.questions.length}
              className="w-full min-h-[52px] bg-[#14366b] hover:bg-[#0c2348] disabled:bg-slate-300 text-white font-bold rounded-2xl text-sm"
            >
              {t('submitQuiz')}
            </button>
          )}
        </div>
      )}

      {/* 2. Scam Autopsy Replay */}
      {section === 'autopsy' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-base text-[#14366b] dark:text-white">
              {lang === 'hi' ? 'स्कैम कैसे होता है (स्टेप-बाय-स्टेप)' : 'Scam Autopsy Replay'}
            </h3>
            <button
              type="button"
              onClick={() => setAutopsyStep((s) => (s >= 3 ? 1 : s + 1))}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
            >
              {autopsyStep >= 3 ? (lang === 'hi' ? 'फिर से देखें' : 'Replay') : lang === 'hi' ? 'अगला स्टेप' : 'Next Step'}
            </button>
          </div>
          <div className="space-y-3">
            {AUTOPSY_STEPS.slice(0, autopsyStep).map((s) => (
              <motion.div
                key={s.step}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="border-l-4 border-[#14366b] dark:border-amber-400 pl-3 py-1 space-y-1"
              >
                <p className="text-sm font-bold">{lang === 'hi' ? s.hi : s.en}</p>
                {s.stoppable && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 rounded-lg">
                    🛑 {lang === 'hi' ? s.tipHi : s.tipEn}
                  </p>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Safe Scam Drill */}
      {section === 'drill' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-base text-[#14366b] dark:text-white">
              {lang === 'hi' ? 'सुरक्षित स्कैम अभ्यास चैट' : 'Safe Scam Drill (AI Practice)'}
            </h3>
            {drillScore !== null && (
              <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
                Readiness: {drillScore}/100
              </span>
            )}
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl">
            {drillMessages.map((m, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl text-xs max-w-[85%] ${
                  m.sender === 'bot'
                    ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                    : 'bg-[#14366b] text-white ml-auto'
                }`}
              >
                {m.text}
              </div>
            ))}
          </div>
          <form onSubmit={handleDrillSend} className="flex gap-2">
            <input
              type="text"
              value={drillInput}
              onChange={(e) => setDrillInput(e.target.value)}
              placeholder={lang === 'hi' ? 'अपना जवाब लिखें (जैसे: यह स्कैम है, मैं 1930 पर कॉल करूँगा)' : 'Type your reply (e.g. This is a scam, I will hang up!)'}
              className="flex-1 border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={drillLoading}
              aria-label="Send drill reply"
              className="min-h-[44px] px-4 bg-[#14366b] text-white rounded-xl flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
