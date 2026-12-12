export type VerdictType = 'High Risk' | 'Suspicious' | 'No Known Warning Signs';

export interface ExtractedEntities {
  phones: string[];
  upi_ids: string[];
  urls: string[];
  category_tags: string[];
}

export interface CommunityMatchItem {
  campaign_id: number;
  title: string;
  category: string;
  status: string;
  public_label: string;
  report_count: number;
  matched_entities: string[];
}

export interface PIIRedactionSummary {
  phones_masked: number;
  otps_masked: number;
  accounts_masked: number;
}

export interface QRPayloadInfo {
  raw: string;
  is_upi: boolean;
  payee_vpa?: string | null;
  payee_name?: string | null;
  amount?: string | null;
  note?: string | null;
}

export interface ScamCheckResponse {
  verdict: VerdictType;
  confidence: string;
  red_flags_en: string[];
  red_flags_hi: string[];
  risky_phrases: string[];
  next_step_en: string;
  next_step_hi: string;
  helpline_highlighted: boolean;
  extracted_entities: ExtractedEntities;
  community_matches: CommunityMatchItem[];
  pii_redacted: PIIRedactionSummary;
  masked_text_preview: string;
  qr_payload?: QRPayloadInfo | null;
  ocr_text_masked?: string | null;
  analysis_mode: 'ai_enhanced' | 'deterministic_fallback';
  content_hash: string;
  suggested_category: string;
}

export interface BadgeItem {
  id: string;
  name_en: string;
  name_hi: string;
}

export interface UserProfile {
  user_id: string;
  display_name: string;
  kavach_points: number;
  pending_points: number;
  guardian_name: string;
  guardian_phone: string;
  level: string;
  next_level_points: number;
  badges: BadgeItem[];
}

export interface CommunityReportResponse {
  report_id: number;
  campaign_id: number;
  campaign_status: string;
  public_label: string;
  pending_points_awarded: number;
  confirmed_bonus_awarded: number;
  total_kavach_points: number;
  total_pending_points: number;
  message_en: string;
  message_hi: string;
}

export interface CampaignSummary {
  id: number;
  title: string;
  category: string;
  status: string;
  public_label: string;
  report_count: number;
  moderator_approved: boolean;
  is_sample: boolean;
  entities: string[];
}

export interface GraphNode {
  id: string;
  label: string;
  type: 'campaign' | 'report' | 'phone' | 'upi' | 'url';
  campaign_id?: number;
  status?: string;
  public_label?: string;
  summary?: string;
  x?: number;
  y?: number;
}

export interface GraphLink {
  source: string | GraphNode;
  target: string | GraphNode;
  relation: string;
}

export interface CampaignGraphData {
  nodes: GraphNode[];
  links: GraphLink[];
  campaigns: CampaignSummary[];
}

export interface ModeratorQueueItem {
  id: number;
  title: string;
  category: string;
  status: string;
  report_count: number;
  entities: string[];
}

export interface ScamWeather {
  source_note: string;
  alert_level: string;
  top_pattern_title: string;
  top_pattern_category: string;
  confirmed_clusters: number;
  confirmed_reports_count: number;
  forecast_en: string;
  forecast_hi: string;
}

export interface QuizQuestion {
  id: string;
  question_en: string;
  question_hi: string;
  options_en: string[];
  options_hi: string[];
}
