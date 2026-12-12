# ScamKavach (स्कैम कवच) — AI Scam Defense for India

**ScamKavach** is a mobile-first, bilingual (**English & Hindi**) full-stack AI scam defense web application built for Indian users. It combines deterministic Indian scam-pattern rules, local QR/OCR extraction with immediate image deletion, PII redaction before LLM calls, prompt-injection-hardened AI analysis, an emergency "Digital Arrest" call circuit breaker, a community-confirmed scam campaign graph, and a daily micro-quiz.

---

## Key Features

### 1. Multi-Modal Scam Checker (`POST /api/check`)
- **Multi-modal inputs**: Accepts pasted SMS/WhatsApp text, suspicious URLs, UPI IDs, and uploaded screenshots or UPI QR code images.
- **Local QR & OCR Processing**:
  - Decodes QR payloads (including `upi://pay?...` VPA, payee name, amount, and note) locally using OpenCV's `QRCodeDetector`.
  - Extracts text from uploaded screenshots locally using EasyOCR (`en` + `hi`).
  - **Zero retention of uploaded images**: Uploaded files are immediately deleted inside a `finally` block right after extraction.
- **PII Masking Before AI**:
  - Automatically redacts Indian 10-digit phone numbers (`+91`/`91`/`0` prefixes), 4-to-6-digit OTPs/PINs, and 9-to-18-digit bank account numbers before sending any content to an external LLM.
- **Deterministic Rule Engine**:
  - Detects Indian scam patterns including **Digital Arrest** / authority impersonation (Police, CBI, RBI, Customs, TRAI), **Customs/Courier parcel extortion**, **Electricity disconnection** threats, **KYC block** urgency, **`.apk` malware links**, suspicious TLDs/URL shorteners, and **personal UPI handles** in urgent payment requests.
- **Prompt-Injection-Hardened AI + Deterministic Fallback**:
  - Wraps untrusted user/OCR text inside `<UNTRUSTED_CONTENT>...</UNTRUSTED_CONTENT>` tags and enforces strict JSON output via Pydantic.
  - Deterministic rules and community matches cannot be downgraded by LLM output.
  - Verdicts are strictly **`High Risk`**, **`Suspicious`**, or **`No Known Warning Signs`** (never outputs `"Safe"`).
  - Automatically falls back to **Deterministic Fallback Mode** when no API key is configured or if an API call fails.
  - Highlights the **1930** Cyber Helpline and **`cybercrime.gov.in`** whenever financial loss or threat is detected.
- **Bilingual UI & Read Aloud**:
  - Instant `EN | हिं` language toggle across the entire app.
  - Built-in **Read Aloud** button using the browser's `window.speechSynthesis` (`en-IN` / `hi-IN`).

### 2. "I'm On a Scam Call Right Now" Circuit Breaker
- Prominent red emergency button pinned at the top of the home screen.
- **3-Question Yes/No Triage**:
  1. Caller claims to be Police / CBI / RBI / Customs / TRAI?
  2. Forcing you to stay on the call/video or keep it secret from family?
  3. Demanding money, OTP, bank details, or screen sharing (AnyDesk/TeamViewer)?
- Answering **YES** to any question triggers a full-screen, high-contrast Hindi & English warning stating that **"Digital Arrest" does not exist under Indian law** and instructing the user to **hang up immediately**, with:
  - One-tap dial button for **`1930`** (`tel:1930`).
  - **"Alert Family Guardian"** (`POST /api/emergency/alert`) which logs the emergency alert in SQLite and displays simulated WhatsApp & SMS previews for the user's saved trusted contact (`PUT /api/emergency/guardian`).

### 3. Community Reporting, Kavach Points & Scam Campaign Graph
- **One-Click Community Reporting (`POST /api/community/report`)**:
  - Blocks duplicate submissions from the same user via **SHA-256** content hashing (`user_id` + `content_hash`).
  - Enforces a configurable daily submission cap (`MAX_DAILY_REPORTS`, default `5`).
  - Awards **+2 pending Kavach Points** on initial submission.
