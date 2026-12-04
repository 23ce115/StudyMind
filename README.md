# StudyMind

An AI study planner for university students. Students enter their weekly free time, upcoming
exams and how weak they feel in each subject; StudyMind builds a day-by-day study plan and keeps
rebalancing it. They can upload their notes (PDF) and chat with them (answers cite the page), and
turn them into flashcards, quizzes and mind maps.

```
studymind/
├── backend/            Java 21 · Spring Boot 3.5 · Spring AI · PostgreSQL + pgvector · PDFBox
├── frontend/           React 19 · Vite · React Flow
├── docker-compose.yml  runs everything with one command
├── .env.example        every setting, explained
├── render.yaml         one-click backend deploy on Render
├── frontend/vercel.json  frontend deploy on Vercel
├── .github/workflows/  CI: tests + builds on every push
└── DEPLOY.md           step-by-step guide to put StudyMind online (Windows, beginner friendly)
```

> **Going live?** Follow [DEPLOY.md](DEPLOY.md). It takes about 2 hours and costs ₹0 to start.

---

## Run the demo (one command)

You need **Docker Desktop**.

```bash
cp .env.example .env          # optional: paste a Gemini key into AI_API_KEY
docker compose up --build
```

First start takes a few minutes (it downloads Maven and npm packages). Then open
**http://localhost:5173** and press **Try the demo account**
(`demo@studymind.app` / `demo1234`).

The demo account already has 3 sample PDFs (DBMS, OS, Cloud), 4 exams, a weekly timetable,
weakness ratings, a quiz result, flashcards, a chat and a generated plan.

**No AI key?** Everything still works in *offline mode*: the planner is pure Java, search uses
Postgres full-text search, and answers, flashcards, quizzes and mind maps are built from the notes
with simple rules. Add a key for proper AI answers.

### Get a free Gemini key

1. Go to https://aistudio.google.com/apikey and create a key.
2. Put it in `.env` as `AI_API_KEY=...`
3. `docker compose up --build` again. Settings shows which model is connected.

### Run without Docker (for development)

```bash
# 1. Database (Postgres 16 with pgvector)
docker compose up db

# 2. Backend  (http://localhost:8080)
cd backend
AI_API_KEY=your-key ./mvnw spring-boot:run      # Windows: mvnw.cmd spring-boot:run

# 3. Frontend (http://localhost:5173)
cd frontend
cp .env.example .env    # set VITE_API_URL=http://localhost:8080
npm install && npm run dev
```

Backend unit tests: `cd backend && ./mvnw test`.

---

## How the study planner works

The plan is computed by plain Java (`backend/.../plan/Planner.java`), not by the AI, so it is
reliable, explainable and the same every time for the same inputs.

1. **Priority score (0–100)** for each subject:

   | Factor | Weight | Meaning |
   |---|---|---|
   | Weakness | 35% | the student's 1–5 rating |
   | Exam soon | 30% | `7 / (days left + 7)` |
   | Syllabus left | 20% | units left / total units |
   | Quiz scores | 10% | recent quiz average below 80% |
   | Missed tasks | 5% | planner tasks that were not done |

2. **Time needed**: units left × (30 + 15 × weakness) minutes, so a very weak subject gets
   105 min per unit and a strong one 45.
3. **Study blocks**: every free slot is cut into blocks of up to 55 minutes with 10-minute breaks.
4. **Scheduling**, day by day until the last exam:
   - the **day before an exam is a buffer day** for it (practice test, then full revision);
   - a block first takes any **spaced revision** that is due (1, 3 and 7 days after a unit is learned);
   - the rest goes to the subject with the highest *priority + deadline pressure*
     (minutes still needed ÷ free minutes left before its exam);
   - if the free time can't cover a subject, the plan shows a warning.
5. **The AI only writes the wording** of each task ("Revise normalization: 15 flashcards from memory").
6. **It adapts**: the plan is rebuilt every day. Missed tasks raise a subject's score, ticking off a
   task that finishes a unit moves its syllabus forward, and a quiz score under 60% triggers a re-plan.

The Study Plan page has a **Why this plan** panel that shows each subject's score split into these factors.

## How the AI features work (RAG)

1. Upload → PDFBox extracts text page by page → split into ~1,100 character chunks that never cross a page.
2. Each chunk gets an embedding (stored in pgvector) and a Postgres full-text index.
3. A question is answered from the 6 best chunks: vector search and keyword search are merged with
   reciprocal rank fusion. The model must answer only from those chunks and say which ones it used,
   so every answer has page citations.
4. Flashcards, quizzes and mind maps use chunks spread across the whole document. Mind maps come back
   as a JSON tree and the frontend draws them with React Flow.

## Switching AI provider

StudyMind talks to any **OpenAI-compatible API** through Spring AI, so switching is configuration only
(`.env`). The embedding column has no fixed size, so you can switch without a database migration.

