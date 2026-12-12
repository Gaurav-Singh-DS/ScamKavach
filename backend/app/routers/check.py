import os
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.schemas import (
    ExtractedEntities,
    PIIRedactionSummary,
    QRPayloadInfo,
    ScamCheckResponse,
)
from app.services.ai_analyzer import analyze_with_ai_or_fallback
from app.services.community_service import compute_content_hash, find_community_matches
from app.services.ocr_qr import extract_from_image_and_delete
from app.services.pii_masker import extract_entities, mask_pii
from app.services.rule_engine import run_deterministic_rules

router = APIRouter(prefix="/api", tags=["check"])


@router.post("/check", response_model=ScamCheckResponse)
async def check_scam(
    text: str = Form(default=""),
    url: str = Form(default=""),
    upi_id: str = Form(default=""),
    image: Optional[UploadFile] = File(default=None),
    db: Session = Depends(get_db),
):
    qr_info: Optional[QRPayloadInfo] = None
    ocr_raw_text = ""

    if image is not None and image.filename:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        ext = os.path.splitext(image.filename)[1] or ".png"
        tmp_path = settings.UPLOAD_DIR / f"{uuid.uuid4().hex}{ext}"
        content = await image.read()
        with open(tmp_path, "wb") as f:
            f.write(content)

        extracted = extract_from_image_and_delete(str(tmp_path))
        if extracted.qr_raw:
            qr_info = QRPayloadInfo(
                raw=extracted.qr_raw,
                is_upi=extracted.is_upi_qr,
                payee_vpa=extracted.payee_vpa,
                payee_name=extracted.payee_name,
                amount=extracted.amount,
                note=extracted.note,
            )
            if extracted.payee_vpa and not upi_id:
                upi_id = extracted.payee_vpa
        ocr_raw_text = extracted.ocr_text

    combined_parts = [p.strip() for p in [text, url, upi_id, ocr_raw_text] if p and p.strip()]
    if qr_info and qr_info.raw:
        combined_parts.append(qr_info.raw)

    if not combined_parts:
        raise HTTPException(
            status_code=400,
            detail="Please provide text, a URL, a UPI ID, or upload an image/QR code.",
        )

    combined_raw = "\n".join(combined_parts)

    # 1. Extract entities for community matching (normalized)
    entities = extract_entities(combined_raw, extra_url=url, extra_upi=upi_id)

    # 2. Mask PII before sending anything to the AI model
    mask_res = mask_pii(combined_raw)
    ocr_masked = mask_pii(ocr_raw_text).masked_text if ocr_raw_text else None

    # 3. Deterministic rule checks
    rule_res = run_deterministic_rules(
        text=combined_raw,
        urls=entities["urls"],
        upi_ids=entities["upi_ids"],
        qr_is_upi=bool(qr_info and qr_info.is_upi),
    )

    # 4. Community reports lookup
    community_matches = find_community_matches(
        db=db,
        phones=entities["phones"],
        upi_ids=entities["upi_ids"],
        urls=entities["urls"],
    )

    # 5. Prompt-injection-hardened AI analysis or deterministic fallback
    analysis = analyze_with_ai_or_fallback(
        masked_text=mask_res.masked_text,
        rule_result=rule_res,
        community_matches=community_matches,
    )

    content_hash = compute_content_hash(combined_raw)

    return ScamCheckResponse(
        verdict=analysis["verdict"],
        confidence=analysis["confidence"],
        red_flags_en=analysis["red_flags_en"],
        red_flags_hi=analysis["red_flags_hi"],
        risky_phrases=analysis.get("risky_phrases", []),
        next_step_en=analysis["next_step_en"],
        next_step_hi=analysis["next_step_hi"],
        helpline_highlighted=analysis["helpline_highlighted"],
        extracted_entities=ExtractedEntities(
            phones=entities["phones"],
            upi_ids=entities["upi_ids"],
            urls=entities["urls"],
            category_tags=[rule_res.suggested_category],
        ),
        community_matches=community_matches,
        pii_redacted=PIIRedactionSummary(
            phones_masked=mask_res.phones_masked,
            otps_masked=mask_res.otps_masked,
            accounts_masked=mask_res.accounts_masked,
        ),
        masked_text_preview=mask_res.masked_text[:400],
        qr_payload=qr_info,
        ocr_text_masked=ocr_masked,
        analysis_mode=analysis["analysis_mode"],
        content_hash=content_hash,
        suggested_category=rule_res.suggested_category,
    )
