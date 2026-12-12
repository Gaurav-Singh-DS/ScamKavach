import {
  CampaignGraphData,
  CommunityReportResponse,
  ModeratorQueueItem,
  QuizQuestion,
  ScamCheckResponse,
  ScamWeather,
  UserProfile,
} from '../types';

const API_BASE = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE || '/api').replace(/\/$/, '');

async function handleResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { detail?: string }).detail || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function getHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return handleResponse<{ status: string; ai_enabled: boolean; ai_model: string }>(res);
}

export async function checkScam(params: {
  text?: string;
  url?: string;
  upiId?: string;
  imageFile?: File | null;
}): Promise<ScamCheckResponse> {
  const formData = new FormData();
  if (params.text) formData.append('text', params.text);
  if (params.url) formData.append('url', params.url);
  if (params.upiId) formData.append('upi_id', params.upiId);
  if (params.imageFile) formData.append('image', params.imageFile);

  const res = await fetch(`${API_BASE}/check`, {
    method: 'POST',
    body: formData,
  });
  return handleResponse<ScamCheckResponse>(res);
}

export async function getUserProfile(userId: string): Promise<UserProfile> {
  const res = await fetch(`${API_BASE}/community/user/${encodeURIComponent(userId)}`);
  return handleResponse<UserProfile>(res);
}

export async function submitCommunityReport(payload: {
  user_id: string;
  content_hash: string;
  masked_summary: string;
  category: string;
  verdict: string;
  phones: string[];
  upi_ids: string[];
  urls: string[];
}): Promise<CommunityReportResponse> {
  const res = await fetch(`${API_BASE}/community/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<CommunityReportResponse>(res);
}

export async function getCampaignGraph(): Promise<CampaignGraphData> {
  const res = await fetch(`${API_BASE}/community/graph`);
  return handleResponse<CampaignGraphData>(res);
}

export async function submitAppeal(payload: {
  campaign_id: number | null;
  entity_value: string;
  requester_name: string;
  requester_contact: string;
  reason: string;
}) {
  const res = await fetch(`${API_BASE}/community/appeal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ appeal_id: number; status: string; message_en: string; message_hi: string }>(res);
}

export async function getModeratorQueue(): Promise<{ queue: ModeratorQueueItem[] }> {
  const res = await fetch(`${API_BASE}/community/moderator/queue`);
  return handleResponse<{ queue: ModeratorQueueItem[] }>(res);
}

export async function approveModeratorCampaign(campaignId: number) {
  const res = await fetch(`${API_BASE}/community/moderator/approve/${campaignId}`, {
    method: 'POST',
  });
  return handleResponse<{
    campaign_id: number;
    status: string;
    moderator_approved: boolean;
    reporters_rewarded: number;
  }>(res);
}

export async function getScamWeather(): Promise<ScamWeather> {
  const res = await fetch(`${API_BASE}/community/weather`);
  return handleResponse<ScamWeather>(res);
}

export async function redeemGiftCard(payload: {
  user_id: string;
  brand: string;
  points_cost: number;
}) {
  const res = await fetch(`${API_BASE}/community/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{
    redemption_id: number;
    brand: string;
    points_spent: number;
    voucher_value_inr: number;
    mock_code: string;
    remaining_kavach_points: number;
    is_mock: boolean;
  }>(res);
}

export async function getUserRedemptions(userId: string) {
  const res = await fetch(`${API_BASE}/community/redemptions/${encodeURIComponent(userId)}`);
  return handleResponse<{
    redemptions: {
      id: number;
      brand: string;
      points_spent: number;
      voucher_value_inr: number;
      mock_code: string;
      created_at: string;
    }[];
  }>(res);
}

export async function addDemoPoints(userId: string, points = 100) {
  const res = await fetch(`${API_BASE}/community/demo/add-points`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId, points }),
  });
  return handleResponse<{ user_id: string; kavach_points: number; added: number }>(res);
}

export async function loginUser(payload: { mobile: string; password: string }) {
  const res = await fetch(`${API_BASE}/community/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ user_id: string; display_name: string; mobile: string }>(res);
}

export async function registerUser(payload: {
  mobile: string;
  password: string;
  display_name: string;
}) {
  const res = await fetch(`${API_BASE}/community/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ user_id: string; display_name: string; mobile: string }>(res);
}

export async function triggerEmergencyAlert(payload: {
  user_id: string;
  claims_authority: boolean;
  forces_secrecy_or_stay: boolean;
  demands_money_otp_screen: boolean;
}) {
  const res = await fetch(`${API_BASE}/emergency/alert`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{
    alert_id: number;
    guardian_name: string;
    guardian_phone: string;
    whatsapp_preview: string;
    sms_preview: string;
  }>(res);
}

export async function updateGuardian(payload: {
  user_id: string;
  guardian_name: string;
  guardian_phone: string;
}) {
  const res = await fetch(`${API_BASE}/emergency/guardian`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ user_id: string; guardian_name: string; guardian_phone: string }>(res);
}

export async function getDailyQuiz(userId: string) {
  const res = await fetch(`${API_BASE}/quiz/daily?user_id=${encodeURIComponent(userId)}`);
  return handleResponse<{
    quiz_date: string;
    already_completed: boolean;
    previous_score: number | null;
    questions: QuizQuestion[];
  }>(res);
}

export async function submitDailyQuiz(payload: {
  user_id: string;
  answers: { question_id: string; selected_index: number }[];
}) {
  const res = await fetch(`${API_BASE}/quiz/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{
    score: number;
    total: number;
    points_awarded: number;
    total_kavach_points: number;
    details: {
      question_id: string;
      correct: boolean;
      correct_index: number;
      explanation_en: string;
      explanation_hi: string;
    }[];
    message_en: string;
    message_hi: string;
  }>(res);
}

export async function sendDrillTurn(payload: {
  user_id: string;
  scenario: string;
  user_message: string;
  turn_index: number;
  lang: string;
}) {
  const res = await fetch(`${API_BASE}/quiz/drill`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{
    reply_en: string;
    reply_hi: string;
    spotted_red_flag: boolean;
    drill_complete: boolean;
    mode: string;
  }>(res);
}
