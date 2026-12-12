import React, { useEffect, useRef, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import confetti from 'canvas-confetti';
import { Award, CheckCircle2, Gift, Network, PlusCircle, Scale, Share2, ShieldCheck, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  addDemoPoints,
  approveModeratorCampaign,
  getCampaignGraph,
  getModeratorQueue,
  getUserRedemptions,
  redeemGiftCard,
} from '../api/client';
import { CampaignGraphData, CampaignSummary, GraphNode, ModeratorQueueItem, UserProfile } from '../types';
import AppealModal from './AppealModal';
import { MascotMood } from './KavachMascot';

const NODE_COLORS: Record<string, string> = {
  campaign: '#14366b',
  report: '#64748b',
  phone: '#059669',
  upi: '#d97706',
  url: '#dc2626',
};

interface Props {
  lang: 'en' | 'hi';
  userProfile: UserProfile | null;
  refreshKey: number;
  onPointsUpdated: () => void;
  onMoodChange: (mood: MascotMood) => void;
}

export default function RewardsTab({ lang, userProfile, refreshKey, onPointsUpdated, onMoodChange }: Props) {
  const { t } = useTranslation();
  const [graphData, setGraphData] = useState<CampaignGraphData>({ nodes: [], links: [], campaigns: [] });
  const [modQueue, setModQueue] = useState<ModeratorQueueItem[]>([]);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [appealCampaign, setAppealCampaign] = useState<CampaignSummary | null>(null);
  const [appealOpen, setAppealOpen] = useState(false);
  const [graphWidth, setGraphWidth] = useState(340);
  const [loading, setLoading] = useState(false);
  const [redemptions, setRedemptions] = useState<
    { id: number; brand: string; points_spent: number; voucher_value_inr: number; mock_code: string }[]
  >([]);
  const [redeemError, setRedeemError] = useState('');
  const [selectedTier, setSelectedTier] = useState<number>(100);
  const [selectedBrand, setSelectedBrand] = useState<string>('amazon');
  const [latestRedeemed, setLatestRedeemed] = useState<{
    brand: string;
    points_spent: number;
    voucher_value_inr: number;
    mock_code: string;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [g, q] = await Promise.all([getCampaignGraph(), getModeratorQueue()]);
      setGraphData(g);
      setModQueue(q.queue);
      if (userProfile?.user_id) {
        const r = await getUserRedemptions(userProfile.user_id);
        setRedemptions(r.redemptions);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, userProfile?.user_id]);

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) setGraphWidth(Math.max(280, containerRef.current.clientWidth - 2));
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const handleModeratorApprove = async (campaignId: number) => {
    try {
      await approveModeratorCampaign(campaignId);
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
      onMoodChange('celebrating');
      onPointsUpdated();
      await loadAll();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRedeem = async (brand: string) => {
    if (!userProfile) return;
    setSelectedBrand(brand);
    setRedeemError('');
    try {
      const res = await redeemGiftCard({
        user_id: userProfile.user_id,
        brand,
        points_cost: selectedTier,
      });
      setLatestRedeemed(res);
      confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
      onMoodChange('celebrating');
      onPointsUpdated();
      await loadAll();
    } catch (err) {
      setRedeemError((err as Error).message);
    }
  };

  const handleAddDemoPoints = async () => {
    if (!userProfile) return;
    try {
      await addDemoPoints(userProfile.user_id, 100);
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.6 } });
      onMoodChange('celebrating');
      onPointsUpdated();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDownloadShareCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#14366b';
    ctx.fillRect(0, 0, 800, 420);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 800, 14);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('ScamKavach — I Spotted a Scam Today!', 48, 120);

    ctx.fillStyle = '#93c5fd';
    ctx.font = '24px sans-serif';
    ctx.fillText(`Level: ${userProfile?.level || 'Kavach Rookie'}  |  Points: ${userProfile?.kavach_points || 0}`, 48, 190);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '20px sans-serif';
    ctx.fillText('Zero personal data shared. Stay alert, hang up on fake authority calls,', 48, 270);
    ctx.fillText('and report cyber fraud at 1930 or cybercrime.gov.in.', 48, 305);

    const link = document.createElement('a');
    link.download = 'scamkavach-badge.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="space-y-4">
      {/* Points, Level & Badges */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-amber-600 dark:text-amber-400">{userProfile?.level || 'Kavach Rookie'}</p>
            <h2 className="text-2xl font-black text-[#14366b] dark:text-white">
              {userProfile?.kavach_points ?? 0} {lang === 'hi' ? 'कन्फर्म्ड पॉइंट्स' : 'Confirmed Pts'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'hi' ? 'पेंडिंग पॉइंट्स:' : 'Pending verification:'}{' '}
              <strong>{userProfile?.pending_points ?? 0}</strong>
            </p>
          </div>
          <div className="flex flex-col gap-2 items-end">
            <button
              type="button"
              onClick={handleDownloadShareCard}
              className="min-h-[44px] px-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow"
            >
              <Share2 className="w-4 h-4" />
              <span>{lang === 'hi' ? 'शेयर कार्ड' : 'Share Card'}</span>
            </button>
            <button
              type="button"
              onClick={handleAddDemoPoints}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#14366b] dark:text-amber-300 border border-slate-300 dark:border-slate-700 font-bold rounded-xl text-[11px] flex items-center gap-1"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? '+100 टेस्ट पॉइंट्स' : '+100 Demo Pts (Test)'}</span>
            </button>
          </div>
        </div>

        {/* Badges */}
        {userProfile?.badges && userProfile.badges.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {userProfile.badges.map((b) => (
              <span
                key={b.id}
                className="inline-flex items-center gap-1 text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 px-3 py-1 rounded-full"
              >
                <Award className="w-3.5 h-3.5" />
                {lang === 'hi' ? b.name_hi : b.name_en}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Gift Card Redemption (Mocked Demo) */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-extrabold text-sm text-[#14366b] dark:text-white">
            <Gift className="w-5 h-5 text-amber-500" />
            <span>{lang === 'hi' ? 'गिफ़्ट कार्ड रिडीम करें' : 'Redeem for Gift Cards'}</span>
          </div>
          <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
            Mocked Demo
          </span>
        </div>

        {/* Minimum 100 points requirement notice */}
        <div className="bg-blue-50 dark:bg-slate-800 border border-blue-200 dark:border-slate-700 rounded-2xl px-3.5 py-2.5 text-xs">
          <p className="font-bold text-[#14366b] dark:text-amber-300">
            {lang === 'hi'
              ? 'न्यूनतम आवश्यकता: गिफ़्ट कार्ड में बदलने के लिए कम से कम 100 कन्फर्म्ड कवच पॉइंट्स ज़रूरी हैं।'
              : 'Minimum Requirement: At least 100 Confirmed Kavach Points are needed to convert into a gift card.'}
          </p>
          {(userProfile?.kavach_points ?? 0) < 100 && (
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              {lang === 'hi'
                ? `आपको अभी ${100 - (userProfile?.kavach_points ?? 0)} और कन्फर्म्ड पॉइंट्स चाहिए।`
                : `You need ${100 - (userProfile?.kavach_points ?? 0)} more confirmed points to unlock redemption.`}
            </p>
          )}
        </div>

        <div className="flex gap-2">
          {[
            { pts: 100, inr: 100 },
            { pts: 200, inr: 250 },
            { pts: 500, inr: 700 },
          ].map((tier) => (
            <button
              key={tier.pts}
              type="button"
              onClick={() => setSelectedTier(tier.pts)}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold border transition ${
                selectedTier === tier.pts
                  ? 'bg-[#14366b] text-white border-[#14366b]'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              {tier.pts} pts → ₹{tier.inr}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: 'amazon', name: 'Amazon Pay', color: 'bg-amber-500 text-slate-950' },
            { id: 'flipkart', name: 'Flipkart', color: 'bg-blue-600 text-white' },
            { id: 'myntra', name: 'Myntra', color: 'bg-pink-600 text-white' },
            { id: 'swiggy', name: 'Swiggy', color: 'bg-orange-500 text-white' },
          ].map((brand) => (
            <button
              key={brand.id}
              type="button"
              onClick={() => {
                setSelectedBrand(brand.id);
                handleRedeem(brand.id);
              }}
              disabled={(userProfile?.kavach_points ?? 0) < selectedTier}
              className={`min-h-[48px] rounded-xl font-extrabold text-xs px-3 flex items-center justify-center gap-1.5 shadow disabled:opacity-45 transition ${brand.color}`}
            >
              <Gift className="w-4 h-4" />
              <span>{brand.name}</span>
            </button>
          ))}
        </div>

        {redeemError && <p className="text-xs text-red-600 font-semibold">{redeemError}</p>}

        {/* Always-visible Demo Gift Card Preview */}
        {(() => {
          const brandNames: Record<string, string> = {
            amazon: 'Amazon Pay Gift Card',
            flipkart: 'Flipkart Gift Voucher',
            myntra: 'Myntra Fashion Voucher',
            swiggy: 'Swiggy Food Voucher',
          };
          const tierValues: Record<number, number> = { 100: 100, 200: 250, 500: 700 };
          const activeCard = latestRedeemed || redemptions[0] || null;
          const displayBrand = activeCard ? activeCard.brand : brandNames[selectedBrand] || 'Amazon Pay Gift Card';
          const displayInr = activeCard ? activeCard.voucher_value_inr : tierValues[selectedTier] || 100;
          const displayPts = activeCard ? activeCard.points_spent : selectedTier;
          const displayCode = activeCard ? activeCard.mock_code : 'DEMO-PREVIEW-CARD';

          return (
            <div className="bg-gradient-to-br from-[#14366b] via-blue-900 to-slate-900 text-white rounded-2xl p-4 shadow-lg border border-amber-400/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black tracking-wider uppercase bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full">
                  {activeCard ? 'Redeemed Demo Card' : 'Demo Gift Card Preview'}
                </span>
                <span className="text-lg font-black text-amber-300">₹{displayInr}</span>
              </div>
              <div>
                <p className="font-extrabold text-sm">{displayBrand}</p>
                <p className="text-[11px] text-blue-200">
                  Holder: {userProfile?.display_name || 'Kavach User'} • Points Used: {displayPts} pts • Current Balance: {userProfile?.kavach_points ?? 0} pts
                </p>
              </div>
              <div className="bg-black/35 border border-white/15 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-blue-200">Voucher Code:</span>
                <span className="font-mono font-bold text-amber-300">{displayCode}</span>
              </div>
            </div>
          );
        })()}

        {redemptions.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5 space-y-1.5">
            <p className="text-[11px] font-bold text-slate-500 uppercase">
              {lang === 'hi' ? 'आपके डेमो वाउचर कोड' : 'Your Redeemed Demo Vouchers'}
            </p>
            {redemptions.slice(0, 4).map((r) => (
              <div
                key={r.id}
                className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
              >
                <span className="font-semibold">
                  {r.brand} (₹{r.voucher_value_inr})
                </span>
                <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">{r.mock_code}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mock Moderator Approval Queue */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm text-[#14366b] dark:text-white">
            {lang === 'hi' ? 'मॉडरेटर मंज़ूरी कतार (Mocked Demo)' : 'Moderator Approval Queue (Mocked)'}
          </h3>
          <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
            {modQueue.length} pending
          </span>
        </div>
        {modQueue.length === 0 ? (
          <p className="text-xs text-slate-500">
            {lang === 'hi' ? 'सभी रिपोर्ट्स की समीक्षा हो चुकी है।' : 'All multi-report clusters have been reviewed.'}
          </p>
        ) : (
          modQueue.map((item) => (
            <div key={item.id} className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{item.title}</p>
                <p className="text-[11px] text-slate-500">
                  {item.report_count} reports • {item.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleModeratorApprove(item.id)}
                className="min-h-[44px] px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1 shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{lang === 'hi' ? 'मंज़ूर करें' : 'Approve'}</span>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Scam Campaign Graph */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-[#14366b] dark:text-white">
            <Network className="w-5 h-5" />
            <h3>{t('graphTitle')}</h3>
          </div>
          <button type="button" onClick={loadAll} aria-label="Refresh graph" className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <p className="text-xs text-slate-500">{t('graphSub')}</p>

        <div ref={containerRef} className="border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-950 overflow-hidden" style={{ height: 290 }}>
          {graphData.nodes.length > 0 && (
            <ForceGraph2D
              width={graphWidth}
              height={290}
              graphData={{ nodes: graphData.nodes, links: graphData.links }}
              nodeLabel={(node) => `${(node as GraphNode).label} (Reported)`}
              nodeColor={(node) => NODE_COLORS[(node as GraphNode).type] || '#64748b'}
              nodeRelSize={5}
              linkColor={() => 'rgba(148,163,184,0.45)'}
              onNodeClick={(node) => setSelectedNode(node as GraphNode)}
            />
          )}
        </div>

        {selectedNode && (
          <div className="bg-blue-50 dark:bg-slate-800 border border-blue-200 dark:border-slate-700 rounded-xl p-3 text-xs">
            <div className="flex items-center justify-between">
              <strong>{selectedNode.label}</strong>
              <span className="text-[10px] font-bold bg-blue-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                Community Reported Pattern
              </span>
            </div>
            {selectedNode.summary && <p className="mt-1 text-slate-600 dark:text-slate-300">{selectedNode.summary}</p>}
          </div>
        )}

        <div className="space-y-2.5 pt-2">
          {graphData.campaigns.map((camp) => (
            <div key={camp.id} className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">{camp.title}</p>
                  <p className="text-[11px] text-slate-500">
                    Reported • {camp.report_count} reports {camp.is_sample ? '• Sample Data' : ''}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    camp.status === 'community_confirmed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  {camp.status === 'community_confirmed' ? 'Confirmed' : 'Pending'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAppealCampaign(camp);
                  setAppealOpen(true);
                }}
                className="text-xs font-semibold text-[#14366b] dark:text-amber-400 flex items-center gap-1"
              >
                <Scale className="w-3.5 h-3.5" />
                <span>{t('appealBtn')}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      <AppealModal isOpen={appealOpen} onClose={() => setAppealOpen(false)} campaign={appealCampaign} lang={lang} />
    </div>
  );
}
