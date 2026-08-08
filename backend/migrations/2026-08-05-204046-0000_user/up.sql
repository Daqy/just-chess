-- Your SQL goes here
CREATE TABLE users (
   id INT8 PRIMARY KEY,
   username VARCHAR(30) NOT NULL UNIQUE,
   email TEXT NOT NULL UNIQUE,
   password_hash TEXT NOT NULL,
   rating INT8 NOT NULL DEFAULT 1000,
   created TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
