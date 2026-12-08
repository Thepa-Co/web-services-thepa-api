CREATE TABLE movies (
  id text PRIMARY KEY,
  title text NOT NULL CHECK (length(trim(title)) > 0),
  duration integer NOT NULL CHECK (duration > 0),
  genre text NOT NULL CHECK (length(trim(genre)) > 0),
  release_date date NOT NULL,
  synopsis text NOT NULL CHECK (length(trim(synopsis)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
