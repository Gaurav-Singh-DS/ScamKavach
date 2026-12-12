import re
from dataclasses import dataclass
from urllib.parse import urlparse


# Indian 10-digit mobile numbers starting with 6-9, optional +91 / 91 / 0 prefix and separators
INDIAN_PHONE_REGEX = re.compile(
    r"(?<!\d)(?:\+?91[\s\-]?|0)?([6-9]\d{4}[\s\-]?\d{5})(?!\d)"
)

# Bank account numbers: 9 to 18 consecutive digits (excluding 10-digit mobile numbers already matched)
BANK_ACCOUNT_REGEX = re.compile(r"(?<!\d)\d{9,18}(?!\d)")

# 4-to-6-digit OTPs (explicit OTP/PIN/code context OR standalone 4-6 digit numbers)
OTP_CONTEXT_REGEX = re.compile(
    r"(?i)\b(otp|one[\s\-]?time[\s\-]?password|pin|code|passcode|verification[\s\-]?code)\b([^\d\n]{0,20})(\d{4,6})\b"
)
STANDALONE_OTP_REGEX = re.compile(r"(?<!\d)\d{4,6}(?!\d)")

# UPI IDs (e.g. name@okaxis, 9876543210@ybl)
UPI_ID_REGEX = re.compile(
    r"\b([a-zA-Z0-9._\-]{2,64}@[a-zA-Z0-9]{2,32})\b"
)

# URLs (http/https or bare domain-like paths with common TLDs)
URL_REGEX = re.compile(
    r"(?i)\b((?:https?://)?(?:www\.)?[a-z0-9\-]+(?:\.[a-z0-9\-]+)+\b(?:/[^\s<>\"']*)?)"
)


@dataclass
class MaskResult:
    masked_text: str
    phones_masked: int
    otps_masked: int
    accounts_masked: int


def normalize_phone(raw: str) -> str:
    digits = re.sub(r"\D", "", raw)
    if len(digits) > 10 and digits.startswith("91"):
        digits = digits[-10:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    return digits


def extract_entities(text: str, extra_url: str = "", extra_upi: str = "") -> dict[str, list[str]]:
    combined = "\n".join(part for part in [text, extra_url, extra_upi] if part).strip()

    phones: set[str] = set()
    for match in INDIAN_PHONE_REGEX.finditer(combined):
        norm = normalize_phone(match.group(1))
        if len(norm) == 10:
            phones.add(norm)

    upi_ids: set[str] = set()
    for match in UPI_ID_REGEX.finditer(combined):
        candidate = match.group(1).lower()
        # Exclude common email providers so regular emails aren't mistaken for UPI IDs
        domain_part = candidate.split("@", 1)[1]
        if domain_part not in {"gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com"}:
            upi_ids.add(candidate)

    urls: set[str] = set()
    for match in URL_REGEX.finditer(combined):
        raw_url = match.group(1).strip().rstrip(".,;)")
        # Skip if it's actually part of a UPI ID or email
        if "@" in raw_url:
            continue
        parsed = urlparse(raw_url if raw_url.startswith(("http://", "https://")) else f"http://{raw_url}")
        host = (parsed.netloc or "").lower()
        if "." in host and len(host) >= 4:
            # Keep full normalized URL (or host + path)
            clean = raw_url.lower()
            urls.add(clean)

    return {
        "phones": sorted(phones),
        "upi_ids": sorted(upi_ids),
        "urls": sorted(urls),
    }


def mask_pii(text: str) -> MaskResult:
    if not text:
        return MaskResult(masked_text="", phones_masked=0, otps_masked=0, accounts_masked=0)

    masked = text
    phones_masked = 0
    otps_masked = 0
    accounts_masked = 0

    # 1. Redact explicit OTP / PIN / verification code contexts first
    def _otp_ctx_sub(m: re.Match) -> str:
        nonlocal otps_masked
        otps_masked += 1
        return f"{m.group(1)}{m.group(2)}[OTP_REDACTED]"

    masked = OTP_CONTEXT_REGEX.sub(_otp_ctx_sub, masked)

    # 2. Redact Indian 10-digit phone numbers (before bank accounts so 10-digit mobiles aren't miscounted)
    def _phone_sub(m: re.Match) -> str:
        nonlocal phones_masked
        phones_masked += 1
        return "[PHONE_REDACTED]"

    masked = INDIAN_PHONE_REGEX.sub(_phone_sub, masked)

    # 3. Redact bank account numbers (9-18 digits)
    def _acct_sub(m: re.Match) -> str:
        nonlocal accounts_masked
        accounts_masked += 1
        return "[ACCOUNT_REDACTED]"

    masked = BANK_ACCOUNT_REGEX.sub(_acct_sub, masked)

    # 4. Redact remaining standalone 4-to-6-digit OTPs (skipping years like 2024-2029 or 1930 helpline)
    def _standalone_otp_sub(m: re.Match) -> str:
        nonlocal otps_masked
        val = m.group(0)
        if val in {"1930", "112", "100", "2024", "2025", "2026", "2027", "2028", "2029"}:
            return val
        otps_masked += 1
        return "[OTP_REDACTED]"

    masked = STANDALONE_OTP_REGEX.sub(_standalone_otp_sub, masked)

    return MaskResult(
        masked_text=masked,
        phones_masked=phones_masked,
        otps_masked=otps_masked,
        accounts_masked=accounts_masked,
    )
