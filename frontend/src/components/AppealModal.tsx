import React, { useState } from 'react';
import { X, Scale, CheckCircle2 } from 'lucide-react';
import { submitAppeal } from '../api/client';
import { CampaignSummary } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  campaign: CampaignSummary | null;
  lang: 'en' | 'hi';
}

export default function AppealModal({ isOpen, onClose, campaign, lang }: Props) {
  const [entityValue, setEntityValue] = useState(campaign?.entities?.[0] || '');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ message_en: string; message_hi: string } | null>(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await submitAppeal({
        campaign_id: campaign?.id || null,
        entity_value: entityValue,
        requester_name: name,
        requester_contact: contact,
        reason,
      });
      setResult(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 dark:text-slate-100 rounded-3xl w-full max-w-md p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <Scale className="w-5 h-5 text-[#14366b] dark:text-amber-400" />
            <span>{lang === 'hi' ? 'समीक्षा / अपील अनुरोध' : 'Request Review / Appeal'}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {result ? (
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 text-center space-y-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="text-sm font-semibold">{lang === 'hi' ? result.message_hi : result.message_en}</p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 bg-emerald-600 text-white rounded-xl text-sm font-bold"
            >
              {lang === 'hi' ? 'बंद करें' : 'Close'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {lang === 'hi'
                ? 'यदि कोई नंबर, UPI या लिंक गलती से "Reported" के रूप में दर्ज हुआ है, तो समीक्षा के लिए अनुरोध करें।'
                : 'If a phone number, UPI ID, or URL was mistakenly flagged as "Reported", submit an appeal for human review.'}
            </p>
            <input
              type="text"
              required
              value={entityValue}
              onChange={(e) => setEntityValue(e.target.value)}
              placeholder="Phone / UPI / URL"
              className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={lang === 'hi' ? 'आपका नाम' : 'Your Name'}
              className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={lang === 'hi' ? 'संपर्क (ईमेल या फ़ोन)' : 'Contact (Email or Phone)'}
              className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm"
            />
            <textarea
              required
              rows={3}
              minLength={10}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={lang === 'hi' ? 'कारण लिखें...' : 'Explain why this entity is legitimate (min 10 chars)...'}
              className="w-full border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[52px] bg-[#14366b] hover:bg-[#0c2348] text-white font-bold rounded-xl text-sm"
            >
              {submitting ? 'Submitting...' : lang === 'hi' ? 'अपील सबमिट करें' : 'Submit Appeal'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
