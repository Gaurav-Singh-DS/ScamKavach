import logging
import os
from dataclasses import dataclass
from typing import Optional
from urllib.parse import parse_qs, urlparse

import cv2

logger = logging.getLogger(__name__)

_ocr_reader = None


def _get_ocr_reader():
    global _ocr_reader
    if _ocr_reader is None:
        import easyocr
        _ocr_reader = easyocr.Reader(["en", "hi"], gpu=False, verbose=False)
    return _ocr_reader


@dataclass
class ImageExtractionResult:
    qr_raw: Optional[str] = None
    is_upi_qr: bool = False
    payee_vpa: Optional[str] = None
    payee_name: Optional[str] = None
    amount: Optional[str] = None
    note: Optional[str] = None
    ocr_text: str = ""


def parse_upi_qr(payload: str) -> dict:
    info = {
        "is_upi": False,
        "payee_vpa": None,
        "payee_name": None,
        "amount": None,
        "note": None,
    }
    if payload.lower().startswith("upi://pay"):
        info["is_upi"] = True
        parsed = urlparse(payload)
        qs = parse_qs(parsed.query)
        info["payee_vpa"] = qs.get("pa", [None])[0]
        info["payee_name"] = qs.get("pn", [None])[0]
        info["amount"] = qs.get("am", [None])[0]
        info["note"] = qs.get("tn", [None])[0]
    return info


def extract_from_image_and_delete(file_path: str) -> ImageExtractionResult:
    """Decode QR via OpenCV QRCodeDetector and extract OCR text via EasyOCR, then delete file."""
    result = ImageExtractionResult()
    try:
        img = cv2.imread(file_path)
        if img is None:
            logger.warning("Could not read uploaded image with OpenCV: %s", file_path)
            return result

        # 1. QR Code Detection with OpenCV
        detector = cv2.QRCodeDetector()
        qr_data, _, _ = detector.detectAndDecode(img)
        if qr_data:
            result.qr_raw = qr_data.strip()
            upi_info = parse_upi_qr(result.qr_raw)
            result.is_upi_qr = upi_info["is_upi"]
            result.payee_vpa = upi_info["payee_vpa"]
            result.payee_name = upi_info["payee_name"]
            result.amount = upi_info["amount"]
            result.note = upi_info["note"]

        # 2. OCR Text Extraction with EasyOCR
        try:
            reader = _get_ocr_reader()
            lines = reader.readtext(img, detail=0)
            if lines:
                result.ocr_text = "\n".join(str(line).strip() for line in lines if str(line).strip())
        except Exception as exc:
            logger.warning("EasyOCR extraction skipped/failed: %s", exc)

        return result
    finally:
        # Immediately delete the uploaded image file
        try:
            if os.path.exists(file_path):
                os.remove(file_path)
        except OSError as exc:
            logger.error("Failed to delete uploaded image %s: %s", file_path, exc)
