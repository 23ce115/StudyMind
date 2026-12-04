CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE users (
  id              varchar(16) PRIMARY KEY,
  email           varchar(200) NOT NULL UNIQUE,
  password_hash   varchar(100) NOT NULL,
  name            varchar(80)  NOT NULL,
  full_name       varchar(160) NOT NULL,
  program         varchar(160),
  goal_minutes    int NOT NULL DEFAULT 60,
  daily_questions int NOT NULL DEFAULT 50,
  xp              int NOT NULL DEFAULT 0,
  onboarded       boolean NOT NULL DEFAULT false,
  last_planned_on date,
  last_doc_id     varchar(16),
  last_doc_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE documents (
  id         varchar(16) PRIMARY KEY,
  user_id    varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       varchar(255) NOT NULL,
  subject    varchar(80)  NOT NULL,
  size_mb    double precision NOT NULL DEFAULT 0,
  pages      int NOT NULL DEFAULT 0,
  read_pages int NOT NULL DEFAULT 0,
  status     varchar(20) NOT NULL DEFAULT 'processing',
  error      text,
  file_path  text,
  added_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON documents(user_id);

-- Text chunks of each document. Embedding dimension is left open so the
-- AI provider can be swapped without a migration.
CREATE TABLE chunks (
  id          bigserial PRIMARY KEY,
  document_id varchar(16) NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id     varchar(16) NOT NULL,
  page        int NOT NULL,
  idx         int NOT NULL,
  content     text NOT NULL,
  tsv         tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
  embedding   vector
);
CREATE INDEX ON chunks(document_id);
CREATE INDEX ON chunks(user_id);
CREATE INDEX chunks_tsv ON chunks USING gin(tsv);

CREATE TABLE chats (
  id         varchar(16) PRIMARY KEY,
  user_id    varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      varchar(200) NOT NULL,
  doc_id     varchar(16) REFERENCES documents(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE messages (
  id         varchar(16) PRIMARY KEY,
  chat_id    varchar(16) NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role       varchar(16) NOT NULL,
  kind       varchar(16),
  text       text,
  heading    text,
  body       text,
  snippet    jsonb,
  citation   text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON messages(chat_id, created_at);

CREATE TABLE flashcards (
  id          varchar(16) PRIMARY KEY,
  user_id     varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_id      varchar(16) REFERENCES documents(id) ON DELETE CASCADE,
  front       text NOT NULL,
  back        text NOT NULL,
  box         int NOT NULL DEFAULT 1,
  due         timestamptz NOT NULL DEFAULT now(),
  created_at  timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX ON flashcards(user_id);

CREATE TABLE quizzes (
  id         varchar(16) PRIMARY KEY,
  user_id    varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_id     varchar(16) REFERENCES documents(id) ON DELETE SET NULL,
  subject    varchar(80),
  title      varchar(255) NOT NULL,
  questions  jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE quiz_results (
  id      varchar(16) PRIMARY KEY,
  user_id varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id varchar(16) NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  subject varchar(80),
  score   int NOT NULL,
  total   int NOT NULL,
  at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE mind_maps (
  id         varchar(16) PRIMARY KEY,
  user_id    varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_id     varchar(16) REFERENCES documents(id) ON DELETE SET NULL,
  title      varchar(255) NOT NULL,
  data       jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---- Planner inputs ----
CREATE TABLE subjects (
  id          varchar(16) PRIMARY KEY,
  user_id     varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        varchar(80) NOT NULL,
  weakness    int NOT NULL DEFAULT 3,
  total_units int NOT NULL DEFAULT 5,
  units_done  int NOT NULL DEFAULT 0,
  topics      jsonb NOT NULL DEFAULT '[]',
  missed      int NOT NULL DEFAULT 0,
  UNIQUE (user_id, name)
);
CREATE TABLE time_slots (
  id         varchar(16) PRIMARY KEY,
  user_id    varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day        int NOT NULL,          -- 1 = Monday ... 7 = Sunday
  start_time time NOT NULL,
  end_time   time NOT NULL
);
CREATE TABLE exams (
  id       varchar(16) PRIMARY KEY,
  user_id  varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name     varchar(160) NOT NULL,
  subject  varchar(80)  NOT NULL,
  date     date NOT NULL
);
CREATE TABLE tasks (
  id             varchar(16) PRIMARY KEY,
  user_id        varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title          varchar(255) NOT NULL,
  detail         text,
  subject        varchar(80),
  date           date NOT NULL,
  start_time     time,
  end_time       time,
  minutes        int,
  kind           varchar(16),
  unit           int,
  completes_unit boolean NOT NULL DEFAULT false,
  done           boolean NOT NULL DEFAULT false,
  auto           boolean NOT NULL DEFAULT false
);
CREATE INDEX ON tasks(user_id, date);

-- ---- Progress ----
CREATE TABLE study_days (
  user_id   varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day       date NOT NULL,
  minutes   int NOT NULL DEFAULT 0,
  questions int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
CREATE TABLE activity (
  id      varchar(16) PRIMARY KEY,
  user_id varchar(16) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type    varchar(16) NOT NULL,
  title   varchar(255) NOT NULL,
  sub     varchar(255),
  at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON activity(user_id, at DESC);
