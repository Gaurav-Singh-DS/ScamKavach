from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import QuizAttempt
from app.schemas import QuizSubmitRequest
from app.services.ai_analyzer import generate_drill_reply
from app.services.community_service import get_or_create_user

router = APIRouter(prefix="/api/quiz", tags=["quiz"])

DAILY_QUESTIONS = [
    {
        "id": "q1",
        "question_en": "A caller on WhatsApp video wearing a police uniform says your Aadhaar is linked to money laundering and puts you under 'Digital Arrest' for 3 hours. What is the truth?",
        "question_hi": "WhatsApp वीडियो कॉल पर पुलिस की वर्दी पहने एक व्यक्ति कहता है कि आपका आधार मनी लॉन्ड्रिंग से जुड़ा है और आपको 3 घंटे के लिए 'डिजिटल अरेस्ट' किया जाता है। सच क्या है?",
        "options_en": [
            "Pay a security deposit via UPI to avoid jail",
            "Stay on the video call without telling family",
            "'Digital Arrest' does not exist under Indian law — hang up & call 1930",
        ],
        "options_hi": [
            "जेल से बचने के लिए UPI से सिक्योरिटी जमा करें",
            "परिवार को बताए बिना वीडियो कॉल पर बने रहें",
            "भारतीय कानून में 'डिजिटल अरेस्ट' जैसा कुछ नहीं होता — कॉल काटें और 1930 पर कॉल करें",
        ],
        "correct_index": 2,
        "explanation_en": "Police, CBI, or RBI never conduct arrests or interrogations over WhatsApp/Skype video calls.",
        "explanation_hi": "पुलिस, CBI या RBI कभी भी WhatsApp/Skype वीडियो कॉल पर गिरफ्तारी या पूछताछ नहीं करते।",
    },
    {
        "id": "q2",
        "question_en": "You get an SMS: 'Your electricity will be disconnected at 9:30 PM tonight. Call 98XXXX1234 and install ElectricityUpdate.apk'. What should you do?",
        "question_hi": "आपको SMS आता है: 'आज रात 9:30 बजे आपकी बिजली काट दी जाएगी। 98XXXX1234 पर कॉल करें और ElectricityUpdate.apk इंस्टॉल करें'। आपको क्या करना चाहिए?",
        "options_en": [
            "Delete the SMS — never install .apk files or call unknown mobile numbers",
            "Install the APK quickly so power stays on",
            "Share your debit card OTP with the caller",
        ],
        "options_hi": [
            "SMS डिलीट करें — कभी भी .apk फ़ाइल इंस्टॉल न करें और न ही अनजान नंबर पर कॉल करें",
            "बिजली चालू रखने के लिए तुरंत APK इंस्टॉल करें",
            "कॉल करने वाले को अपने डेबिट कार्ड का OTP बताएं",
        ],
        "correct_index": 0,
        "explanation_en": "APK files from SMS/WhatsApp steal banking OTPs and give scammers remote access to your phone.",
        "explanation_hi": "SMS/WhatsApp से आई APK फ़ाइलें आपके बैंक OTP चुरा लेती हैं और फोन का कंट्रोल ठगों को दे देती हैं।",
    },
    {
        "id": "q3",
        "question_en": "Someone buying your sofa on OLX sends a UPI QR code and says 'Scan this and enter your UPI PIN to RECEIVE ₹5,000'. Is that how UPI works?",
        "question_hi": "OLX पर आपका सोफा खरीदने वाला व्यक्ति एक UPI QR कोड भेजकर कहता है '₹5,000 पाने के लिए इसे स्कैन करें और अपना UPI PIN डालें'। क्या UPI ऐसे काम करता है?",
        "options_en": [
            "Yes, entering UPI PIN is required to receive money",
            "No! Entering your UPI PIN always SENDS money, never receives it",
            "Only if the amount is below ₹10,000",
        ],
        "options_hi": [
            "हाँ, पैसे पाने के लिए भी UPI PIN डालना पड़ता है",
            "नहीं! UPI PIN डालने से हमेशा पैसे कटते हैं, कभी आते नहीं हैं",
            "सिर्फ़ ₹10,000 से कम की रकम होने पर",
        ],
        "correct_index": 1,
        "explanation_en": "You NEVER need to scan a QR code or enter your UPI PIN to receive money.",
        "explanation_hi": "पैसे प्राप्त करने के लिए आपको कभी भी QR कोड स्कैन करने या UPI PIN डालने की ज़रूरत नहीं होती।",
    },
]


def _today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


@router.get("/daily")
def get_daily_quiz(user_id: str = "demo_user_a", db: Session = Depends(get_db)):
    today = _today_str()
    attempt = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == user_id, QuizAttempt.quiz_date == today)
        .first()
    )
    safe_questions = [
        {
            "id": q["id"],
            "question_en": q["question_en"],
            "question_hi": q["question_hi"],
            "options_en": q["options_en"],
            "options_hi": q["options_hi"],
        }
        for q in DAILY_QUESTIONS
    ]
    return {
        "quiz_date": today,
        "already_completed": attempt is not None,
        "previous_score": attempt.score if attempt else None,
        "questions": safe_questions,
    }


@router.post("/submit")
def submit_daily_quiz(req: QuizSubmitRequest, db: Session = Depends(get_db)):
    user = get_or_create_user(db, req.user_id)
    today = _today_str()

    existing = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == req.user_id, QuizAttempt.quiz_date == today)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail="You have already completed today's Spot the Scam quiz.",
        )

    answer_map = {a.question_id: a.selected_index for a in req.answers}
    score = 0
    details = []
    for q in DAILY_QUESTIONS:
        selected = answer_map.get(q["id"], -1)
        is_correct = selected == q["correct_index"]
        if is_correct:
            score += 1
        details.append({
            "question_id": q["id"],
            "correct": is_correct,
            "correct_index": q["correct_index"],
            "explanation_en": q["explanation_en"],
            "explanation_hi": q["explanation_hi"],
        })

    points_awarded = 5
    attempt = QuizAttempt(
        user_id=user.id,
        quiz_date=today,
        score=score,
        points_awarded=points_awarded,
    )
    db.add(attempt)
    user.kavach_points += points_awarded
    db.commit()
    db.refresh(user)

    return {
        "score": score,
        "total": len(DAILY_QUESTIONS),
        "points_awarded": points_awarded,
        "total_kavach_points": user.kavach_points,
        "details": details,
        "message_en": f"Quiz complete! You scored {score}/{len(DAILY_QUESTIONS)} and earned +{points_awarded} Kavach Points.",
        "message_hi": f"क्विज़ पूरा हुआ! आपका स्कोर {score}/{len(DAILY_QUESTIONS)} रहा और आपको +{points_awarded} कवच पॉइंट्स मिले।",
    }


class DrillRequest(BaseModel):
    user_id: str = "demo_user_a"
    scenario: str = "electricity_kyc"
    user_message: str
    turn_index: int = 0
    lang: str = "en"


@router.post("/drill")
def scam_drill_turn(req: DrillRequest, db: Session = Depends(get_db)):
    res = generate_drill_reply(
        scenario=req.scenario,
        user_message=req.user_message,
        turn_index=req.turn_index,
        lang=req.lang,
    )
    if res.get("spotted_red_flag"):
        user = get_or_create_user(db, req.user_id)
        user.kavach_points += 5
        db.commit()
    return res
