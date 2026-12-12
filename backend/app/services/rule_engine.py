import re
from dataclasses import dataclass, field


SUSPICIOUS_TLDS = (
    ".xyz", ".top", ".tk", ".ml", ".ga", ".cf", ".gq",
    ".buzz", ".click", ".loan", ".win", ".icu", ".vip", ".work",
)

URL_SHORTENERS = ("bit.ly", "tinyurl.com", "rb.gy", "is.gd", "cutt.ly", "t.co", "shorturl.at")

PERSONAL_UPI_HANDLES = (
    "@okaxis", "@okicici", "@oksbi", "@okhdfcbank",
    "@ybl", "@ibl", "@axl", "@paytm", "@apl", "@upi", "@ikwik",
)

ELECTRICITY_KEYWORDS = (
    "electricity", "bijli", "power cut", "disconnect", "disconnection",
    "meter", "bill update", "light cut", "eb bill", "mseb", "bescom", "tata power",
    "बिजली", "मीटर", "कनेक्शन", "कट जाएगी", "बिल अपडेट",
)

KYC_KEYWORDS = (
    "kyc", "pan card", "aadhaar", "aadhar", "account block", "account suspend",
    "debit card block", "yono", "netbanking", "re-kyc", "update kyc",
    "केवाईसी", "खाता बंद", "बैंक खाता", "पैन कार्ड", "आधार",
)

DIGITAL_ARREST_KEYWORDS = (
    "digital arrest", "cbi", "ncb", "narcotics", "enforcement directorate",
    " ed ", "money laundering", "arrest warrant", "supreme court", "police",
    "trai", "sim block", "cyber cell", "ips officer",
    "डिजिटल अरेस्ट", "पुलिस", "गिरफ्तारी", "वारंट", "सीबीआई",
)

CUSTOMS_KEYWORDS = (
    "customs", "parcel", "fedex", "dhl", "courier", "seized", "illegal items",
    "drugs", "passport", "airport",
    "कस्टम", "पार्सल", "कूरियर", "ज़ब्त",
)

URGENCY_KEYWORDS = (
    "urgent", "immediately", "today", "within 2 hours", "tonight", "last warning",
    "final notice", "blocked", "suspended", "legal action", "arrest", "turant", "abhi",
    "तुरंत", "अभी", "आज रात", "आखिरी चेतावनी", "बंद हो",
)

TASK_JOB_KEYWORDS = (
    "remote task", "rating hotels", "rate hotels", "earn daily", "daily income",
    "part-time", "part time", "youtube like", "telegram task", "registration fee",
    "ghar baithe", "घर बैठे", "रोज़ कमाएं",
)


@dataclass
class RuleCheckResult:
    score: int = 0
    matched_rules: list[str] = field(default_factory=list)
    risky_phrases: list[str] = field(default_factory=list)
    red_flags_en: list[str] = field(default_factory=list)
    red_flags_hi: list[str] = field(default_factory=list)
    suggested_category: str = "other"
    financial_or_threat_detected: bool = False


def _keyword_pattern(kw: str) -> re.Pattern[str]:
    clean = kw.strip()
    return re.compile(rf"(?<!\w){re.escape(clean)}(?!\w)", re.IGNORECASE)


def _has_any_keyword(text: str, keywords: tuple[str, ...]) -> bool:
    return any(_keyword_pattern(kw).search(text) is not None for kw in keywords)


def _collect_phrases(text: str, keywords: tuple[str, ...]) -> list[str]:
    found: list[str] = []
    for kw in keywords:
        match = _keyword_pattern(kw).search(text)
        if match:
            found.append(match.group(0))
    return found


