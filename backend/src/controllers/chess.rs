use std::sync::Arc;

use axum::{
  Extension, Json,
  extract::{Path, State},
  http::StatusCode,
};
use axum_extra::extract::CookieJar;
use chrono::NaiveTime;
use futures::future::join_all;
use jsonwebtoken::decode_header;
use serde::{Deserialize, Serialize};
use serde_json::json;
use snowflaked::Generator;
use socketioxide::extract::{Data, SocketRef};
use tracing::info;

use crate::{
  AppState, Team, UserRole,
  constants::CONSTANTS,
  default_pieces::get_default_positions,
  error::{AppError, SocketErrorMessage},
  models::{
    chess::{self, Chess, UpdateGame},
    pieces::{self, Moves, NewMove, NewPiece, Pieces, UpdatePiece},
    user::{self, User},
  },
};

#[derive(Serialize, Deserialize, Debug, Clone)]
struct Move {
  gameid: String,
  id: String,
  from: String,
  to: String,
  team: String,
  piece: String,
  clock: Option<GameClock>,
  turn: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct CastleMovePieceInfo {
  id: String,
  from: String,
  to: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct CastleMove {
  gameid: String,
  king: CastleMovePieceInfo,
  castle: CastleMovePieceInfo,
  team: String,
  clock: Option<GameClock>,
  turn: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct PromoteData {
  gameid: String,
  id: String,
  position: String,
  piece: String,
  team: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct PromoteDataReturn {
  id: String,
  position: String,
  piece: String,
  team: String,
  new_id: String,
  turn: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct KillData {
  gameid: String,
  id: String,
  attacking_id: String,
  from: String,
  to: String,
  turn: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct CheckmateData {
  gameid: String,
  team: Team,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct GameClock {
  white_time: NaiveTime,
  black_time: NaiveTime,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct Player {
  username: String,
  rating: i64,
}

#[derive(Deserialize, Debug)]
pub struct GameParameters {
  pub id: Option<String>,
}

#[derive(Deserialize, Serialize, Debug)]
pub struct Players {
  white_team: Option<Player>,
  black_team: Option<Player>,
}
#[derive(Deserialize, Serialize, Debug)]
pub struct GetGameResponse {
  game: Chess,
  pieces: Vec<Pieces>,
  moves_made: Vec<Moves>,
  players: Players,
  role: UserRole,
}

pub async fn get(
  State(state): State<Arc<AppState>>,
  cookies: CookieJar,
  Path(params): Path<GameParameters>,
) -> Result<(StatusCode, Json<GetGameResponse>), AppError> {
  let id = params
    .id
    .ok_or(AppError::InvalidGameId)?
    .parse::<i64>()
    .map_err(|_| AppError::InvalidGameId)?;

  let game = chess::get_game_by_id(&state.pool, id)
    .await?
    .ok_or(AppError::NoGameFound)?;

  let pieces = pieces::get_pieces_by_game_id(&state.pool, id)
    .await?
    .ok_or(AppError::NoPiecesFoundForGame)?;

  let moves_made = pieces::get_moves_by_pieces_id(
    &state.pool,
    pieces
      .clone()
      .into_iter()
      .map(|piece| piece.id)
      .collect::<Vec<i64>>(),
  )
  .await?
  .unwrap_or(Vec::new());

  let w_player: Option<User> = if game.white_team.is_some() {
    user::get_user_by_id(&state.pool, game.white_team.unwrap()).await?
  } else {
    None
  };

  let b_player: Option<User> = if game.black_team.is_some() {
    user::get_user_by_id(&state.pool, game.black_team.unwrap()).await?
  } else {
    None
  };

  let role = match cookies.get("token") {
    Some(token) => match decode_header(token.value())?.kid {
      Some(id) => {
        let user_id = id.parse::<i64>().unwrap();

        if game.white_team.is_some() && game.white_team.unwrap() == user_id {
          UserRole::Player(Team::White)
        } else if game.black_team.is_some() && game.black_team.unwrap() == user_id {
          UserRole::Player(Team::Black)
        } else {
          UserRole::Spectator
        }
      }
      None => UserRole::Spectator,
    },
    None => UserRole::Spectator,
  };

  Ok((
    StatusCode::OK,
    Json(GetGameResponse {
      game,
      pieces,
      moves_made,
      players: Players {
        white_team: match w_player {
          Some(player) => Some(Player {
            username: player.username,
            rating: player.rating,
          }),
          None => None,
        },
        black_team: match b_player {
          Some(player) => Some(Player {
            username: player.username,
            rating: player.rating,
          }),
          None => None,
        },
      },
      role,
    }),
  ))
}

#[derive(Serialize, Deserialize)]
pub struct CreateGame {
  team: Team,
  length: i64,
  increments: i64,
}

#[axum::debug_handler]
pub async fn create(
  State(state): State<Arc<AppState>>,
  Extension(user): Extension<user::User>,
  Json(input): Json<CreateGame>,
) -> Result<(StatusCode, Json<Chess>), AppError> {
  let latest_game = chess::get_game_by_user_id(&state.pool, user.id).await?;
  if latest_game.is_some() && latest_game.unwrap().state != CONSTANTS.finished {
    return Err(AppError::GameInProgress);
  };

  let mut generator = Generator::new(0);

  let game = chess::create(
    &state.pool,
    &chess::NewGame {
      id: generator.generate(),
      belongs_to: user.id,
      state: CONSTANTS.awaiting.to_string(),
      result: None,
      length_of_game: input.length,
      increments: input.increments,
      black_team: match input.team {
        Team::Black => Some(user.id),
        _ => None,
      },
      white_team: match input.team {
        Team::White => Some(user.id),
        _ => None,
      },
    },
  )
  .await?;

  let chess_pieces = get_default_positions(game.id);
  let _ = pieces::create_pieces(&state.pool, &chess_pieces).await?;

  let _ = state
    .socket
    .of("/games")
    .ok_or(AppError::SocketNotFound)?
    .within("games-room")
    .emit(
      "game-created",
      &game.clone().userify(&state.pool).await.unwrap(),
    )
    .await;

  Ok((StatusCode::OK, Json(game)))
}

#[derive(Serialize, Deserialize)]
pub struct JoinGame {
  id: String,
}
pub async fn join(
  State(state): State<Arc<AppState>>,
  Extension(user): Extension<user::User>,
  Json(input): Json<JoinGame>,
) -> Result<(StatusCode, Json<Chess>), AppError> {
  let latest_game = chess::get_game_by_user_id(&state.pool, user.id).await?;
  if latest_game.is_some() && latest_game.unwrap().state != CONSTANTS.finished {
    return Err(AppError::GameInProgress);
  };

  let game_id = input
    .id
    .parse::<i64>()
    .map_err(|_| AppError::InvalidGameId)?;

  let game = chess::get_game_by_id(&state.pool, game_id)
    .await?
    .ok_or(AppError::InvalidGameId)?;

  let game = chess::update_game(
    &state.pool,
    game.id,
    &chess::UpdateGame {
      state: Some(CONSTANTS.ongoing.to_string()),
      result: None,
      turn: None,
      white_team: if game.white_team.is_none() {
        Some(user.id)
      } else {
        None
      },
      black_team: if game.black_team.is_none() {
        Some(user.id)
      } else {
        None
      },
    },
  )
  .await?;

  Ok((StatusCode::OK, Json(game)))
}

#[derive(Serialize, Deserialize)]
pub struct LatestGame {
  id: String,
}
pub async fn latest_game(
  State(state): State<Arc<AppState>>,
  Extension(user): Extension<user::User>,
) -> Result<(StatusCode, Json<LatestGame>), AppError> {
  let game = chess::get_game_by_user_id(&state.pool, user.id)
    .await?
    .ok_or(AppError::NoGameFound)?;

  if game.state == CONSTANTS.finished.to_string() {
    return Err(AppError::NoGameFound);
  }

  Ok((
    StatusCode::OK,
    Json(LatestGame {
      id: game.id.to_string(),
    }),
  ))
}

pub async fn games(socket: SocketRef, state: Arc<AppState>) {
  info!("[SOCKET] socket connected: {}", socket.id);

  socket.on("get-games", async move |socket: SocketRef| {
    socket.leave_all();
    socket.join("games-room");

    let games = chess::get_games_by_state(&state.pool, CONSTANTS.awaiting.to_string()).await;
    if games.is_err() {
      let _ = socket.emit("games", &Vec::<Chess>::new());
      return;
    };

    let games = games.unwrap();
    if games.is_none() {
      let _ = socket.emit("games", &Vec::<Chess>::new());
      return;
    }

    let games = join_all(
      games
        .unwrap()
        .into_iter()
        .map(async |game| game.userify(&state.pool).await.unwrap()),
    )
    .await;

    let _ = socket.within("games-room").emit("games", &games).await;
  })
}

pub async fn game(socket: SocketRef, state: Arc<AppState>) {
  info!("[SOCKET-ROOM] socket connected: {}", socket.id);

  let kill_move_state = state.clone();
  let promote_state = state.clone();
  let castle_move_state = state.clone();
  let checkmate_state = state.clone();

  socket.on(
    "join",
    async move |socket: SocketRef, Data::<String>(room)| {
      socket.leave_all();
      socket.join(room.clone());
      let _ = socket
        .within(room.clone())
        .emit("joined", &format!("{} joined room {}", socket.id, room))
        .await;
    },
  );

  socket.on(
    "move",
    async move |socket: SocketRef, Data(move_data): Data<Move>| {
      let piece_id = move_data.id.parse::<i64>().unwrap();
      let piece = pieces::update_pieces(
        &state.pool,
        piece_id,
        UpdatePiece {
          state: None,
          position: Some(move_data.to.clone()),
        },
      )
      .await;

      if piece.is_err() {
        let _ = socket
          .within(move_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = chess::get_game_by_id(&state.pool, move_data.gameid.parse::<i64>().unwrap()).await;
      if game.is_err() {
        let _ = socket
          .within(move_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = game.unwrap();
      if game.is_none() {
        let _ = socket
          .within(move_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("move"),
              reason: String::from("No game found under id")
            }),
          )
          .await;
        return;
      }
      let game = game.unwrap();

      let game = chess::update_game(
        &state.pool,
        game.id,
        &chess::UpdateGame {
          state: None,
          result: None,
          turn: if game.turn == "white".to_string() {
            Some("black".to_string())
          } else {
            Some("white".to_string())
          },
          white_team: None,
          black_team: None,
        },
      )
      .await;

      if game.is_err() {
        let _ = socket
          .within(move_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = game.unwrap();

      let mut generator = Generator::new(0);
      let _ = pieces::create_move(
        &state.pool,
        &NewMove {
          id: generator.generate(),
          belongs_to: piece_id,
          move_: format!("{}{}", move_data.from, move_data.to),
        },
      )
      .await;

      let _ = socket
        .within(move_data.gameid.clone())
        .emit(
          "moved",
          &Move {
            id: move_data.id,
            gameid: move_data.gameid,
            from: move_data.from,
            to: move_data.to,
            team: move_data.team,
            piece: move_data.piece,
            clock: move_data.clock,
            turn: Some(game.turn),
          },
        )
        .await;
    },
  );

  socket.on(
    "kill-move",
    async move |socket: SocketRef, Data::<KillData>(kill_data)| {
      let pieces = pieces::update_pieces(
        &kill_move_state.pool,
        kill_data.id.parse::<i64>().unwrap(),
        UpdatePiece {
          state: Some("inactive".to_string()),
          position: None,
        },
      )
      .await;

      if pieces.is_err() {
        let _ = socket
          .within(kill_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("kill-move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      }

      let game = chess::get_game_by_id(
        &kill_move_state.pool,
        kill_data.gameid.parse::<i64>().unwrap(),
      )
      .await;
      if game.is_err() {
        let _ = socket
          .within(kill_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("kill-move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = game.unwrap();
      if game.is_none() {
        let _ = socket
          .within(kill_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("kill-move"),
              reason: String::from("No game found under id")
            }),
          )
          .await;
        return;
      }
      let game = game.unwrap();

      let game = chess::update_game(
        &kill_move_state.pool,
        game.id,
        &chess::UpdateGame {
          state: None,
          result: None,
          turn: if game.turn == "white".to_string() {
            Some("black".to_string())
          } else {
            Some("white".to_string())
          },
          white_team: None,
          black_team: None,
        },
      )
      .await;

      if game.is_err() {
        let _ = socket
          .within(kill_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("kill-move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = game.unwrap();

      let pieces = pieces::update_pieces(
        &kill_move_state.pool,
        kill_data.attacking_id.parse::<i64>().unwrap(),
        UpdatePiece {
          state: None,
          position: Some(kill_data.to.clone()),
        },
      )
      .await;

      if pieces.is_err() {
        let _ = socket
          .within(kill_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("kill-move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      }

      let mut generator = Generator::new(0);
      let _ = pieces::create_move(
        &kill_move_state.pool,
        &NewMove {
          id: generator.generate(),
          belongs_to: kill_data.attacking_id.parse::<i64>().unwrap(),
          move_: format!("{}{}", kill_data.from, kill_data.to),
        },
      )
      .await;

      let _ = socket
        .within(kill_data.gameid.clone())
        .emit(
          "killed",
          &KillData {
            gameid: kill_data.gameid,
            id: kill_data.id,
            attacking_id: kill_data.attacking_id,
            from: kill_data.from,
            to: kill_data.to,
            turn: Some(game.turn),
          },
        )
        .await;
    },
  );

  socket.on(
    "promote",
    async move |socket: SocketRef, Data::<PromoteData>(promote_data)| {
      let pieces = pieces::update_pieces(
        &promote_state.pool,
        promote_data.id.parse::<i64>().unwrap(),
        UpdatePiece {
          state: Some("promoted".to_string()),
          position: None,
        },
      )
      .await;

      if pieces.is_err() {
        let _ = socket
          .within(promote_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("promote"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      }

      let pieces = pieces.unwrap();

      let mut generator = Generator::new(0);
      let create_promote_data = promote_data.clone();
      let piece = pieces::create_pieces(
        &promote_state.pool,
        &vec![NewPiece {
          id: generator.generate(),
          belongs_to: pieces.belongs_to,
          position: create_promote_data.position,
          state: "active".to_string(),
          team: create_promote_data.team,
          type_: create_promote_data.piece,
        }],
      )
      .await;

      if piece.is_err() {
        let _ = socket
          .within(promote_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("promote"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      }

      let piece = piece.unwrap();

      let game = chess::get_game_by_id(&promote_state.pool, piece.belongs_to).await;
      if game.is_err() {
        let _ = socket
          .within(promote_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("promote"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = game.unwrap();
      if game.is_none() {
        let _ = socket
          .within(promote_data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("promote"),
              reason: String::from("No game found under id")
            }),
          )
          .await;
        return;
      }
      let game = game.unwrap();

      let _ = pieces::create_move(
        &promote_state.pool,
        &NewMove {
          id: generator.generate(),
          belongs_to: piece.id,
          move_: format!("{}{}={}", pieces.position, piece.position, piece.type_),
        },
      )
      .await;

      let _ = socket
        .within(promote_data.gameid.clone())
        .emit(
          "promoted",
          &PromoteDataReturn {
            id: promote_data.id,
            new_id: piece.id.to_string(),
            piece: promote_data.piece,
            position: promote_data.position,
            team: promote_data.team,
            turn: game.id.to_string(),
          },
        )
        .await;
    },
  );

  socket.on(
    "castle-move",
    async move |socket: SocketRef, Data::<CastleMove>(castle_move)| {
      let castle_piece = pieces::update_pieces(
        &castle_move_state.pool,
        castle_move.castle.id.parse::<i64>().unwrap(),
        UpdatePiece {
          state: None,
          position: Some(castle_move.castle.to),
        },
      )
      .await;

      if castle_piece.is_err() {
        let _ = socket
          .within(castle_move.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("castle-move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      }
      let castle_piece = castle_piece.unwrap();

      let king_piece = pieces::update_pieces(
        &castle_move_state.pool,
        castle_move.king.id.parse::<i64>().unwrap(),
        UpdatePiece {
          state: None,
          position: Some(castle_move.king.to),
        },
      )
      .await;

      if king_piece.is_err() {
        let _ = socket
          .within(castle_move.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("castle-move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      }

      let king_piece = king_piece.unwrap();

      let game = chess::get_game_by_id(&castle_move_state.pool, king_piece.belongs_to).await;
      if game.is_err() {
        let _ = socket
          .within(castle_move.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("castle-move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = game.unwrap();
      if game.is_none() {
        let _ = socket
          .within(castle_move.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("castle-move"),
              reason: String::from("No game found under id")
            }),
          )
          .await;
        return;
      }
      let game = game.unwrap();

      let game = chess::update_game(
        &castle_move_state.pool,
        game.id,
        &chess::UpdateGame {
          state: None,
          result: None,
          turn: if game.turn == "white".to_string() {
            Some("black".to_string())
          } else {
            Some("white".to_string())
          },
          white_team: None,
          black_team: None,
        },
      )
      .await;

      if game.is_err() {
        let _ = socket
          .within(castle_move.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("castle-move"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = game.unwrap();

      let mut generator = Generator::new(0);
      let _ = pieces::create_move(
        &castle_move_state.pool,
        &NewMove {
          id: generator.generate(),
          belongs_to: castle_move.king.id.parse::<i64>().unwrap(),
          move_: format!("{}{}=O-O", castle_move.king.from, king_piece.position),
        },
      )
      .await;

      let _ = socket
        .within(castle_move.gameid.clone())
        .emit(
          "castled",
          &CastleMove {
            gameid: castle_move.gameid,
            king: CastleMovePieceInfo {
              id: castle_move.king.id,
              from: castle_move.king.from,
              to: king_piece.position,
            },
            castle: CastleMovePieceInfo {
              id: castle_move.castle.id,
              from: castle_move.castle.from,
              to: castle_piece.position,
            },
            clock: castle_move.clock,
            team: castle_move.team,
            turn: Some(game.turn),
          },
        )
        .await;
    },
  );

  socket.on(
    "checkmate",
    async move |socket: SocketRef, Data::<CheckmateData>(data)| {
      let game = chess::update_game(
        &checkmate_state.pool,
        data.gameid.parse::<i64>().unwrap(),
        &UpdateGame {
          state: Some(String::from(CONSTANTS.finished)),
          result: Some(String::from(data.team.as_str())),
          white_team: None,
          black_team: None,
          turn: None,
        },
      )
      .await;

      if game.is_err() {
        let _ = socket
          .within(data.gameid.clone())
          .emit(
            "errors",
            &json!(&SocketErrorMessage {
              event: String::from("checkmate"),
              reason: String::from("Error occured with database")
            }),
          )
          .await;
        return;
      };

      let game = game.unwrap();

      let _ = socket
        .within(data.gameid.clone())
        .emit("finished", &game)
        .await;
    },
  )
}
