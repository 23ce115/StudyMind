import { bank, cardBank, knowledge, SUBJECTS } from "./data/seed";
import { dayKey, daysUntil, today } from "./lib/dates";
import { bump, getState, resetState, uid, update } from "./lib/store";
import { celebrate, emit } from "./lib/events";
import { levelInfo } from "./lib/levels";

// If VITE_API_URL is empty, every call runs against sample data saved in the
// browser, so the app works with no backend. Set it in .env to use the Java
// API instead (endpoints are listed in README.md).
export const BASE = import.meta.env.VITE_API_URL || "";
export const usingBackend = Boolean(BASE);

async function request(path, options = {}) {
  const token = localStorage.getItem("token");
  const isForm = options.body instanceof FormData;
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (res.status === 401 && !path.startsWith("/api/auth")) {
    // Token missing or expired: back to the sign-in page.
    localStorage.removeItem("token");
    if (location.pathname !== "/login") location.assign("/login");
  }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || res.statusText);
  // The backend reports XP earned by this request in headers, so the "+10 XP" pops work too.
  const gained = Number(res.headers.get("X-XP")) || 0;
  if (gained) remoteGain(gained, decodeURIComponent((res.headers.get("X-XP-Reason") || "").replace(/\+/g, " ")));
  return res.status === 204 ? null : res.json();
}
let remoteXp = null;
function remoteGain(n, reason) {
  emit("xp", { n, reason });
  if (remoteXp == null) return;
  const before = levelInfo(remoteXp).level;
  remoteXp += n;
  const after = levelInfo(remoteXp);
  if (after.level > before) setTimeout(() => celebrate(`Level ${after.level} unlocked`, `You're now a ${after.title}. Keep going!`), 400);
}
const get = (p) => request(p);
const send = (method, p, body) =>
  request(p, { method, body: body instanceof FormData ? body : JSON.stringify(body ?? {}) }).then((r) => (bump(), r));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const S = getState;
const find = (list, id) => {
  const x = list.find((i) => i.id === id);
  if (!x) throw new Error("Not found");
  return x;
};
const log = (s, type, title, sub) =>
  s.activity.unshift({ id: uid(), type, title, sub, at: new Date().toISOString() }) && (s.activity.length = Math.min(s.activity.length, 30));
const BOX_DAYS = [0, 0, 1, 2, 4, 7, 14];

// XP: every useful action earns points; levels unlock titles.
function gain(n, reason) {
  if (!n) return;
  const before = levelInfo(S().xp ?? 0).level;
  update((s) => (s.xp = (s.xp ?? 0) + n));
  emit("xp", { n, reason });
  const after = levelInfo(S().xp);
  if (after.level > before) setTimeout(() => celebrate(`Level ${after.level} unlocked`, `You're now a ${after.title}. Keep going!`), 400);
}

