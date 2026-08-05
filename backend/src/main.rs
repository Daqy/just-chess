mod controllers;

use std::{
  collections::{HashMap, HashSet},
  sync::{Arc, Mutex},
};

use axum::{Router, routing};
use serde::{Deserialize, Serialize};
use tokio::sync::broadcast;
use tower_http::trace::{DefaultMakeSpan, DefaultOnResponse, TraceLayer};
use tracing::Level;

use crate::controllers::chess;

struct AppState {
  rooms: Mutex<HashMap<String, RoomState>>,
}

#[derive(Eq, Hash, PartialEq, Clone, Debug, Serialize, Deserialize)]
enum UserRole {
  Player(String), // String represents the team color, e.g., "white" or "black"
  Spectator,
}

#[derive(Eq, Hash, PartialEq, Clone, Debug, Serialize, Deserialize)]
struct User {
  id: i64,
  role: UserRole,
}

struct RoomState {
  /// Previously stored in AppState
  user_set: HashSet<User>,
  /// Previously created in main.
  tx: broadcast::Sender<String>,
}

impl RoomState {
  fn contains_user(&self, user_id: i64) -> bool {
    self.user_set.iter().any(|user| user.id == user_id)
  }
}

impl RoomState {
  fn new() -> Self {
    Self {
      // Track usernames per room rather than globally.
      user_set: HashSet::new(),
      // Create a new channel for every room
      tx: broadcast::channel(100).0,
    }
  }
}

#[tokio::main]
async fn main() {
  let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();

  let state = Arc::new(AppState {
    rooms: Mutex::new(HashMap::new()),
  });

  let app = Router::new()
    .route("/hello-world", routing::get(|| async { "Hello, World!" }))
    .route("/ws", routing::any(chess::handler))
    .with_state(state)
    .layer(
      TraceLayer::new_for_http()
        .make_span_with(DefaultMakeSpan::new().level(Level::INFO))
        .on_response(DefaultOnResponse::new().level(Level::INFO)),
    );

  println!("Server listening on: {} ", listener.local_addr().unwrap());

  tracing_subscriber::fmt()
    .with_max_level(Level::INFO)
    .with_target(false)
    .compact()
    .init();

  axum::serve(listener, app).await.unwrap();
}