- **Automatic Entity Linking & Community Confirmation**:
  - Extracts and normalizes phone numbers, UPI IDs, and URLs into `report_entities` and links reports sharing matching entities into `campaigns`.
  - When at least `COMMUNITY_CONFIRM_THRESHOLD` independent users (default `2`, configurable in `.env`) report matching campaign entities, the campaign is automatically marked **`Community Confirmed`** and **+20 Kavach Points** are awarded to each reporter in the cluster.
- **Interactive 2D Campaign Graph (`GET /api/community/graph`)**:
  - Built with `react-force-graph-2d`, visualizing campaigns, reports, phone numbers, UPI IDs, and URLs.
  - All public entities are strictly labeled **`Community Reported Pattern`** (never `"Proven Fraudulent"`).
  - Includes a working **Request Review / Appeal** modal (`POST /api/community/appeal`).
- **Pre-Seeded Demo Data**:
  - Automatically seeds **6 realistic Indian scam reports forming 2 visible clusters** (*Digital Arrest / Customs Parcel Extortion* and *Electricity Disconnection & APK Malware*) on first startup.

### 4. Daily "Spot the Scam" Micro-Quiz (`GET /api/quiz/daily`, `POST /api/quiz/submit`)
- 3-question interactive bilingual quiz covering Digital Arrest, Electricity `.apk` scams, and UPI QR/PIN scams.
- Tracks one attempt per user per UTC day and awards **+5 Kavach Points** upon completion.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18 + Vite + TypeScript, Tailwind CSS (with Dark Mode), Framer Motion, `react-i18next`, `react-force-graph-2d`, `canvas-confetti`, `lucide-react` |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, Pydantic, `python-dotenv` |
| **Database** | SQLAlchemy ORM with SQLite (`sqlite:///./scamkavach.db`), switchable to PostgreSQL via `DATABASE_URL` |
| **OCR & QR** | OpenCV (`opencv-python-headless` `QRCodeDetector`) + EasyOCR |
| **AI SDK** | Official `openai` Python SDK behind `ai_analyzer.py` (supports `DEMO_MODE=true` offline mocking) |

---

## Project Structure

```text
.
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py                  # Env loading (OpenAI / Gemini / Groq / OpenRouter)
│   │   ├── database.py              # SQLAlchemy engine & SessionLocal
│   │   ├── main.py                  # FastAPI app, CORS, lifespan DB init + seed, /api/health
│   │   ├── models.py                # User, Campaign, ScamReport, ReportEntity, Appeal, EmergencyAlert, QuizAttempt
│   │   ├── schemas.py               # Pydantic request/response models
│   │   ├── seed.py                  # Pre-seeds 6 Indian scam reports into 2 clusters
│   │   ├── routers/
│   │   │   ├── check.py             # POST /api/check
│   │   │   ├── community.py         # /api/community/report, /graph, /appeal, /user/{user_id}
│   │   │   ├── emergency.py         # /api/emergency/alert, /guardian
│   │   │   └── quiz.py              # /api/quiz/daily, /submit
│   │   └── services/
│   │       ├── ai_analyzer.py       # Prompt-injection-hardened LLM call + deterministic fallback
│   │       ├── community_service.py # Deduplication, daily cap, clustering, points, graph builder
│   │       ├── ocr_qr.py            # OpenCV QRCodeDetector + EasyOCR + immediate image cleanup
│   │       ├── pii_masker.py        # Regex entity extraction & PII redaction
│   │       └── rule_engine.py       # Deterministic Indian scam rules
│   └── tests/
│       └── test_api.py              # End-to-end pytest suite
└── frontend/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js               # Proxies /api -> http://127.0.0.1:8000
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── api/client.js
        ├── i18n/translations.js     # English & Hindi translations
        └── components/
            ├── AppealModal.jsx
            ├── BottomNav.jsx
            ├── CampaignGraph.jsx
            ├── DailyQuiz.jsx
            ├── EmergencyModal.jsx
            ├── GuardianSettingsModal.jsx
            ├── Header.jsx
            └── ScamChecker.jsx
```

---

## Local Setup & Installation

Open **two terminals** from the project root.

### 1. Backend Setup (FastAPI)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate

# Install dependencies (CPU PyTorch index speeds up EasyOCR install on Linux)
pip install -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu
```

Create your `backend/.env` file from the example:

```bash
cp .env.example .env
```

Start the backend server:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The backend runs at **`http://localhost:8000`** and automatically creates `backend/scamkavach.db` with the 6 pre-seeded reports.

