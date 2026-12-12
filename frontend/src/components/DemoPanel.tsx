import React, { useState } from 'react';
import { Play, X, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { approveModeratorCampaign, submitCommunityReport } from '../api/client';
import { TabId } from './BottomNav';
import { MascotMood } from './KavachMascot';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onTriggerCheckDemo: (payload: { text: string; url: string; upiId: string; autoRun: boolean }) => void;
  onNavigateTab: (tab: TabId) => void;
  onRefreshAll: () => void;
  onMoodChange: (mood: MascotMood) => void;
}

export default function DemoPanel({
  isOpen,
  onClose,
  onTriggerCheckDemo,
  onNavigateTab,
  onRefreshAll,
  onMoodChange,
}: Props) {
  const [status, setStatus] = useState('');
  const [running, setRunning] = useState(false);

  if (!isOpen) return null;

  const runFullJudgeScript = async () => {
    setRunning(true);
    setStatus('1/3 Running Electricity Disconnection SMS check...');
    const sampleText =
      'URGENT: Your electricity will be cut tonight at 9:30 PM. Pay ₹12 to judge.demo@okaxis or download http://demo-bijli.xyz/bill.apk';

    onNavigateTab('check');
    onTriggerCheckDemo({
      text: sampleText,
      url: 'http://demo-bijli.xyz/bill.apk',
      upiId: 'judge.demo@okaxis',
      autoRun: true,
    });

    try {
      setStatus('2/3 Submitting User A & User B reports + Moderator Approval...');
      const uniqueSuffix = Date.now().toString();
      const rep1 = await submitCommunityReport({
        user_id: 'demo_user_a',
        content_hash: `demo_a_${uniqueSuffix}`.padEnd(64, '0').slice(0, 64),
        masked_summary: 'Electricity disconnection demo SMS asking ₹12 via judge.demo@okaxis',
        category: 'electricity_kyc',
        verdict: 'High Risk',
        phones: ['9920177889'],
        upi_ids: ['judge.demo@okaxis'],
        urls: ['demo-bijli.xyz/bill.apk'],
      });
      await submitCommunityReport({
        user_id: 'demo_user_b',
        content_hash: `demo_b_${uniqueSuffix}`.padEnd(64, '1').slice(0, 64),
        masked_summary: 'Second independent report for judge.demo@okaxis electricity scam',
        category: 'electricity_kyc',
        verdict: 'High Risk',
        phones: ['9920177889'],
        upi_ids: ['judge.demo@okaxis'],
        urls: [],
      });
      await approveModeratorCampaign(rep1.campaign_id);

      setStatus('3/3 Confirmed! Opening Campaign Graph...');
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      onMoodChange('celebrating');
      onRefreshAll();
      setTimeout(() => {
        onNavigateTab('rewards');
        setRunning(false);
        onClose();
      }, 900);
    } catch (err) {
      setStatus(`Demo note: ${(err as Error).message}`);
      setRunning(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 dark:text-slate-100 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-[#14366b] dark:text-amber-400">
            <Sparkles className="w-5 h-5" />
            <span>Hidden Demo Mode (Judge Replay)</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Replays the live hackathon script in one click: Electricity SMS → High Risk Scan → 2 Independent Reports + Moderator Approval → Confetti & +20 Points → Campaign Graph.
        </p>
        {status && <p className="text-xs font-bold text-[#14366b] dark:text-amber-300 bg-blue-50 dark:bg-slate-800 p-3 rounded-xl">{status}</p>}
        <button
          type="button"
          onClick={runFullJudgeScript}
          disabled={running}
          className="w-full min-h-[52px] bg-[#14366b] hover:bg-[#0c2348] text-white font-extrabold rounded-2xl flex items-center justify-center gap-2 text-sm shadow"
        >
          <Play className="w-4 h-4" />
          <span>{running ? 'Replaying Demo...' : 'Replay Judge Demo Flow'}</span>
        </button>
      </div>
    </div>
  );
}
