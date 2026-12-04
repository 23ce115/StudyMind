# StudyMind frontend

React 19 + Vite app for studying from your own notes: upload PDFs, chat with them
(answers cite pages), turn them into flashcards and quizzes, plan revision around
exams and track progress.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

With `VITE_API_URL` empty (the default) the app runs on **sample data saved in
your browser** (localStorage), so everything works with no backend. Settings has
Export / Import / Reset for that data.

To use the Java backend, copy `.env.example` to `.env` and set
`VITE_API_URL=http://localhost:8080`. Requests send `Authorization: Bearer <token>`
if `localStorage.token` is set.

## Pages

| Route | What it does |
|---|---|
| `/` | Dashboard: continue reading, stats, today's goals and tasks, streak, exams, quick tools, activity |
| `/library` | Upload PDFs (drag and drop), filter by subject, search, sort, chat / flashcards / summary / quiz per document, change subject, delete |
| `/chat`, `/chat/:id` | Saved chats per document or whole library, rename/delete, copy, save an answer as a flashcard. The top search bar starts a new chat |
| `/flashcards` | Deck with flip cards, add/edit/delete, generate from a document, spaced-repetition study session (`?study=1`) |
| `/quizzes`, `/quizzes/:id` | Generate a multiple-choice quiz from a document, take it with instant feedback, score and review, best score history |
| `/study-plan` | Next 7 days of tasks, overdue and later tasks, "Plan for my exams" auto-schedules revision, exam list |
| `/calendar` | Month view of exams and tasks, add tasks to any day |
| `/analytics` | Study minutes per day, quiz scores, flashcard stages, reading progress by subject |
| `/onboarding` | Weekly free time, upcoming exams and a 1–5 weakness rating per subject; builds the plan |
| `/mind-maps`, `/mind-maps/:id` | Mind map of a document (React Flow); click a topic to ask about it |
| `/settings` | Name, course, daily study goal, daily question limit, data export/import/reset |

The **Focus** button in the top bar is a 25‑minute timer that logs study minutes.

## Feel and feedback

- **Ctrl/⌘ K** opens a command palette: ask a question, jump to any page, chat or document, toggle dark mode.
- **XP and levels**: asking questions, recalling cards, quizzes, tasks, uploads and focus minutes earn XP. The sidebar shows level, title and progress.
- **Celebrations**: confetti and a banner for 80%+ quiz scores, mastered cards, perfect flashcard sessions, finishing today's plan, hitting the daily goal and levelling up.
- **Keyboard**: flashcards use Space to flip, 1 = again, 2 = knew it. Quizzes use 1–4 (or A–D) to answer and Enter for next.
- Chat answers stream in word by word. Pages, cards and charts animate in.
- All motion is switched off for people who set "reduce motion" in their OS.

## Code map

- `src/api.js` – every data call. Two implementations: `mock` (local sample data) and `remote` (REST). Pages only use `api.*`.
- `src/lib/store.js` – browser-saved state and the `useQuery` hook (refetches after any change).
- `src/data/seed.js` – sample documents, chats, question/card banks.
- `src/components/` – layout, command palette, Fx (confetti, XP pops, count-up, progress ring), library panel, task and exam widgets, shared UI (menu, modal, toast).
- `src/lib/levels.js`, `src/lib/events.js` – XP levels and the UI event bus for celebrations.
- `src/pages/` – one file per route.

## Backend API expected by `remote`

All JSON unless noted. Shapes match what the sample implementation returns in `src/api.js`.

```
GET    /api/me                      PATCH /api/me            {name, full, program}
GET    /api/settings                PATCH /api/settings      {goalMinutes, dailyQuestions}
GET    /api/dashboard               -> {stats, usage, today, streak, resume, exams, activity, tasksToday}
GET    /api/documents               POST  /api/documents     multipart: file, subject
PATCH  /api/documents/:id           DELETE /api/documents/:id
POST   /api/documents/:id/open
POST   /api/documents/:id/flashcards -> {added}
POST   /api/documents/:id/quizzes    -> {id}
GET    /api/chats                   POST  /api/chats         {title?, docId?} -> {id}
GET    /api/chats/:id               -> {chat, messages}
PATCH  /api/chats/:id {title}       DELETE /api/chats/:id
POST   /api/chats/:id/messages      {text} -> assistant message {heading?, body, snippet?, citation?}
GET    /api/flashcards              POST  /api/flashcards    {front, back, docId?}
PATCH  /api/flashcards/:id          DELETE /api/flashcards/:id
POST   /api/flashcards/:id/review   {knew}
GET    /api/quizzes                 GET   /api/quizzes/:id   DELETE /api/quizzes/:id
POST   /api/quizzes/:id/results     {answers: number[]} -> {score, total}
GET    /api/exams                   POST  /api/exams         {name, subject, date}   DELETE /api/exams/:id
GET    /api/tasks                   POST  /api/tasks         {title, subject?, date}
PATCH  /api/tasks/:id               DELETE /api/tasks/:id
POST   /api/tasks/auto-plan         -> {added}
POST   /api/study-sessions          {minutes}
GET    /api/analytics
POST   /api/auth/register           {name, email, password, program?} -> {token, user}
POST   /api/auth/login              {email, password} -> {token, user}
GET    /api/planner/setup           PUT   /api/planner/setup  {slots, subjects, exams} -> {added}
GET    /api/planner/insights        -> {priorities, warnings, weights}
POST   /api/documents/:id/mindmap   -> {id}
GET    /api/mindmaps                GET   /api/mindmaps/:id   DELETE /api/mindmaps/:id
GET    /api/ai/status
```

New screens: `/login` (backend mode only), `/onboarding` (free time, exams, weakness ratings) and
`/mind-maps` (drawn with React Flow). XP earned on the server comes back in the `X-XP` header.