def run_deterministic_rules(
    text: str,
    urls: list[str],
    upi_ids: list[str],
    qr_is_upi: bool = False,
) -> RuleCheckResult:
    result = RuleCheckResult()
    lower = text.lower()

    has_urgency = _has_any_keyword(text, URGENCY_KEYWORDS)
    all_phrases: list[str] = []
    for kw_group in (
        DIGITAL_ARREST_KEYWORDS,
        CUSTOMS_KEYWORDS,
        ELECTRICITY_KEYWORDS,
        KYC_KEYWORDS,
        TASK_JOB_KEYWORDS,
        URGENCY_KEYWORDS,
    ):
        all_phrases.extend(_collect_phrases(text, kw_group))
    for u in urls:
        if any(tld in u for tld in SUSPICIOUS_TLDS) or any(short in u for short in URL_SHORTENERS) or ".apk" in u:
            all_phrases.append(u)
    for u in upi_ids:
        if any(u.endswith(h) for h in PERSONAL_UPI_HANDLES):
            all_phrases.append(u)
    # Deduplicate preserving order
    seen_p = set()
    for p in all_phrases:
        pl = p.lower()
        if pl not in seen_p:
            seen_p.add(pl)
            result.risky_phrases.append(p)

    # 1. Digital Arrest / Authority Impersonation
    if _has_any_keyword(text, DIGITAL_ARREST_KEYWORDS):
        result.score += 45
        result.matched_rules.append("digital_arrest_impersonation")
        result.suggested_category = "digital_arrest"
        result.financial_or_threat_detected = True
        result.red_flags_en.append(
            "Claims to be Police/CBI/Customs/TRAI or threatens 'Digital Arrest' — Indian law has no Digital Arrest."
        )
        result.red_flags_hi.append(
            "पुलिस/CBI/कस्टम/TRAI बनकर डराया जा रहा है या 'डिजिटल अरेस्ट' की धमकी दी जा रही है — भारतीय कानून में ऐसा कुछ नहीं होता।"
        )

    # 1b. Remote Task / Fake Job Scam
    if _has_any_keyword(text, TASK_JOB_KEYWORDS):
        result.score += 35
        result.matched_rules.append("task_job_scam")
        if result.suggested_category == "other":
            result.suggested_category = "task_job_scam"
        result.financial_or_threat_detected = True
        result.red_flags_en.append(
            "Promises easy daily income for simple online tasks (like rating hotels or liking videos) — a classic prepaid task scam."
        )
        result.red_flags_hi.append(
            "होटल रेटिंग या वीडियो लाइक जैसे आसान काम के बदले रोज़ाना कमाई का लालच दिया जा रहा है — यह आम 'टास्क स्कैम' का तरीका है।"
        )

    # 2. Customs / Courier Parcel Scam
    if any(kw in lower for kw in CUSTOMS_KEYWORDS):
        result.score += 35
        result.matched_rules.append("customs_parcel_scam")
        if result.suggested_category == "other":
            result.suggested_category = "customs_parcel"
        result.financial_or_threat_detected = True
        result.red_flags_en.append(
            "Mentions a seized courier/customs parcel — a classic Indian extortion script."
        )
        result.red_flags_hi.append(
            "कूरियर या कस्टम पार्सल ज़ब्त होने की बात कही गई है — यह एक आम ठगी का तरीका है।"
        )

    # 3. Electricity Disconnection Scam
    if any(kw in lower for kw in ELECTRICITY_KEYWORDS):
        result.score += 35
        result.matched_rules.append("electricity_disconnection")
        if result.suggested_category == "other":
            result.suggested_category = "electricity_kyc"
        result.financial_or_threat_detected = True
        result.red_flags_en.append(
            "Threatens urgent electricity disconnection — official DISCOMs never ask you to call personal numbers or install apps."
        )
        result.red_flags_hi.append(
            "बिजली कटने की तुरंत धमकी दी जा रही है — बिजली विभाग कभी पर्सनल नंबर पर कॉल करने या ऐप डाउनलोड करने को नहीं कहता।"
        )

    # 4. KYC Block Scam
    if any(kw in lower for kw in KYC_KEYWORDS):
        result.score += 30
        result.matched_rules.append("kyc_block_urgency")
        if result.suggested_category == "other":
            result.suggested_category = "electricity_kyc"
        result.financial_or_threat_detected = True
        result.red_flags_en.append(
            "Uses KYC expiry or bank account blocking fear to rush you into clicking links or sharing OTPs."
        )
        result.red_flags_hi.append(
            "KYC बंद होने या बैंक खाता ब्लॉक होने का डर दिखाकर लिंक पर क्लिक या OTP मांगने की कोशिश की जा रही है।"
        )

    # 5. APK Malware Link
    if ".apk" in lower or "download apk" in lower or any(".apk" in u for u in urls):
        result.score += 50
        result.matched_rules.append("apk_malware_link")
        result.suggested_category = "apk_malware"
        result.financial_or_threat_detected = True
        result.red_flags_en.append(
            "Contains an Android APK download link — installing APKs from WhatsApp/SMS can steal banking OTPs and money."
        )
        result.red_flags_hi.append(
            "इसमें APK ऐप डाउनलोड करने का लिंक है — WhatsApp/SMS से आए APK इंस्टॉल करने से आपके बैंक और OTP चोरी हो सकते हैं।"
        )

    # 6. Suspicious Domain Extensions or Shorteners
    suspicious_urls = [
        u for u in urls
        if any(tld in u for tld in SUSPICIOUS_TLDS) or any(short in u for short in URL_SHORTENERS)
    ]
    if suspicious_urls:
        result.score += 25
        result.matched_rules.append("suspicious_domain_or_shortener")
        result.red_flags_en.append(
            f"Uses a high-risk or shortened web link ({suspicious_urls[0]}) instead of an official .gov.in or verified bank domain."
        )
        result.red_flags_hi.append(
            f"आधिकारिक वेबसाइट के बजाय संदिग्ध या छोटा लिंक ({suspicious_urls[0]}) इस्तेमाल किया गया है।"
        )

    # 7. Personal UPI Handle in Urgent Payment Request / QR
    personal_upis = [u for u in upi_ids if any(u.endswith(h) for h in PERSONAL_UPI_HANDLES)]
    if personal_upis and (has_urgency or result.score > 0 or qr_is_upi):
        result.score += 30
        result.matched_rules.append("personal_upi_in_urgent_request")
        if result.suggested_category == "other":
            result.suggested_category = "upi_qr_fraud"
        result.financial_or_threat_detected = True
        result.red_flags_en.append(
            f"Requests urgent payment to a personal UPI handle ({personal_upis[0]}) — government/banks never collect fines via personal UPI."
        )
        result.red_flags_hi.append(
            f"एक पर्सनल UPI आईडी ({personal_upis[0]}) पर तुरंत पैसे भेजने को कहा जा रहा है — सरकारी विभाग या बैंक कभी पर्सनल UPI पर पैसे नहीं लेते।"
        )

    # 8. Generic Urgency / Screen Sharing / OTP demand
    if any(kw in lower for kw in ("anydesk", "teamviewer", "quicksupport", "screen share", "otp")):
        result.score += 30
        result.matched_rules.append("otp_or_screenshare_demand")
        result.financial_or_threat_detected = True
        result.red_flags_en.append(
            "Asks for OTP or screen-sharing apps (AnyDesk/TeamViewer) — never share these with anyone."
        )
        result.red_flags_hi.append(
            "OTP या स्क्रीन-शेयरिंग ऐप (AnyDesk/TeamViewer) मांगी जा रही है — इसे किसी के साथ साझा न करें।"
        )
    elif has_urgency and result.score == 0:
        result.score += 15
        result.matched_rules.append("artificial_urgency")
        result.red_flags_en.append(
            "Creates artificial urgency ('immediately', 'last warning') to stop you from verifying."
        )
        result.red_flags_hi.append(
            "जल्दबाज़ी और डर का माहौल बनाया जा रहा है ताकि आप जांच किए बिना कदम उठा लें।"
        )

    return result