### 2. Frontend Setup (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Environment Configuration (`.env`)

Edit `backend/.env` to configure your AI provider, database, and community thresholds:

```env
# Database (SQLite by default; swap to PostgreSQL with one URL)
DATABASE_URL=sqlite:///./scamkavach.db

# AI Provider (leave OPENAI_API_KEY empty for Deterministic Fallback Mode)
OPENAI_API_KEY=your_api_key_here
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
OPENAI_MODEL=gemini-flash-lite-latest

# Demo Mode (set true to mock all AI calls offline)
DEMO_MODE=false

# Community settings
COMMUNITY_CONFIRM_THRESHOLD=2
MAX_DAILY_REPORTS=5
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

### Supported AI Providers (OpenAI-Compatible SDK)
| Provider | `OPENAI_BASE_URL` | Example `OPENAI_MODEL` |
| :--- | :--- | :--- |
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai/` | `gemini-flash-lite-latest` |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` |
| **Groq** | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `meta-llama/llama-3.3-70b-instruct` |

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check, active AI status/model, and thresholds |
| `POST` | `/api/check` | Multipart scam check (`text`, `url`, `upi_id`, `image`) |
| `POST` | `/api/community/report` | Submit checked scam to community DB (`+2` pending pts, `+20` on confirm) |
| `GET` | `/api/community/graph` | Fetch nodes, edges, and campaign summaries for the 2D graph |
| `POST` | `/api/community/appeal` | Submit a review/appeal for a flagged entity or campaign |
| `GET` | `/api/community/user/{user_id}` | Fetch user Kavach Points, pending points, and guardian info |
| `POST` | `/api/emergency/alert` | Log a scam-call emergency alert & return WhatsApp/SMS previews |
| `PUT` | `/api/emergency/guardian` | Update saved Family Guardian name and phone number |
| `GET` | `/api/quiz/daily` | Fetch today's 3 bilingual quiz questions and completion status |
| `POST` | `/api/quiz/submit` | Grade quiz answers and award `+5` Kavach Points |

---

## Running Tests & Verifying AI

### Run Automated Backend Tests (`pytest`)
```bash
cd backend
./venv/bin/pytest -v tests/test_api.py
```

### Verify Live AI Connection
```bash
curl -s http://localhost:8000/api/health | python3 -m json.tool
```
Confirm `"ai_enabled": true` and test an analysis:
```bash
curl -s -X POST http://localhost:8000/api/check \
  -F "text=Bhaiya, OLX par sofa kharidne ke liye QR code scan karke UPI PIN daalo, aapko 5000 milenge" \
  | python3 -m json.tool
```
Look for `"analysis_mode": "ai_enhanced"` in the response.

---

## Demo Walkthrough

1. **Emergency Circuit Breaker**: Tap the red **"I'm On a Scam Call Right Now"** button at the top -> answer **YES** to any question -> view the bilingual *"Digital Arrest does not exist under Indian law"* warning, one-tap **1930** button, and **Alert Family Guardian** WhatsApp/SMS previews.
2. **Multi-Modal Scam Check & PII Masking**: Tap a demo chip (e.g., **Electricity + APK**) or upload a UPI QR image -> inspect **High Risk** verdict, **Privacy Protected Before AI** redaction counts, **1930 / cybercrime.gov.in** actions, toggle **EN / हिं**, and click **Read Aloud**.
3. **2-User Community Confirmation (+20 Points)**:
   - As **User A** (top header dropdown), check and report a new scam containing a phone/UPI (e.g., `scammer99@okaxis`) -> earn **+2 pending points**.
   - Switch to **User B** in the header -> check and report a second message containing `scammer99@okaxis` -> cluster upgrades to **Community Confirmed** and both users earn **+20 Kavach Points**.
4. **Campaign Graph & Appeal**: Open the **Scam Graph** tab to explore the 2D cluster network (all entities labeled **Community Reported Pattern**) and test **Request Review / Appeal**.
5. **Daily Quiz**: Open the **Daily Quiz** tab and complete the 3 bilingual scenarios to earn **+5 Kavach Points**.
