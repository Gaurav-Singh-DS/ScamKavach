import React, { useState, useRef, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Search,
  Upload,
  Volume2,
  VolumeX,
  ShieldAlert,
  AlertTriangle,
  Info,
  Lock,
  PhoneCall,
  ExternalLink,
  Flag,
  CheckCircle2,
  QrCode,
  X,
  Mic,
  MicOff,
  PauseCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { checkScam, submitCommunityReport } from '../api/client';
import { ScamCheckResponse } from '../types';
import KavachMascot, { MascotMood } from './KavachMascot';
import HeroBanner from './HeroBanner';
import PauseShieldModal from './PauseShieldModal';

const DEMO_SCENARIOS = [
  {
    labelEn: 'Electricity + APK',
    labelHi: 'बिजली + APK',
    text: 'Dear consumer, your electricity power will be disconnected tonight at 9:30 PM because previous bill was not updated. Immediately call officer +91 99201 77889 or pay ₹12 to mseb.desk@okicici. Download http://bijli-bill-update.xyz/pay.apk',
    url: 'http://bijli-bill-update.xyz/pay.apk',
    upiId: 'mseb.desk@okicici',
  },
  {
    labelEn: 'Digital Arrest',
    labelHi: 'डिजिटल अरेस्ट',
    text: 'This is CBI Cyber Cell Mumbai. Your Aadhaar and FedEx parcel with illegal items has been seized. You are under Digital Arrest. Do not disconnect Skype call. Transfer ₹45000 to cbi.clearance@okaxis with OTP 482910.',
    url: '',
    upiId: 'cbi.clearance@okaxis',
  },
  {
    labelEn: 'Genuine SMS',
    labelHi: 'सामान्य मैसेज',
    text: 'Hi beta, I reached Pune station safely. Please keep dinner ready.',
    url: '',
    upiId: '',
  },
];

interface Props {
  userId: string;
  lang: 'en' | 'hi';
  onPointsUpdated: () => void;
  onReported: () => void;
  onMoodChange: (mood: MascotMood) => void;
  externalPrefill?: { text: string; url: string; upiId: string; autoRun?: boolean } | null;
}

export default function ScamChecker({
  userId,
  lang,
  onPointsUpdated,
  onReported,
  onMoodChange,
  externalPrefill,
}: Props) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();

  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [upiId, setUpiId] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScamCheckResponse | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<{ message_en: string; message_hi: string } | null>(null);
  const [reportError, setReportError] = useState('');
  const [highlightedCount, setHighlightedCount] = useState(0);
  const [pauseShieldOpen, setPauseShieldOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runCheck = async (tVal: string, uVal: string, upiVal: string, img: File | null) => {
    setLoading(true);
    setError('');
    setResult(null);
    setReportFeedback(null);
    setReportError('');
    setHighlightedCount(0);
    window.speechSynthesis?.cancel();
    setSpeaking(false);

    try {
      const res = await checkScam({ text: tVal, url: uVal, upiId: upiVal, imageFile: img });
      setResult(res);
      if (res.verdict === 'High Risk') {
        onMoodChange('alert');
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      } else {
        onMoodChange('calm');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (externalPrefill) {
      setText(externalPrefill.text);
      setUrl(externalPrefill.url);
      setUpiId(externalPrefill.upiId);
      if (externalPrefill.autoRun) {
        runCheck(externalPrefill.text, externalPrefill.url, externalPrefill.upiId, null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrefill]);

  // Animate risky phrase highlights one by one
  useEffect(() => {
    if (!result || result.risky_phrases.length === 0) return;
    if (reduceMotion) {
      setHighlightedCount(result.risky_phrases.length);
      return;
    }
    setHighlightedCount(0);
    const interval = setInterval(() => {
      setHighlightedCount((c) => {
        if (c >= result.risky_phrases.length) {
          clearInterval(interval);
          return c;
        }
        return c + 1;
      });
    }, 350);
    return () => clearInterval(interval);
  }, [result, reduceMotion]);

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    runCheck(text, url, upiId, imageFile);
  };

  const handleVoiceCheck = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError(
        lang === 'hi'
          ? 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया Chrome का उपयोग करें।'
          : 'Voice recognition is not supported in this browser. Please try Chrome.'
      );
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition = new (SpeechRec as any)();
    recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    setError('');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleReadAloud = () => {
    if (!result || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const flags = lang === 'hi' ? result.red_flags_hi : result.red_flags_en;
    const nextStep = lang === 'hi' ? result.next_step_hi : result.next_step_en;
    const utterance = new SpeechSynthesisUtterance(`${result.verdict}. ${flags.join('. ')}. ${nextStep}`);
    utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleReportCommunity = async () => {
    if (!result) return;
    setReporting(true);
    setReportError('');
    try {
      const res = await submitCommunityReport({
        user_id: userId,
        content_hash: result.content_hash,
        masked_summary: result.masked_text_preview || text || url || upiId || 'Reported scam pattern',
        category: result.suggested_category || 'other',
        verdict: result.verdict,
        phones: result.extracted_entities.phones,
        upi_ids: result.extracted_entities.upi_ids,
        urls: result.extracted_entities.urls,
      });
      setReportFeedback(res);
      onPointsUpdated();
      onReported();
    } catch (err) {
      setReportError((err as Error).message);
    } finally {
      setReporting(false);
    }
  };

  const renderHighlightedOriginal = () => {
    const sourceText = text || result?.masked_text_preview || '';
    if (!sourceText || !result || result.risky_phrases.length === 0) return null;

    const activePhrases = result.risky_phrases.slice(0, highlightedCount);
    if (activePhrases.length === 0) {
      return <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{sourceText}</p>;
    }

    const escaped = activePhrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = sourceText.split(regex);

    return (
      <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed break-words">
        {parts.map((part, idx) => {
          const isRisky = activePhrases.some((p) => p.toLowerCase() === part.toLowerCase());
          return isRisky ? (
            <mark
              key={idx}
              className="bg-red-200 dark:bg-red-900/70 text-red-950 dark:text-red-100 font-bold px-1 rounded mx-0.5 transition-colors"
            >
              {part}
            </mark>
          ) : (
            <React.Fragment key={idx}>{part}</React.Fragment>
          );
        })}
      </p>
    );
  };

  const gaugePercent =
    result?.verdict === 'High Risk' ? 92 : result?.verdict === 'Suspicious' ? 58 : 14;
  const gaugeColor =
    result?.verdict === 'High Risk'
      ? 'bg-red-600'
      : result?.verdict === 'Suspicious'
      ? 'bg-amber-500'
      : 'bg-[#14366b]';

  const hasRiskyPaymentTarget =
    result &&
    result.verdict !== 'No Known Warning Signs' &&
    (result.extracted_entities.upi_ids.length > 0 || result.extracted_entities.urls.length > 0);

  return (
    <div className="space-y-4">
      <HeroBanner lang={lang} mood={result?.verdict === 'High Risk' ? 'alert' : 'calm'} />
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h2 className="font-extrabold text-lg text-[#14366b] dark:text-white">{t('checkerTitle')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('checkerSub')}</p>
        </div>

        {/* Sample Data Quick Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-400 uppercase mr-1">
            {lang === 'hi' ? 'सैंपल:' : 'Sample:'}
          </span>
          {DEMO_SCENARIOS.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setText(s.text);
                setUrl(s.url);
                setUpiId(s.upiId);
              }}
              className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-[#14366b] dark:text-blue-200 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 font-semibold transition"
            >
              {lang === 'hi' ? s.labelHi : s.labelEn}
            </button>
          ))}
        </div>

        <form onSubmit={handleAnalyze} className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="scam-text" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {t('textLabel')}
              </label>
              <button
                type="button"
                onClick={handleVoiceCheck}
                className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border transition ${
                  listening
                    ? 'bg-red-600 text-white border-red-600 animate-pulse'
                    : 'bg-slate-100 dark:bg-slate-800 text-[#14366b] dark:text-blue-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{listening ? t('listening') : t('voiceCheck')}</span>
              </button>
            </div>
            <textarea
              id="scam-text"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('textPlaceholder')}
              className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-2xl px-3.5 py-2.5 text-base focus:ring-2 focus:ring-[#14366b] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="scam-url" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t('urlLabel')}
              </label>
              <input
                id="scam-url"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.xyz/pay.apk"
                className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-[#14366b] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="scam-upi" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t('upiLabel')}
              </label>
              <input
                id="scam-upi"
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@okaxis"
                className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-[#14366b] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              {t('uploadLabel')}
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 min-h-[52px] border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#14366b] bg-slate-50 dark:bg-slate-800 rounded-2xl px-3 py-2 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-[#14366b] dark:text-amber-400" />
                <span className="truncate">
                  {imageFile ? imageFile.name : lang === 'hi' ? 'फ़ोटो / QR कोड चुनें' : 'Choose Screenshot or QR Image'}
                </span>
              </button>
              {imageFile && (
                <button
                  type="button"
                  aria-label="Clear image"
                  onClick={() => {
                    setImageFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="p-3 text-slate-400 hover:text-red-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-600 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl p-3">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 min-h-[52px] bg-[#14366b] hover:bg-[#0c2348] disabled:opacity-60 text-white font-extrabold rounded-2xl flex items-center justify-center gap-2 text-base shadow transition active:scale-[0.99]"
            >
              <Search className="w-5 h-5" />
              <span>{loading ? t('analyzing') : t('analyzeBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setText('');
                setUrl('');
                setUpiId('');
                setImageFile(null);
                setResult(null);
                setError('');
                if (fileInputRef.current) fileInputRef.current.value = '';
                onMoodChange('calm');
              }}
              className="min-h-[52px] px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-sm"
            >
              {lang === 'hi' ? 'साफ़ करें' : 'Clear'}
            </button>
          </div>
        </form>
      </div>

      {/* Shield Scan Animation */}
      {loading && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center space-y-3 relative overflow-hidden">
          <div className="relative">
            <KavachMascot mood="calm" size={64} />
            {!reduceMotion && (
              <motion.div
                className="absolute left-0 right-0 h-1 bg-amber-400 shadow-[0_0_10px_#fbbf24] rounded-full"
                animate={{ top: ['0%', '100%', '0%'] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
          </div>
          <p className="text-sm font-bold text-[#14366b] dark:text-blue-200">{t('analyzing')}</p>
        </div>
      )}

      {/* Result Card */}
      {result && !loading && (
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-3xl border-2 p-5 shadow-sm space-y-4 ${
            result.verdict === 'High Risk'
              ? 'bg-red-50 dark:bg-red-950/30 border-red-500'
              : result.verdict === 'Suspicious'
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500'
              : 'bg-slate-50 dark:bg-slate-900 border-slate-300 dark:border-slate-700'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              {result.verdict === 'High Risk' ? (
                <ShieldAlert className="w-8 h-8 text-red-600 shrink-0" />
              ) : result.verdict === 'Suspicious' ? (
                <AlertTriangle className="w-8 h-8 text-amber-600 shrink-0" />
              ) : (
                <Info className="w-8 h-8 text-[#14366b] dark:text-blue-300 shrink-0" />
              )}
              <div>
                <span
                  className={`inline-block text-xs font-black px-3 py-1 rounded-full ${
                    result.verdict === 'High Risk'
                      ? 'bg-red-600 text-white'
                      : result.verdict === 'Suspicious'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#14366b] text-white'
                  }`}
                >
                  {result.verdict}
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">{result.confidence}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReadAloud}
              className="min-h-[44px] flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 rounded-xl text-xs font-bold shadow-sm"
            >
              {speaking ? <VolumeX className="w-4 h-4 text-red-600" /> : <Volume2 className="w-4 h-4 text-[#14366b] dark:text-amber-400" />}
              <span>{speaking ? t('stopReading') : t('readAloud')}</span>
            </button>
          </div>

          {/* Animated Risk Gauge */}
          <div className="space-y-1">
            <div className="h-3 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${gaugeColor}`}
                initial={{ width: 0 }}
                animate={{ width: `${gaugePercent}%` }}
                transition={{ duration: reduceMotion ? 0.1 : 0.7, ease: 'easeOut' }}
              />
            </div>
          </div>

          {/* PII Redaction Badge */}
          {(result.pii_redacted.phones_masked > 0 ||
            result.pii_redacted.otps_masked > 0 ||
            result.pii_redacted.accounts_masked > 0) && (
            <div className="bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 flex items-center gap-2 text-xs">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>{t('piiProtected')}</strong> {result.pii_redacted.phones_masked} phone(s),{' '}
                {result.pii_redacted.otps_masked} OTP(s), {result.pii_redacted.accounts_masked} account(s) masked.
              </span>
            </div>
          )}

          {/* Risky Phrases Highlighted One by One */}
          {result.risky_phrases.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-red-700 dark:text-red-300">
                {t('highlightedText')}
              </h3>
              {renderHighlightedOriginal()}
            </div>
          )}

          {/* QR Payload */}
          {result.qr_payload && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <QrCode className="w-4 h-4 text-[#14366b] dark:text-amber-400" />
                <span>Decoded QR Payload</span>
              </div>
              <p className="break-all">
                {result.qr_payload.is_upi
                  ? `UPI: ${result.qr_payload.payee_vpa} (${result.qr_payload.payee_name || 'Unknown'})`
                  : result.qr_payload.raw}
              </p>
            </div>
          )}

          {/* Community Matches */}
          {result.community_matches.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-3.5 border border-red-200 dark:border-red-800 space-y-1.5">
              <p className="text-xs font-bold text-red-800 dark:text-red-300">{t('communityMatchesTitle')}</p>
              {result.community_matches.map((m) => (
                <div key={m.campaign_id} className="text-xs bg-red-50 dark:bg-red-950/40 rounded-lg p-2 flex flex-wrap items-center justify-between gap-1">
                  <span className="font-semibold">{m.title}</span>
                  <span className="text-[10px] font-bold bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-100 px-2 py-0.5 rounded-full">
                    Reported • {m.report_count} reports
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Red Flags */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              {t('redFlagsTitle')}
            </h3>
            <ul className="list-disc pl-4 space-y-1.5 text-sm">
              {(lang === 'hi' ? result.red_flags_hi : result.red_flags_en).map((flag, idx) => (
                <li key={idx}>{flag}</li>
              ))}
            </ul>
          </div>

          {/* Next Step + Official Portals */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              {t('nextStepTitle')}
            </h3>
            <p className="text-sm font-medium">{lang === 'hi' ? result.next_step_hi : result.next_step_en}</p>

            {hasRiskyPaymentTarget && (
              <button
                type="button"
                onClick={() => setPauseShieldOpen(true)}
                className="w-full min-h-[52px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl flex items-center justify-center gap-2 text-sm shadow"
              >
                <PauseCircle className="w-5 h-5" />
                <span>{t('pauseShieldBtn')}</span>
              </button>
            )}

            {result.helpline_highlighted && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <a
                  href="tel:1930"
                  className="min-h-[48px] bg-red-600 hover:bg-red-700 text-white font-bold px-3 rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>{t('helplineBtn')}</span>
                </a>
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[48px] bg-[#14366b] hover:bg-[#0c2348] text-white font-bold px-3 rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{t('portalBtn')}</span>
                </a>
                <a
                  href="https://sancharsaathi.gov.in"
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[48px] bg-slate-800 hover:bg-slate-700 text-white font-bold px-3 rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{t('sancharBtn')}</span>
                </a>
              </div>
            )}
          </div>

          {/* 1-Click Report */}
          {reportFeedback ? (
            <div className="bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-400 rounded-2xl p-3.5 flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200 font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{lang === 'hi' ? reportFeedback.message_hi : reportFeedback.message_en}</span>
            </div>
          ) : (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={handleReportCommunity}
                disabled={reporting}
                className="w-full min-h-[52px] bg-slate-900 dark:bg-amber-500 hover:bg-slate-800 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-extrabold rounded-2xl flex items-center justify-center gap-2 text-sm shadow"
              >
                <Flag className="w-4 h-4" />
                <span>{reporting ? 'Submitting...' : t('reportCommunity')}</span>
              </button>
              {reportError && <p className="text-xs text-red-600 text-center font-semibold">{reportError}</p>}
            </div>
          )}
        </motion.div>
      )}

      <PauseShieldModal
        isOpen={pauseShieldOpen}
        onClose={() => setPauseShieldOpen(false)}
        lang={lang}
        targetValue={
          result?.extracted_entities.upi_ids[0] || result?.extracted_entities.urls[0] || ''
        }
      />
    </div>
  );
}
