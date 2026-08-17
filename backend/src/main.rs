mod constants;
mod controllers;
mod default_pieces;
mod error;
mod models;

use std::{
  collections::{HashMap, HashSet},
  env,
  sync::{Arc, Mutex},
};

use axum::{Router, middleware, routing};
use diesel_async::{
  AsyncPgConnection,
  pooled_connection::{AsyncDieselConnectionManager, deadpool::Pool},
};
use dotenvy::dotenv;
use serde::{Deserialize, Serialize};
use tokio::sync::broadcast;
use tower_http::trace::{DefaultMakeSpan, DefaultOnResponse, TraceLayer};
use tracing::Level;

use crate::controllers::{chess, user};

struct AppState {
  pool: Pool<AsyncPgConnection>,
  rooms: Mutex<HashMap<String, RoomState>>,
}

#[derive(Eq, Hash, PartialEq, Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Team {
  White,
  Black,
}

#[derive(Eq, Hash, PartialEq, Clone, Debug, Serialize, Deserialize)]
enum UserRole {
  Player(Team), // String represents the team color, e.g., "white" or "black"
  Spectator,
  Determine,
}

#[derive(Eq, Hash, PartialEq, Clone, Debug, Serialize, Deserialize)]
struct User {
  id: i64,
  username: Option<String>,
  role: UserRole,
}

impl Team {
  fn as_str(self) -> &'static str {
    match self {
      Team::White => "white",
      Team::Black => "black",
    }
  }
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
async fn main() -> Result<(), anyhow::Error> {
  let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();

  let pool = establish_connection().await?;

  let state = Arc::new(AppState {
    pool,
    rooms: Mutex::new(HashMap::new()),
  });

  let auth_routes = Router::new()
    .route("/get-user", routing::get(user::get))
    .route("/create-game", routing::post(chess::create))
    .route("/join-game", routing::post(chess::join))
    .route("/latest-game", routing::get(chess::latest_game))
    .route("/logout", routing::post(user::logout))
    .layer(middleware::from_fn_with_state(
      Arc::clone(&state),
      user::verify,
    ));

  let app = Router::new()
    .nest(
      "/api",
      Router::new()
        .route("/hello-world", routing::get(|| async { "Hello, World!" }))
        .route("/register", routing::post(user::create))
        .route("/login", routing::post(user::login))
        .route("/room", routing::any(chess::game))
        .route("/games", routing::any(chess::games))
        .merge(auth_routes)
        .with_state(state),
    )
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

  Ok(())
}

async fn establish_connection() -> Result<Pool<AsyncPgConnection>, anyhow::Error> {
  dotenv().ok();
  let database_url = env::var("DATABASE_URL").expect("DATABASE_URL must be set");

  let config = AsyncDieselConnectionManager::<AsyncPgConnection>::new(&database_url);
  Ok(Pool::builder(config).build()?)
}
