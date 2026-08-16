-- Your SQL goes here
CREATE TABLE moves (
  id INT8 PRIMARY KEY,
  belongs_to INT8 REFERENCES pieces(id) NOT NULL,
  move VARCHAR(30) NOT NULL,
  moved TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
