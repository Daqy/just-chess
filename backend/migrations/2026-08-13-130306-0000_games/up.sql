-- Your SQL goes here
CREATE TABLE games (
   id INT8 PRIMARY KEY,
   belongs_to INT8 REFERENCES users(id) NOT NULL,
   state VARCHAR(30) NOT NULL,
   result VARCHAR(30),
   white_team INT8 REFERENCES users(id),
   black_team INT8 REFERENCES users(id),
   turn VARCHAR(30) NOT NULL DEFAULT 'white',
   length_of_game INT8 NOT NULL,
   increments INT8 NOT NULL,
   created TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
