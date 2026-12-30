-- KollyQuiz: playable packs sit under Movies, Music and Cricket.
ALTER TABLE topics ADD COLUMN category TEXT NOT NULL DEFAULT 'movies';
ALTER TABLE topics ADD COLUMN blurb TEXT NOT NULL DEFAULT '';
ALTER TABLE questions ADD COLUMN bonus INTEGER NOT NULL DEFAULT 0;

UPDATE questions SET topic_id = 'movies-mix' WHERE topic_id = 'movies';
UPDATE questions SET topic_id = 'music-mix' WHERE topic_id = 'music';
UPDATE topic_xp SET topic_id = 'movies-mix' WHERE topic_id = 'movies';
UPDATE topic_xp SET topic_id = 'music-mix' WHERE topic_id = 'music';
UPDATE weekly_scores SET board = 'movies-mix' WHERE board = 'movies';
UPDATE weekly_scores SET board = 'music-mix' WHERE board = 'music';
UPDATE matches SET topic_id = 'movies-mix' WHERE topic_id = 'movies';
UPDATE matches SET topic_id = 'music-mix' WHERE topic_id = 'music';

-- Hard questions in the old mixed banks become the bonus pool.
UPDATE questions SET bonus = 1 WHERE topic_id IN ('movies-mix', 'music-mix', 'cricket') AND difficulty = 3;

DELETE FROM topics;
INSERT INTO topics (id, name, sort, category, blurb) VALUES
  ('movies-mix', 'Kollywood Mix', 1, 'movies', 'Common questions from across Tamil cinema'),
  ('vada-chennai', 'Vada Chennai', 2, 'movies', 'The 2018 North Chennai gang saga'),
  ('vikram', 'Vikram', 3, 'movies', 'The 2022 black-ops thriller'),
  ('96', '96', 4, 'movies', 'The 2018 school-reunion romance'),
  ('music-mix', 'Music Mix', 5, 'music', 'Songs and composers across Tamil cinema'),
  ('roja', 'Roja', 6, 'music', 'A. R. Rahman''s 1992 debut soundtrack'),
  ('cricket', 'Cricket', 7, 'cricket', 'Rules, World Cups and famous records');
