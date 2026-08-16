-- Your SQL goes here
CREATE TABLE pieces (
  id INT8 PRIMARY KEY,
  belongs_to INT8 REFERENCES games(id) NOT NULL,
  position VARCHAR(30) NOT NULL,
  state VARCHAR(30) NOT NULL,
  team VARCHAR(30) NOT NULL,
  type VARCHAR(30) NOT NULL
);
