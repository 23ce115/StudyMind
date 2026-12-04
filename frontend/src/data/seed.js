import { dayKey } from "../lib/dates";

// Sample data used when no backend is connected (VITE_API_URL empty).
// Dates are relative to "now" so the demo always looks current.
const DAY = 86400000;
const ago = (d, h = 0) => new Date(Date.now() - d * DAY - h * 3600000).toISOString();
const ahead = (d) => dayKey(new Date(), d);

export const SUBJECTS = ["DBMS", "OS", "ML", "Cloud", "AI", "MAD", "Algorithms"];

// A tiny "knowledge base" so the sample chat can answer real questions.
export const knowledge = [
  {
    keys: ["3nf", "bcnf", "normal form", "normalization", "normalisation"],
    docId: "d1",
    heading: "BCNF closes the loophole 3NF leaves open",
    body: "A relation is in 3NF if every non-prime attribute depends on the candidate keys directly. 3NF still lets a prime attribute be determined by a non-superkey. BCNF removes that exception: for every dependency X → Y, X must be a superkey.",
    snippet: {
      label: "Textbook example, page 12",
      code: "R(Student, Subject, Teacher)",
      explanation:
        "(Student, Subject) is the candidate key, but Teacher → Subject holds. This satisfies 3NF because Subject is a prime attribute, yet violates BCNF because Teacher is not a superkey.",
    },
    citation: "DBMS_Unit3_Notes.pdf, p.12",
  },
  {
    keys: ["b+", "b-tree", "btree", "b tree", "index"],
    docId: "d1",
    heading: "B+ trees keep all data in the leaves",
    body: "In a B-Tree, keys and records can live in any node. A B+ Tree stores records only in leaf nodes and links the leaves together, so range scans walk the leaf chain without going back up the tree. Internal nodes hold only keys, so more fit per page and the tree stays shallower.",
    citation: "DBMS_Unit3_Notes.pdf, p.27",
  },
  {
    keys: ["deadlock", "banker", "avoidance", "detection"],
    docId: "d2",
    heading: "Avoidance plans ahead, detection cleans up after",
    body: "Deadlock avoidance (for example the Banker's algorithm) checks every resource request and only grants it if the system stays in a safe state. Detection lets requests through freely, periodically builds a wait-for graph, and recovers by killing or rolling back a process when it finds a cycle.",
    snippet: {
      label: "Coffman conditions, page 6",
      code: "mutual exclusion · hold and wait · no preemption · circular wait",
      explanation: "All four must hold for a deadlock. Prevention breaks one of them by design.",
    },
    citation: "Operating_Systems_Concurrency.pdf, p.6",
  },
  {
    keys: ["semaphore", "mutex", "race", "critical section"],
    docId: "d2",
    heading: "A mutex has an owner, a semaphore has a count",
    body: "A mutex is a lock that only the thread holding it may release, used to protect one critical section. A counting semaphore tracks how many units of a resource are free; any thread may signal it. A binary semaphore behaves like a lock but without ownership.",
    citation: "Operating_Systems_Concurrency.pdf, p.11",
  },
  {
    keys: ["overfit", "bias", "variance", "regulariz"],
    docId: "d3",
    heading: "Overfitting is low bias, high variance",
    body: "An overfit model learns noise in the training set: training error is low but test error is high. Fixes from your question bank: more data, simpler models, L1/L2 regularization, dropout, and early stopping using a validation set.",
    citation: "Machine_Learning_QB.pdf, p.9",
  },
  {
    keys: ["rag", "fine-tun", "fine tun", "retrieval"],
    docId: "d3",
    heading: "RAG looks things up, fine-tuning changes the model",
    body: "Retrieval-augmented generation fetches relevant passages at question time and gives them to the model as context, so answers can cite sources and stay current. Fine-tuning updates the model's weights on new examples, which changes style and behaviour but is costly to refresh.",
    citation: "Machine_Learning_QB.pdf, p.31",
  },
  {
    keys: ["iaas", "paas", "saas", "service model"],
    docId: "d4",
    heading: "IaaS, PaaS and SaaS differ in who manages what",
    body: "IaaS gives you virtual machines, storage and networks; you manage the OS upward. PaaS also manages the runtime and OS, so you only deploy code. SaaS is a finished application you just use.",
    citation: "Cloud_Computing_Notes.pdf, p.4",
  },
  {
    keys: ["public cloud", "private cloud", "hybrid", "deployment model"],
    docId: "d4",
    heading: "Four cloud deployment models",
    body: "Public clouds are shared and run by a provider. Private clouds serve one organization. Community clouds are shared by organizations with common needs. Hybrid clouds connect a private cloud to a public one so workloads can move between them.",
    citation: "Cloud_Computing_Notes.pdf, p.8",
  },
];