| Provider | `AI_BASE_URL` | `AI_CHAT_PATH` | `AI_EMBED_PATH` | Example models |
|---|---|---|---|---|
| Google Gemini (default, free tier) | `https://generativelanguage.googleapis.com/v1beta/openai` | `/chat/completions` | `/embeddings` | `gemini-2.5-flash`, `gemini-embedding-001` |
| OpenAI | `https://api.openai.com` | `/v1/chat/completions` | `/v1/embeddings` | `gpt-4o-mini`, `text-embedding-3-small` |
| Ollama (local, free) | `http://host.docker.internal:11434` | `/v1/chat/completions` | `/v1/embeddings` | `llama3.1`, `nomic-embed-text` |

For a provider without embeddings, set `AI_EMBEDDINGS=false` (search falls back to keywords).
Check your provider's current model list: model names change often.

## Production features

| Feature | How it works | Setting |
|---|---|---|
| Google sign-in | Google Identity Services button → backend checks the ID token with Google's keys | `GOOGLE_CLIENT_ID` |
| Email verification | sign-up sends a 24-hour link; a banner reminds unverified users | `BREVO_API_KEY` or `MAIL_HOST` |
| Password reset | "Forgot password?" sends a 1-hour one-time link (only a hash is stored) | same |
| File storage | local disk for the demo, any S3-compatible bucket (Cloudflare R2) in production | `STORAGE_TYPE=s3`, `S3_*` |
| AI cost control | daily AI actions and uploads per student, shown in Settings | `LIMIT_AI_PER_DAY`, `LIMIT_UPLOADS_PER_DAY` |
| Rate limiting | per user per minute, and sign-in attempts per IP | `LIMIT_REQUESTS_PER_MINUTE`, `LIMIT_AUTH_PER_MINUTE` |
| Safety checks | `APP_ENV=prod` refuses to start with the demo JWT secret or a `*` CORS origin | `APP_ENV` |
| Health check | `/actuator/health` (used by Render and CI) | |
| Error tracking | Sentry on backend and frontend, off when no DSN | `SENTRY_DSN`, `VITE_SENTRY_DSN` |
| Account deletion | Settings → Delete account removes the user, their data and files | |
| Privacy and Terms | `/privacy` and `/terms` pages, linked from sign-up | `VITE_OPERATOR_NAME`, `VITE_CONTACT_EMAIL` |

Without any of these settings the app behaves exactly like the local demo: emails are printed in the
backend log, files go to disk, and the Google button is hidden.

## API

JWT auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/google`,
`POST /api/auth/verify-email`, `POST /api/auth/reset-password` return `{token, user}`. Also
`GET /api/auth/config`, `POST /api/auth/forgot-password`, `POST /api/auth/resend-verification`,
`GET /api/usage` and `DELETE /api/me`. Send `Authorization: Bearer <token>` on every other call. The full endpoint list is in
[`frontend/README.md`](frontend/README.md#backend-api-expected-by-remote).

## Backend code map

| Package | What's in it |
|---|---|
| `plan` | `Planner` (the algorithm), `PlannerService` (loads data, saves tasks, daily re-plan), `TaskWriter` (AI task wording), timetable / exam / task / subject endpoints |
| `docs` | upload, PDFBox text extraction, chunking, `ChunkStore` (pgvector + full-text hybrid search) |
| `chat` | chats and `RagService` (retrieval + cited answers) |
| `study` | flashcards (Leitner spaced repetition), quizzes, mind maps, `GenerationService` |
| `ai` | `AiService`: the only class that calls the model, with offline fallbacks |
| `auth`, `config` | JWT security, Google sign-in, email links, users, settings, XP and activity feed |
| `limits` | daily AI and upload limits, per-minute rate limiting |
| `storage` | local disk or S3/R2 file storage |
| `stats` | dashboard, analytics, focus-timer minutes |
| `seed` | the demo account |

Database schema: `backend/src/main/resources/db/migration/` (Flyway; `V2__production.sql` adds sign-in tokens and usage counters).

## Demo script (5 minutes)

1. **Sign in** with the demo account. Home shows XP, streak, exams and today's tasks.
2. **Study Plan**: time-blocked tasks for the next week, the buffer day before each exam, and
   *Why this plan* (Cloud is first: weakest subject with the nearest exam).
3. **Edit setup**: change Cloud's weakness from 5 to 1 and press *Build my plan*. Cloud drops in
   the ranking and gets fewer blocks.
4. **Library → Chat** on the DBMS notes: "What's the difference between 3NF and BCNF?" The answer cites pages.
5. **Quizzes**: make a quiz from the OS notes, answer badly on purpose, then open the Study Plan:
   OS moved up.
6. **Mind maps**: make one from the Cloud notes and click a topic to ask about it.
