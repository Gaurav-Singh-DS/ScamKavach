from typing import Literal, Optional
from pydantic import BaseModel, Field


VerdictType = Literal["High Risk", "Suspicious", "No Known Warning Signs"]


class ExtractedEntities(BaseModel):
    phones: list[str] = []
    upi_ids: list[str] = []
    urls: list[str] = []
    category_tags: list[str] = []


class PIIRedactionSummary(BaseModel):
    phones_masked: int = 0
    otps_masked: int = 0
    accounts_masked: int = 0


class QRPayloadInfo(BaseModel):
    raw: str
    is_upi: bool = False
    payee_vpa: Optional[str] = None
    payee_name: Optional[str] = None
    amount: Optional[str] = None
    note: Optional[str] = None


class CommunityMatchItem(BaseModel):
    campaign_id: int
    title: str
    category: str
    status: str
    public_label: str = "Community Reported Pattern"
    report_count: int
    matched_entities: list[str]


class ScamCheckResponse(BaseModel):
    verdict: VerdictType
    confidence: str
    red_flags_en: list[str]
    red_flags_hi: list[str]
    risky_phrases: list[str] = []
    next_step_en: str
    next_step_hi: str
    helpline_highlighted: bool
    extracted_entities: ExtractedEntities
    community_matches: list[CommunityMatchItem]
    pii_redacted: PIIRedactionSummary
    masked_text_preview: str
    qr_payload: Optional[QRPayloadInfo] = None
    ocr_text_masked: Optional[str] = None
    analysis_mode: Literal["ai_enhanced", "deterministic_fallback"]
    content_hash: str
    suggested_category: str


class CommunityReportRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=64)
    content_hash: str = Field(..., min_length=16, max_length=64)
    masked_summary: str = Field(..., min_length=3, max_length=1000)
    category: str = Field(default="other", max_length=64)
    verdict: str = Field(default="Suspicious", max_length=64)
    phones: list[str] = []
    upi_ids: list[str] = []
    urls: list[str] = []


class CommunityReportResponse(BaseModel):
    report_id: int
    campaign_id: int
    campaign_status: str
    public_label: str
    pending_points_awarded: int
    confirmed_bonus_awarded: int
    total_kavach_points: int
    total_pending_points: int
    message_en: str
    message_hi: str


class AppealRequest(BaseModel):
    campaign_id: Optional[int] = None
    entity_value: str = Field(..., min_length=2, max_length=255)
    requester_name: str = Field(..., min_length=2, max_length=120)
    requester_contact: str = Field(..., min_length=3, max_length=120)
    reason: str = Field(..., min_length=10, max_length=2000)


class AppealResponse(BaseModel):
    appeal_id: int
    status: str
    message_en: str
    message_hi: str


class EmergencyAlertRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=64)
    claims_authority: bool = False
    forces_secrecy_or_stay: bool = False
    demands_money_otp_screen: bool = False


class EmergencyAlertResponse(BaseModel):
    alert_id: int
    guardian_name: str
    guardian_phone: str
    whatsapp_preview: str
    sms_preview: str


class GuardianUpdateRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=64)
    guardian_name: str = Field(..., min_length=1, max_length=100)
    guardian_phone: str = Field(..., min_length=5, max_length=32)


class QuizAnswerItem(BaseModel):
    question_id: str
    selected_index: int


class QuizSubmitRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=64)
    answers: list[QuizAnswerItem]