// Question bank for generating quizzes and flashcards per document.
export const bank = {
  d1: [
    { q: "A relation is in BCNF when, for every FD X → Y:", options: ["X is a superkey", "Y is a prime attribute", "X is a candidate key attribute", "Y is part of the primary key"], answer: 0, why: "BCNF requires every determinant to be a superkey (p.12)." },
    { q: "Which property is always preserved by BCNF decomposition?", options: ["Dependency preservation", "Lossless join", "Both", "Neither"], answer: 1, why: "BCNF decomposition is always lossless, but may lose dependencies (p.14)." },
    { q: "A prime attribute is one that…", options: ["Is a foreign key", "Belongs to some candidate key", "Has no nulls", "Is indexed"], answer: 1, why: "Prime attributes appear in at least one candidate key (p.10)." },
    { q: "In a B+ Tree, records are stored in…", options: ["Root only", "Internal nodes", "Leaf nodes", "Any node"], answer: 2, why: "Only leaves hold records; they are linked for range scans (p.27)." },
    { q: "2NF removes which kind of dependency?", options: ["Transitive", "Partial", "Multivalued", "Join"], answer: 1, why: "2NF removes partial dependencies on part of a composite key (p.8)." },
  ],
  d2: [
    { q: "Which is NOT a Coffman condition for deadlock?", options: ["Mutual exclusion", "Hold and wait", "Preemption", "Circular wait"], answer: 2, why: "The condition is NO preemption (p.6)." },
    { q: "The Banker's algorithm is used for deadlock…", options: ["Prevention", "Avoidance", "Detection", "Recovery"], answer: 1, why: "It grants requests only if the state stays safe (p.7)." },
    { q: "Who may release a mutex?", options: ["Any thread", "Only the owner", "The kernel only", "The scheduler"], answer: 1, why: "Mutexes have ownership; semaphores do not (p.11)." },
    { q: "A wait-for graph with a cycle means…", options: ["Starvation", "A deadlock", "A race condition", "Thrashing"], answer: 1, why: "With single-instance resources a cycle means deadlock (p.9)." },
  ],
  d3: [
    { q: "Overfitting usually shows as…", options: ["High train and test error", "Low train, high test error", "High train, low test error", "Low train and test error"], answer: 1, why: "The model fits noise in the training data (p.9)." },
    { q: "Which technique reduces overfitting?", options: ["More epochs", "Dropout", "Removing validation set", "Larger learning rate"], answer: 1, why: "Dropout is a regularizer (p.12)." },
    { q: "RAG improves answers by…", options: ["Changing model weights", "Retrieving context at query time", "Using a bigger tokenizer", "Training longer"], answer: 1, why: "Retrieval adds relevant passages as context (p.31)." },
    { q: "Precision is…", options: ["TP / (TP + FN)", "TP / (TP + FP)", "TN / (TN + FP)", "(TP+TN) / all"], answer: 1, why: "Precision = TP / (TP + FP) (p.18)." },
  ],
  d4: [
    { q: "In PaaS, the customer manages…", options: ["Hardware", "The OS", "Their application code", "The hypervisor"], answer: 2, why: "PaaS manages OS and runtime for you (p.4)." },
    { q: "A cloud shared by organizations with common concerns is a…", options: ["Public cloud", "Private cloud", "Community cloud", "Hybrid cloud"], answer: 2, why: "That's the community model (p.8)." },
    { q: "Elasticity means…", options: ["Fixed capacity", "Scaling resources up and down with demand", "Data replication", "Multi-tenancy"], answer: 1, why: "Elastic systems scale with load (p.3)." },
  ],
};

export const cardBank = {
  d1: [
    ["When is a relation in BCNF?", "For every functional dependency X → Y, X is a superkey."],
    ["Does BCNF decomposition always preserve dependencies?", "No. It is always lossless-join, but dependency preservation is not guaranteed."],
    ["What is a prime attribute?", "An attribute that belongs to at least one candidate key."],
    ["What does 2NF remove?", "Partial dependencies of non-prime attributes on part of a composite key."],
    ["Why do B+ Trees link their leaves?", "So range queries can scan leaves in order without revisiting internal nodes."],
  ],
  d2: [
    ["List the four Coffman conditions.", "Mutual exclusion, hold and wait, no preemption, circular wait."],
    ["What does the Banker's algorithm check?", "That granting a request leaves the system in a safe state."],
    ["Mutex vs semaphore?", "A mutex has an owner and protects one section; a semaphore is a counter anyone can signal."],
  ],
  d3: [
    ["What is overfitting?", "Low training error but high test error: the model learned noise."],
    ["Precision formula?", "TP / (TP + FP)"],
    ["Recall formula?", "TP / (TP + FN)"],
  ],
  d4: [
    ["IaaS vs PaaS?", "IaaS: you manage OS and up. PaaS: you manage only your app and data."],
    ["Name the four deployment models.", "Public, private, community, hybrid."],
    ["What is elasticity?", "Automatically scaling resources up and down with demand."],
  ],
};