// ---------- sample-mode implementations ----------
const mock = {
  profile: () => S().profile,
  updateProfile: (p) => update((s) => Object.assign(s.profile, p)),
  settings: () => S().settings,
  updateSettings: (p) => update((s) => Object.assign(s.settings, p)),

  dashboard() {
    const s = S();
    const t = today();
    const doc = s.documents.find((d) => d.id === s.lastOpened?.docId) ?? s.documents[0];
    return {
      stats: {
        documents: s.documents.length,
        conversations: s.chats.length,
        flashcards: s.flashcards.length,
        mastered: s.flashcards.filter((c) => c.box >= 4).length,
        due: s.flashcards.filter((c) => new Date(c.due) <= new Date()).length,
        quizzes: s.results.length,
        docsWeek: s.documents.filter((d) => Date.now() - new Date(d.addedAt) < 7 * 86400000).length,
        chatsWeek: s.chats.filter((c) => Date.now() - new Date(c.updatedAt) < 7 * 86400000).length,
        quizAvg: s.results.length ? Math.round((s.results.reduce((a, r) => a + r.score / r.total, 0) / s.results.length) * 100) : null,
      },
      xp: s.xp ?? 0,
      usage: { questionsToday: s.questions[t] ?? 0, questionsLimit: s.settings.dailyQuestions },
      today: { minutes: s.sessions[t] ?? 0, goalMinutes: s.settings.goalMinutes },
      streak: streak(s.sessions),
      resume: doc && { ...doc, lastAt: s.lastOpened?.at ?? doc.addedAt },
      exams: upcoming(s.exams),
      activity: s.activity.slice(0, 6),
      tasksToday: s.tasks.filter((x) => x.date === t),
    };
  },

  documents: () => [...S().documents].sort((a, b) => b.addedAt.localeCompare(a.addedAt)),
  async uploadDocument(file, subject) {
    setTimeout(() => gain(15, "Notes uploaded"), 2600);
    const id = uid();
    const name = file.name;
    update((s) => {
      s.documents.push({
        id, name, subject: subject || guessSubject(name), size: +(file.size / 1e6).toFixed(1),
        pages: Math.max(1, Math.round(file.size / 90000)), read: 0, addedAt: new Date().toISOString(), status: "processing",
      });
      log(s, "doc", name, "Uploaded a document");
    });
    setTimeout(() => update((s) => { const d = s.documents.find((x) => x.id === id); if (d) d.status = "ready"; }), 2500);
    return { id };
  },
  updateDocument: (id, patch) => update((s) => Object.assign(find(s.documents, id), patch)),
  deleteDocument: (id) =>
    update((s) => {
      s.documents = s.documents.filter((d) => d.id !== id);
      s.flashcards = s.flashcards.filter((c) => c.docId !== id);
    }),
  openDocument: (id) => update((s) => (s.lastOpened = { docId: id, at: new Date().toISOString() })),

  chats: () => [...S().chats].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  chat(id) {
    const s = S();
    return { chat: find(s.chats, id), messages: s.messages[id] ?? [] };
  },
  createChat({ title, docId } = {}) {
    const id = uid();
    const doc = S().documents.find((d) => d.id === docId);
    update((s) => {
      s.chats.push({ id, title: title || "New chat", docId: docId ?? null, updatedAt: new Date().toISOString() });
      s.messages[id] = [{
        id: uid(), role: "assistant", kind: "intro",
        text: doc
          ? `I've indexed ${doc.name} (${doc.pages} pages). Ask me to explain a concept, compare ideas, or quiz you.`
          : "Ask anything about your library. I answer only from your documents and cite the page.",
      }];
    });
    return { id };
  },
  renameChat: (id, title) => update((s) => (find(s.chats, id).title = title)),
  deleteChat: (id) =>
    update((s) => {
      s.chats = s.chats.filter((c) => c.id !== id);
      delete s.messages[id];
    }),
  async send(chatId, text) {
    const s0 = S();
    const t = today();
    if ((s0.questions[t] ?? 0) >= s0.settings.dailyQuestions)
      throw new Error(`You've used all ${s0.settings.dailyQuestions} questions for today. Raise the limit in Settings.`);
    const chat = find(s0.chats, chatId);
    const userMsg = { id: uid(), role: "user", text };
    update((s) => {
      s.messages[chatId].push(userMsg);
      const c = find(s.chats, chatId);
      if (c.title === "New chat") c.title = text.length > 48 ? text.slice(0, 45) + "…" : text;
      c.updatedAt = new Date().toISOString();
      s.questions[t] = (s.questions[t] ?? 0) + 1;
      log(s, "chat", c.title, "You asked a question");
    });
    await wait(700 + Math.random() * 600);
    const reply = { id: uid(), role: "assistant", kind: "synthesis", ...answer(text, chat.docId) };
    update((s) => s.messages[chatId]?.push(reply));
    gain(5, "Question asked");
    return reply;
  },

  flashcards: () => S().flashcards,
  addFlashcard: ({ front, back, docId }) =>
    update((s) => {
      s.flashcards.push({ id: uid(), front, back, docId: docId ?? null, box: 1, due: new Date().toISOString(), createdAt: new Date().toISOString() });
    }),
  updateFlashcard: (id, patch) => update((s) => Object.assign(find(s.flashcards, id), patch)),
  deleteFlashcard: (id) => update((s) => (s.flashcards = s.flashcards.filter((c) => c.id !== id))),
  reviewFlashcard(id, knew) {
    let mastered = false;
    update((s) => {
      const c = find(s.flashcards, id);
      mastered = knew && c.box === 4;
      c.box = knew ? Math.min(5, c.box + 1) : 1;
      c.due = new Date(Date.now() + BOX_DAYS[c.box] * 86400000).toISOString();
      c.reviewedAt = new Date().toISOString();
    });
    gain(knew ? 3 : 1, knew ? "Card recalled" : "Card reviewed");
    if (mastered) celebrate("Card mastered", "That one is locked in for good.");
    return { mastered };
  },
  async generateFlashcards(docId) {
    const doc = find(S().documents, docId);
    if (doc.status !== "ready") throw new Error("This document is still processing.");
    await wait(900);
    const have = new Set(S().flashcards.map((c) => c.front));
    const fresh = (cardBank[docId] ?? []).filter(([f]) => !have.has(f));
    if (!fresh.length)
      throw new Error(cardBank[docId] ? "All cards for this document are already in your deck." : "Sample mode can only generate cards for the four sample PDFs. Connect the backend for your own files.");
    update((s) => {
      fresh.forEach(([front, back]) =>
        s.flashcards.push({ id: uid(), front, back, docId, box: 1, due: new Date().toISOString(), createdAt: new Date().toISOString() }));
      log(s, "cards", doc.name, `Generated ${fresh.length} flashcards`);
    });
    gain(10, "Flashcards created");
    return { added: fresh.length };
  },

  quizzes() {
    const s = S();
    return [...s.quizzes]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((q) => {
        const rs = s.results.filter((r) => r.quizId === q.id);
        return { ...q, attempts: rs.length, best: rs.length ? Math.max(...rs.map((r) => r.score / r.total)) : null };
      });
  },
  quiz: (id) => find(S().quizzes, id),
  async generateQuiz(docId) {
    const doc = find(S().documents, docId);
    if (doc.status !== "ready") throw new Error("This document is still processing.");
    const qs = bank[docId];
    if (!qs) throw new Error("Sample mode can only build quizzes from the four sample PDFs. Connect the backend for your own files.");
    await wait(900);
    const id = uid();
    const questions = [...qs].sort(() => Math.random() - 0.5);
    update((s) => {
      s.quizzes.push({ id, title: `${doc.subject} quiz · ${doc.name.replace(/\.pdf$/i, "").replace(/_/g, " ")}`, docId, questions, createdAt: new Date().toISOString() });
    });
    return { id };
  },
  deleteQuiz: (id) =>
    update((s) => {
      s.quizzes = s.quizzes.filter((q) => q.id !== id);
      s.results = s.results.filter((r) => r.quizId !== id);
    }),
  submitQuiz(id, answers) {
    const q = find(S().quizzes, id);
    const score = q.questions.filter((x, i) => answers[i] === x.answer).length;
    const result = { id: uid(), quizId: id, score, total: q.questions.length, at: new Date().toISOString() };
    update((s) => {
      s.results.push(result);
      log(s, "quiz", q.title, `Scored ${score} / ${q.questions.length}`);
    });
    gain(score * 10, `Quiz: ${score} correct`);
    return result;
  },

  exams: () => upcoming(S().exams, true),
  addExam: (e) => update((s) => s.exams.push({ id: uid(), ...e })),
  deleteExam: (id) => update((s) => (s.exams = s.exams.filter((e) => e.id !== id))),

  tasks: () => [...S().tasks].sort((a, b) => a.date.localeCompare(b.date)),
  addTask: (t) => update((s) => s.tasks.push({ id: uid(), done: false, ...t })),
  updateTask(id, patch) {
    const was = find(S().tasks, id);
    update((s) => Object.assign(find(s.tasks, id), patch));
    if (patch.done && !was.done) {
      gain(10, "Task done");
      const t = today();
      const list = S().tasks.filter((x) => x.date === t);
      if (was.date === t && list.length > 1 && list.every((x) => x.done)) celebrate("Today's plan: done", "Every task ticked off. Nice.");
    }
  },
  deleteTask: (id) => update((s) => (s.tasks = s.tasks.filter((t) => t.id !== id))),
  autoPlan() {
    // Spread revision sessions for each upcoming exam over the days before it.
    let added = 0;
    update((s) => {
      const have = new Set(s.tasks.map((t) => t.date + t.title));
      for (const e of upcoming(s.exams)) {
        const left = daysUntil(e.date);
        const docs = s.documents.filter((d) => d.subject === e.subject);
        const steps = [
          ...docs.map((d) => `Read ${d.name.replace(/\.pdf$/i, "").replace(/_/g, " ")}`),
          `Flashcards: ${e.subject}`,
          `Practice quiz: ${e.subject}`,
          `Full revision: ${e.name}`,
        ];
        steps.forEach((title, i) => {
          const offset = Math.max(0, Math.round(((i + 1) / (steps.length + 1)) * (left - 1)));
          const date = dayKey(new Date(), offset);
          if (have.has(date + title) || offset >= left) return;
          s.tasks.push({ id: uid(), title, subject: e.subject, date, done: false, auto: true });
          added++;
        });
      }
    });
    return { added };
  },

  logStudy(minutes) {
    const t = today();
    const before = S().sessions[t] ?? 0;
    update((s) => (s.sessions[t] = before + minutes));
    gain(minutes, "Focus time");
    const goal = S().settings.goalMinutes;
    if (before < goal && before + minutes >= goal) celebrate("Daily goal smashed", `${goal} minutes studied today.`);
  },

  // ----- planner setup (sample mode keeps it in the browser) -----
  setup() {
    const s = S();
    return s.setup ?? {
      slots: [1, 2, 3, 4, 5].map((day) => ({ day, start: "18:00", end: "20:00" })),
      subjects: [...new Set(s.exams.map((e) => e.subject))].map((name) => ({ name, weakness: 3, totalUnits: 5, unitsDone: 0, topics: [] })),
      exams: s.exams,
      onboarded: false,
    };
  },
  saveSetup({ slots, subjects, exams }) {
    update((s) => {
      s.setup = { slots, subjects, exams, onboarded: true };
      s.exams = exams.map((e) => ({ id: e.id ?? uid(), name: e.name, subject: e.subject, date: e.date }));
      s.tasks = s.tasks.filter((t) => !t.auto || t.done);
    });
    return mock.autoPlan();
  },
  insights() {
    const s = S();
    const setup = mock.setup();
    const priorities = setup.subjects.map((sub) => {
      const exam = upcoming(s.exams).find((e) => e.subject === sub.name);
      const rs = s.results.filter((r) => s.quizzes.find((q) => q.id === r.quizId && s.documents.find((d) => d.id === q.docId)?.subject === sub.name)).slice(-3);
      const quizAvg = rs.length ? rs.reduce((a, r) => a + r.score / r.total, 0) / rs.length : null;
      const left = Math.max(0, sub.totalUnits - sub.unitsDone);
      const factors = {
        weakness: Math.round(35 * ((sub.weakness - 1) / 4)),
        examSoon: Math.round(30 * (exam ? 7 / (Math.max(0, exam.left) + 7) : 0.1)),
        syllabusLeft: Math.round(20 * (sub.totalUnits ? left / sub.totalUnits : 0)),
        quizScores: Math.round(10 * (quizAvg == null ? 0 : Math.max(0, (0.8 - quizAvg) / 0.8))),
        missedTasks: 0,
      };
      return {
        subject: sub.name, score: Object.values(factors).reduce((a, b) => a + b, 0), factors, weakness: sub.weakness,
        daysLeft: exam?.left ?? null, unitsLeft: left, quizAvg: quizAvg == null ? null : Math.round(quizAvg * 100), missed: 0,
        needMinutes: left * (30 + 15 * sub.weakness), plannedMinutes: 0,
      };
    }).sort((a, b) => b.score - a.score);
    return { priorities, warnings: ["Sample mode uses a simplified planner. Connect the backend for timetable-aware plans."], weights: { weakness: 35, examSoon: 30, syllabusLeft: 20, quizScores: 10, missedTasks: 5 } };
  },

  // ----- mind maps -----
  mindMaps: () => [...(S().mindmaps ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  mindMap: (id) => find(S().mindmaps ?? [], id),
  async generateMindMap(docId) {
    const doc = find(S().documents, docId);
    if (doc.status !== "ready") throw new Error("This document is still processing.");
    const parts = knowledge.filter((k) => k.docId === docId);
    if (!parts.length) throw new Error("Sample mode can only map the sample PDFs. Connect the backend for your own files.");
    await wait(700);
    const id = uid();
    const page = (c) => Number(/p\.(\d+)/.exec(c ?? "")?.[1]) || undefined;
    const data = {
      label: doc.name.replace(/\.pdf$/i, "").replace(/_/g, " "),
      children: parts.map((p) => ({
        label: p.heading, page: page(p.citation),
        children: p.keys.slice(0, 4).map((k) => ({ label: k.toUpperCase() === k ? k : k[0].toUpperCase() + k.slice(1) })),
      })),
    };
    update((s) => {
      s.mindmaps = [...(s.mindmaps ?? []), { id, docId, title: data.label, data, createdAt: new Date().toISOString() }];
      log(s, "map", doc.name, "Made a mind map");
    });
    gain(10, "Mind map created");
    return { id };
  },
  deleteMindMap: (id) => update((s) => (s.mindmaps = (s.mindmaps ?? []).filter((m) => m.id !== id))),
  aiStatus: () => ({ enabled: false, model: "sample data" }),
  usage: () => null,
  deleteAccount: () => resetState(),

  analytics() {
    const s = S();
    const days = Array.from({ length: 14 }, (_, i) => dayKey(new Date(), i - 13));
    const subjects = [...new Set(s.documents.map((d) => d.subject))];
    return {
      minutes: days.map((d) => ({ day: d, value: s.sessions[d] ?? 0 })),
      scores: [...s.results]
        .sort((a, b) => a.at.localeCompare(b.at))
        .map((r) => ({ at: r.at, pct: Math.round((r.score / r.total) * 100), title: s.quizzes.find((q) => q.id === r.quizId)?.title ?? "Deleted quiz" })),
      boxes: [1, 2, 3, 4, 5].map((b) => ({ box: b, count: s.flashcards.filter((c) => c.box === b).length })),
      bySubject: subjects.map((sub) => {
        const docs = s.documents.filter((d) => d.subject === sub);
        const pages = docs.reduce((a, d) => a + d.pages, 0);
        const read = docs.reduce((a, d) => a + d.read, 0);
        return { subject: sub, pct: pages ? Math.round((read / pages) * 100) : 0, cards: s.flashcards.filter((c) => docs.some((d) => d.id === c.docId)).length };
      }),
      streak: streak(s.sessions),
      totalMinutes: Object.values(s.sessions).reduce((a, b) => a + b, 0),
      tasksDone: s.tasks.filter((t) => t.done).length,
      tasksTotal: s.tasks.length,
    };
  },
};

function streak(sessions) {
  let n = 0;
  let off = sessions[today()] ? 0 : -1;
  while (sessions[dayKey(new Date(), off)]) n++, off--;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + i); // Monday first
    return { key: dayKey(d), done: Boolean(sessions[dayKey(d)]) };
  });
  return { days: n, week };
}
function upcoming(exams, includePast = false) {
  return [...exams]
    .map((e) => ({ ...e, left: daysUntil(e.date) }))
    .filter((e) => includePast || e.left >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}
function guessSubject(name) {
  const n = name.toLowerCase();
  const map = { dbms: "DBMS", database: "DBMS", sql: "DBMS", os: "OS", operating: "OS", ml: "ML", machine: "ML", cloud: "Cloud", ai: "AI", mad: "MAD", android: "MAD", algo: "Algorithms", graph: "Algorithms" };
  for (const [k, v] of Object.entries(map)) if (new RegExp(`(^|[^a-z])${k}`).test(n)) return v;
  return "Others";
}
function answer(text, docId) {
  const t = text.toLowerCase();
  const docs = S().documents;
  const pool = docId ? knowledge.filter((k) => k.docId === docId) : knowledge;
  let hit = pool.find((k) => k.keys.some((key) => t.includes(key))) ?? knowledge.find((k) => k.keys.some((key) => t.includes(key)));
  if (/summar/.test(t)) {
    const doc = docs.find((d) => t.includes(d.name.toLowerCase())) ?? docs.find((d) => d.id === docId);
    const parts = knowledge.filter((k) => k.docId === doc?.id);
    if (doc && parts.length)
      return {
        heading: `Summary of ${doc.name}`,
        body: parts.map((p) => `• ${p.heading}. ${p.body.split(". ")[0]}.`).join("\n"),
        citation: `${doc.name}, ${parts.length} sections`,
      };
  }
  if (hit) {
    const { keys, docId: _d, ...rest } = hit; // eslint-disable-line no-unused-vars
    return rest;
  }
  return {
    body: "I couldn't find that in your documents. In sample mode I know about normal forms, B+ trees, deadlocks, semaphores, overfitting, RAG, cloud service and deployment models. Try one of those, or connect the backend to ask about your own PDFs.",
  };
}

// ---------- backend implementations ----------
const remote = {
  profile: () => get("/api/me"),
  updateProfile: (p) => send("PATCH", "/api/me", p),
  settings: () => get("/api/settings"),
  updateSettings: (p) => send("PATCH", "/api/settings", p),
  documents: () => get("/api/documents"),
  uploadDocument: (file, subject) => {
    const f = new FormData();
    f.append("file", file);
    if (subject) f.append("subject", subject);
    return send("POST", "/api/documents", f);
  },
  updateDocument: (id, p) => send("PATCH", `/api/documents/${id}`, p),
  deleteDocument: (id) => send("DELETE", `/api/documents/${id}`),
  openDocument: (id) => send("POST", `/api/documents/${id}/open`),
  chats: () => get("/api/chats"),
  chat: (id) => get(`/api/chats/${id}`),
  createChat: (b) => send("POST", "/api/chats", b),
  renameChat: (id, title) => send("PATCH", `/api/chats/${id}`, { title }),
  deleteChat: (id) => send("DELETE", `/api/chats/${id}`),
  send: (id, text) => send("POST", `/api/chats/${id}/messages`, { text }),
  flashcards: () => get("/api/flashcards"),
  addFlashcard: (b) => send("POST", "/api/flashcards", b),
  updateFlashcard: (id, p) => send("PATCH", `/api/flashcards/${id}`, p),
  deleteFlashcard: (id) => send("DELETE", `/api/flashcards/${id}`),
  generateFlashcards: (docId) => send("POST", `/api/documents/${docId}/flashcards`),
  quizzes: () => get("/api/quizzes"),
  quiz: (id) => get(`/api/quizzes/${id}`),
  generateQuiz: (docId) => send("POST", `/api/documents/${docId}/quizzes`),
  deleteQuiz: (id) => send("DELETE", `/api/quizzes/${id}`),
  submitQuiz: (id, answers) => send("POST", `/api/quizzes/${id}/results`, { answers }),
  exams: () => get("/api/exams"),
  addExam: (e) => send("POST", "/api/exams", e),
  deleteExam: (id) => send("DELETE", `/api/exams/${id}`),
  tasks: () => get("/api/tasks"),
  addTask: (t) => send("POST", "/api/tasks", t),
  updateTask: (id, p) => send("PATCH", `/api/tasks/${id}`, p),
  deleteTask: (id) => send("DELETE", `/api/tasks/${id}`),
  autoPlan: () => send("POST", "/api/tasks/auto-plan"),
  logStudy: (minutes) => send("POST", "/api/study-sessions", { minutes }),
  analytics: () => get("/api/analytics"),
  dashboard: () => get("/api/dashboard").then((d) => ((remoteXp = d.xp), d)),
  reviewFlashcard: (id, knew) =>
    send("POST", `/api/flashcards/${id}/review`, { knew }).then((r) => (r.mastered && celebrate("Card mastered", "That one is locked in for good."), r)),
  setup: () => get("/api/planner/setup"),
  saveSetup: (s) => send("PUT", "/api/planner/setup", s),
  insights: () => get("/api/planner/insights"),
  mindMaps: () => get("/api/mindmaps"),
  mindMap: (id) => get(`/api/mindmaps/${id}`),
  generateMindMap: (docId) => send("POST", `/api/documents/${docId}/mindmap`),
  deleteMindMap: (id) => send("DELETE", `/api/mindmaps/${id}`),
  aiStatus: () => get("/api/ai/status"),
  usage: () => get("/api/usage"),
  deleteAccount: () => request("/api/me", { method: "DELETE" }),
};

export const api = usingBackend
  ? remote
  : Object.fromEntries(Object.entries(mock).map(([k, fn]) => [k, async (...a) => fn(...a)]));
export { SUBJECTS };

// ----- sign in (backend mode only) -----
export const auth = {
  signedIn: () => !usingBackend || Boolean(localStorage.getItem("token")),
  // Which sign-in options the server offers (Google button, demo account).
  config: () => request("/api/auth/config"),
  login: (email, password) => post("/api/auth/login", { email, password }),
  register: (body) => post("/api/auth/register", body),
  google: (credential) => post("/api/auth/google", { credential }),
  verifyEmail: (token) => post("/api/auth/verify-email", { token }),
  resetPassword: (token, password) => post("/api/auth/reset-password", { token, password }),
  forgotPassword: (email) => request("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resendVerification: () => request("/api/auth/resend-verification", { method: "POST", body: "{}" }),
  logout() {
    localStorage.removeItem("token");
    location.assign("/login");
  },
};

// Every auth call that signs the user in returns {token, user}.
async function post(path, body) {
  const r = await request(path, { method: "POST", body: JSON.stringify(body) });
  localStorage.setItem("token", r.token);
  bump();
  return r.user;
}
