use axum::{
  Json,
  http::StatusCode,
  response::{IntoResponse, Response},
};
use serde_json::json;
use strum_macros::AsRefStr;
use thiserror::Error;
use tracing::error;

#[derive(Error, Debug, AsRefStr)]
pub enum AppError {
  #[error("Username already exist")]
  NameExist,

  #[error("Email already exist")]
  EmailExist,

  #[error("Incorrect username or password were entered")]
  IncorrectCredentials,

  #[error("Token is not valid or missing")]
  InvalidToken,

  #[error("Token is not valid or missing")]
  InvalidJWToken(#[from] jsonwebtoken::errors::Error),

  #[error("User is already in a game")]
  GameInProgress,

  #[error("Unable to find game")]
  InvalidGameId,

  #[error("User hasn't played in any games")]
  NoGameFound,

  #[error("User doesn't exist")]
  NoUserFound,

  #[error("No pieces found for game, game was incorrectly created")]
  NoPiecesFoundForGame,

  #[error("Server error")]
  SocketNotFound,

  #[error("Error occured with database")]
  Database(#[from] diesel::result::Error),
}

pub struct ErrorMessage(StatusCode, String);

impl IntoResponse for ErrorMessage {
  fn into_response(self) -> Response {
    let ErrorMessage(code, message) = self;
    (code, Json(json!({"message": &message}))).into_response()
  }
}

impl IntoResponse for AppError {
  fn into_response(self) -> Response {
    match self {
      AppError::Database(ref inner) => {
        error!("{}: {}", "[AppError]", inner);
        ErrorMessage(StatusCode::INTERNAL_SERVER_ERROR, self.to_string())
      }
      _ => ErrorMessage(StatusCode::BAD_REQUEST, self.to_string()),
    }
    .into_response()
  }
}

#[derive(serde::Serialize)]
pub struct SocketErrorMessage {
  pub event: String,
  pub reason: String,
}