export function seed() {
  const cards = [];
  let n = 0;
  for (const [docId, list] of Object.entries(cardBank)) {
    if (docId === "d4") continue;
    list.forEach(([front, back], i) =>
      cards.push({ id: `f${++n}`, docId, front, back, box: i % 3 === 0 ? 3 : i % 3, due: ago(-(i % 3)), createdAt: ago(3 + i) }),
    );
  }
  const minutes = [40, 25, 0, 55, 30, 45, 20, 0, 35, 60, 50, 25, 40, 0];
  return {
    profile: { name: "Shrey", full: "Shrey Chauhan", program: "BTech CSE · SVIT" },
    settings: { goalMinutes: 60, dailyQuestions: 50 },
    xp: 1020,
    documents: [
      { id: "d1", name: "DBMS_Unit3_Notes.pdf", subject: "DBMS", size: 4.2, pages: 42, read: 18, addedAt: ago(2), status: "ready" },
      { id: "d2", name: "Operating_Systems_Concurrency.pdf", subject: "OS", size: 1.8, pages: 18, read: 6, addedAt: ago(1), status: "ready" },
      { id: "d3", name: "Machine_Learning_QB.pdf", subject: "ML", size: 3.1, pages: 36, read: 30, addedAt: ago(5), status: "ready" },
      { id: "d4", name: "Cloud_Computing_Notes.pdf", subject: "Cloud", size: 2.6, pages: 28, read: 0, addedAt: ago(0, 0.2), status: "ready" },
    ],
    lastOpened: { docId: "d1", at: ago(2) },
    chats: [
      { id: "c1", title: "DBMS normalization forms", docId: "d1", updatedAt: ago(0, 2) },
      { id: "c2", title: "Deadlock avoidance vs detection", docId: "d2", updatedAt: ago(1) },
    ],
    messages: {
      c1: [
        { id: "m1", role: "assistant", kind: "intro", text: "I've indexed DBMS_Unit3_Notes.pdf (42 pages). Ask me to explain a concept, compare normal forms, or quiz you on decomposition rules." },
        { id: "m2", role: "user", text: "What's the main difference between 3NF and BCNF? Use an example from my notes." },
        { id: "m3", role: "assistant", kind: "synthesis", ...knowledge[0], keys: undefined, docId: undefined },
      ],
      c2: [
        { id: "m4", role: "user", text: "Deadlock avoidance vs detection?" },
        { id: "m5", role: "assistant", kind: "synthesis", ...knowledge[2], keys: undefined, docId: undefined },
      ],
    },
    flashcards: cards,
    quizzes: [
      { id: "q1", title: "DBMS Unit 3 check", docId: "d1", questions: bank.d1, createdAt: ago(4) },
      { id: "q2", title: "OS concurrency basics", docId: "d2", questions: bank.d2, createdAt: ago(2) },
    ],
    results: [
      { id: "r1", quizId: "q1", score: 3, total: 5, at: ago(4) },
      { id: "r2", quizId: "q2", score: 3, total: 4, at: ago(2) },
      { id: "r3", quizId: "q1", score: 4, total: 5, at: ago(1) },
    ],
    exams: [
      { id: "e1", name: "Cloud Computing", subject: "Cloud", date: ahead(11) },
      { id: "e2", name: "Machine Learning", subject: "ML", date: ahead(14) },
      { id: "e3", name: "Database Systems", subject: "DBMS", date: ahead(18) },
      { id: "e4", name: "Operating Systems", subject: "OS", date: ahead(22) },
    ],
    tasks: [
      { id: "t1", title: "Revise normal forms (p.8–14)", subject: "DBMS", date: dayKey(new Date(), 0), done: true },
      { id: "t2", title: "Do 10 flashcards", subject: "OS", date: dayKey(new Date(), 0), done: false },
      { id: "t3", title: "Read deployment models", subject: "Cloud", date: dayKey(new Date(), 1), done: false },
      { id: "t4", title: "ML question bank Q1–Q15", subject: "ML", date: dayKey(new Date(), 2), done: false },
    ],
    // minutes studied per day, keyed by YYYY-MM-DD
    sessions: Object.fromEntries(minutes.map((m, i) => [dayKey(new Date(), i - 13), m]).filter(([, m]) => m > 0)),
    // questions asked per day
    questions: { [dayKey(new Date(), 0)]: 6 },
    activity: [
      { id: "a1", type: "chat", title: "DBMS normalization forms", sub: "You asked a question", at: ago(0, 2) },
      { id: "a2", type: "doc", title: "Cloud_Computing_Notes.pdf", sub: "Uploaded a document", at: ago(0, 0.2) },
      { id: "a3", type: "quiz", title: "DBMS Unit 3 check", sub: "Scored 4 / 5", at: ago(1) },
      { id: "a4", type: "chat", title: "Deadlock avoidance vs detection", sub: "AI gave an answer", at: ago(1, 3) },
    ],
  };
}
