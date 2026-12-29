CREATE TABLE users (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  avatar INTEGER NOT NULL DEFAULT 0,
  google_sub TEXT UNIQUE,          -- NULL for guests
  email TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE topics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL
);
INSERT INTO topics (id, name, sort) VALUES ('movies', 'Movies', 1), ('cricket', 'Cricket', 2), ('music', 'Music', 3);

CREATE TABLE questions (
  id INTEGER PRIMARY KEY,
  topic_id TEXT NOT NULL,
  text TEXT NOT NULL,
  options TEXT NOT NULL,           -- JSON array of 4 strings
  correct INTEGER NOT NULL CHECK (correct BETWEEN 0 AND 3),
  difficulty INTEGER NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 3),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'disabled')),
  source TEXT NOT NULL DEFAULT 'admin' CHECK (source IN ('admin', 'import', 'player')),
  norm TEXT NOT NULL,              -- significant words, for duplicate warnings
  created_by TEXT,
  created_at INTEGER NOT NULL,
  played INTEGER NOT NULL DEFAULT 0,
  answered_right INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX questions_pick ON questions(status, topic_id);
CREATE INDEX questions_norm ON questions(norm);

CREATE TABLE matches (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  question_ids TEXT NOT NULL,      -- JSON array, used to avoid recent repeats
  ended_at INTEGER NOT NULL
);

CREATE TABLE match_players (
  match_id TEXT NOT NULL,
  seat INTEGER NOT NULL,
  user_id TEXT,                    -- NULL for bots
  opponent_key TEXT NOT NULL,      -- 'bot', 'guest-friend' or a user id; daily limits count by this
  nickname TEXT NOT NULL,
  score INTEGER NOT NULL,
  outcome TEXT NOT NULL,
  points INTEGER NOT NULL,         -- leaderboard points
  xp INTEGER NOT NULL,
  ended_at INTEGER NOT NULL,
  PRIMARY KEY (match_id, seat)
);
CREATE INDEX match_players_user ON match_players(user_id, ended_at);

CREATE TABLE weekly_scores (
  week TEXT NOT NULL,              -- Monday's date in India time
  board TEXT NOT NULL,             -- topic id or 'overall'
  user_id TEXT NOT NULL,
  points INTEGER NOT NULL,
  PRIMARY KEY (week, board, user_id)
);
CREATE INDEX weekly_scores_rank ON weekly_scores(week, board, points DESC);

CREATE TABLE topic_xp (
  user_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  xp INTEGER NOT NULL,
  PRIMARY KEY (user_id, topic_id)
);

CREATE TABLE reports (
  question_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (question_id, user_id)
);
