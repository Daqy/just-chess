use std::sync::Arc;

use axum::{
  Extension, Json,
  extract::{
    State, WebSocketUpgrade,
    ws::{Message, WebSocket},
  },
  http::StatusCode,
  response::Response,
};
use axum_extra::extract::CookieJar;
use chrono::NaiveTime;
use futures::{SinkExt, future::join_all, stream::StreamExt};
use jsonwebtoken::decode_header;
use serde::{Deserialize, Serialize};
use snowflaked::Generator;
use tokio::sync::broadcast;

use crate::{
  AppState, RoomState,
  Team::{self, Black, White},
  User, UserRole,
  constants::CONSTANTS,
  default_pieces::get_default_positions,
  error::AppError,
  models::{
    chess::{self, Chess},
    pieces::{self, Moves, NewMove, NewPiece, Pieces, UpdatePiece},
    user,
  },
};

pub async fn game(
  ws: WebSocketUpgrade,
  State(state): State<Arc<AppState>>,
  cookies: CookieJar,
) -> Result<Response, AppError> {
  let token = cookies.get("token");
  if token.is_some() {
    let id = decode_header(token.unwrap().value())?.kid;

    if id.is_some() {
      let user = user::get_user_by_id(&state.pool, id.unwrap().parse::<i64>().unwrap())
        .await?
        .ok_or(AppError::InvalidToken)?;

      return Ok(ws.on_upgrade(move |socket| {
        handle_game_socket(
          socket,
          state,
          User {
            id: user.id,
            username: Some(user.username),
            role: UserRole::Determine,
          },
        )
      }));
    }
  }

  let user_id = cookies
    .get("user_id")
    .ok_or(AppError::GuestCookieNotFound)
    .map_err(|_| AppError::GuestCookieNotFound)?
    .value()
    .parse::<i64>()
    .map_err(|_| AppError::GuestCookieInvalid)?;

  Ok(ws.on_upgrade(move |socket| {
    handle_game_socket(
      socket,
      state,
      User {
        id: user_id,
        username: None,
        role: UserRole::Spectator,
      },
    )
  }))
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct Move {
  id: String,
  from: String,
  to: String,
  team: String,
  piece: String,
  clock: Option<GameClock>,
  turn: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct PromoteData {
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
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct KillData {
  id: String,
  turn: String,
}

#[derive(Serialize, Deserialize, Debug)]
#[serde(tag = "type")]
enum SocketRxMessage {
  #[serde(rename = "move")]
  Move { data: Move },

  #[serde(rename = "kill-piece")]
  KillMove { data: KillData },

  #[serde(rename = "promote")]
  Promote { data: PromoteData },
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

#[derive(Serialize, Deserialize, Debug)]
struct GameState {
  game: Chess<String>,
  pieces: Vec<Pieces>,
  moves_made: Vec<Moves>,
  white_team: Option<Player>,
  black_team: Option<Player>,
}

#[derive(Serialize, Deserialize, Debug)]
#[serde(tag = "type")]
pub enum SocketResMessage {
  #[serde(rename = "user-joined")]
  UserJoined { data: User },

  #[serde(rename = "move")]
  Move { data: Move },

  #[serde(rename = "games")]
  Games { data: Vec<Chess<String>> },

  #[serde(rename = "game-created")]
  GameCreated { data: Chess<String> },

  #[serde(rename = "game")]
  Game { data: GameState },

  #[serde(rename = "kill-piece")]
  Killed { data: KillData },

  #[serde(rename = "promote")]
  Promote { data: PromoteDataReturn },
}

async fn handle_game_socket(socket: WebSocket, state: Arc<AppState>, parsed_user: User) {
  let (mut sender, mut receiver) = socket.split();

  let mut user = parsed_user.clone();

  let mut tx = None::<broadcast::Sender<String>>;
  let mut roomid = String::new();
  let mut game: Option<Chess> = None;
  let connect_pool = state.pool.clone();

  while let Some(Ok(msg)) = receiver.next().await {
    if let Message::Text(msg) = msg {
      #[derive(Deserialize)]
      struct Connect {
        roomid: String,
      }

      let connect: Connect = match serde_json::from_str(&msg) {
        Ok(connect) => connect,
        Err(error) => {
          tracing::error!(%error);
          let _ = sender
            .send(Message::Text(String::from(
              "Failed to parse connect message",
            )))
            .await;
          break;
        }
      };

      let room_id = connect.roomid.parse::<i64>().unwrap();
      game = match chess::get_game_by_id(&connect_pool, room_id).await {
        Ok(game) => match game {
          Some(game) => Some(game),
          None => {
            let _ = sender
              .send(Message::Text(String::from(
                "Failed to find game with roomid",
              )))
              .await;
            break;
          }
        },
        Err(_) => {
          let _ = sender.send(Message::Text(String::from("DB error"))).await;
          break;
        }
      };

      if user.role == UserRole::Determine {
        let unwrap_game = game.clone().unwrap();
        if unwrap_game.black_team.is_some() && unwrap_game.black_team.unwrap() == user.id {
          user.role = UserRole::Player(Black)
        } else if unwrap_game.white_team.is_some() && unwrap_game.white_team.unwrap() == user.id {
          user.role = UserRole::Player(White)
        } else {
          user.role = UserRole::Spectator
        }
      }
      // when user joins room, just add another entry to the state, just like below and then send a emit on the client, see if message is only recieved in that socket.

      {
        let mut rooms = state.rooms.lock().unwrap();

        roomid = connect.roomid.clone();
        let room = rooms.entry(connect.roomid).or_insert_with(RoomState::new);

        tx = Some(room.tx.clone());

        if !room.contains_user(user.id) {
          room.user_set.insert(user.clone());
        }
      }

      if tx.is_some() {
        break;
      } else {
        let _ = sender
          .send(Message::Text(String::from("Username already in room.")))
          .await;

        return;
      }
    }
  }

  let tx = tx.unwrap();

  let mut rx: broadcast::Receiver<String> = tx.subscribe();

  // Send joined message to all subscribers.
  let msg = serde_json::to_string(&SocketResMessage::UserJoined { data: user.clone() }).unwrap();
  tracing::debug!("{:?}", msg);
  let _ = tx.send(msg);
  let mut res_game = game.clone();

  if game.is_some() {
    let game_pool = state.pool.clone();
    let pieces = match pieces::get_pieces_by_game_id(&game_pool, game.clone().unwrap().id).await {
      Ok(pieces) => match pieces {
        Some(pieces) => pieces,
        None => Vec::new(),
      },
      Err(_) => Vec::new(),
    };

    let moves_made = match pieces::get_moves_by_pieces_id(
      &game_pool,
      pieces
        .clone()
        .into_iter()
        .map(|piece| piece.id)
        .collect::<Vec<i64>>(),
    )
    .await
    {
      Ok(moves) => match moves {
        Some(moves) => moves,
        None => Vec::new(),
      },
      Err(_) => Vec::new(),
    };
    res_game = game.clone();
    let game = game.unwrap();

    let mut belongs_to: Option<String> = None;
    let white_team: Option<user::User> = if game.white_team.is_some() {
      match user::get_user_by_id(&game_pool, game.white_team.unwrap()).await {
        Ok(user) => match user {
          Some(user) => {
            if user.id == game.belongs_to {
              belongs_to = Some(user.username.clone());
            }
            Some(user)
          }
          None => None,
        },
        Err(_) => panic!("User should exist"),
      }
    } else {
      None
    };
    let black_team: Option<user::User> = if game.black_team.is_some() {
      match user::get_user_by_id(&game_pool, game.black_team.unwrap()).await {
        Ok(user) => match user {
          Some(user) => {
            if user.id == game.belongs_to {
              belongs_to = Some(user.username.clone());
            }
            Some(user)
          }
          None => None,
        },
        Err(_) => panic!("User should exist"),
      }
    } else {
      None
    };

    let black_team = if black_team.is_some() {
      Some(Player {
        username: black_team.clone().unwrap().username,
        rating: black_team.unwrap().rating,
      })
    } else {
      None
    };

    let white_team = if white_team.is_some() {
      Some(Player {
        username: white_team.clone().unwrap().username,
        rating: white_team.unwrap().rating,
      })
    } else {
      None
    };

    let game = game.into_string(
      belongs_to.unwrap(),
      if white_team.is_some() {
        Some(white_team.clone().unwrap().username)
      } else {
        None
      },
      if black_team.is_some() {
        Some(black_team.clone().unwrap().username)
      } else {
        None
      },
    );

    let msg = serde_json::to_string(&SocketResMessage::Game {
      data: GameState {
        game: game.clone(),
        pieces,
        moves_made,
        white_team,
        black_team,
      },
    })
    .unwrap();
    let _ = tx.send(msg);
  }

  let _send_roomid = roomid.clone();
  let mut send_task = tokio::spawn(async move {
    while let Ok(msg) = rx.recv().await {
      // println!("[{}:send]: {:?}", send_roomid, msg);
      // In any websocket error, break loop.
      if sender.send(Message::Text(msg)).await.is_err() {
        break;
      }
    }
  });

  let mut recv_task = {
    // Clone things we want to pass to the receiving task.
    let tx: broadcast::Sender<String> = tx.clone();
    let _user = user.clone();
    let roomid = roomid.clone();

    let recv_pool = state.pool.clone();

    // This task will receive messages from client and send them to broadcast subscribers.
    tokio::spawn(async move {
      while let Some(Ok(Message::Text(text))) = receiver.next().await {
        // println!("[{}:recv]: {:?}", roomid, text);

        let packets: SocketRxMessage = match serde_json::from_str(&text) {
          Ok(msg) => msg,
          Err(er) => {
            println!("{:?}", er);
            break;
          }
        };

        match packets {
          SocketRxMessage::Move { data } => {
            let data_query = data.clone();
            let _ = match pieces::update_pieces(
              &recv_pool,
              data_query.id.parse::<i64>().unwrap(),
              UpdatePiece {
                state: None,
                position: Some(data_query.to),
              },
            )
            .await
            {
              Ok(piece) => piece,
              Err(_) => continue,
            };
            let mut generator = Generator::new(0);
            let new_game = res_game.clone();

            let game = match chess::update_game(
              &recv_pool,
              res_game.clone().unwrap().id,
              &chess::UpdateGame {
                state: None,
                result: None,
                turn: if new_game.unwrap().turn == "white".to_string() {
                  Some("black".to_string())
                } else {
                  Some("white".to_string())
                },
                white_team: None,
                black_team: None,
              },
            )
            .await
            {
              Ok(game) => game,
              Err(err) => {
                println!("{:?}", err);
                break;
              }
            };

            let _ = pieces::create_move(
              &recv_pool,
              &NewMove {
                id: generator.generate(),
                belongs_to: data_query.id.parse::<i64>().unwrap(),
                move_: format!("{}{}", data.from, data.to),
              },
            )
            .await;

            let msg = serde_json::to_string(&SocketResMessage::Move {
              data: Move {
                id: data.id,
                from: data.from,
                to: data.to,
                team: data.team,
                piece: data.piece,
                clock: data.clock,
                turn: Some(game.turn),
              },
            })
            .unwrap();
            let _ = tx.send(msg);
          }
          SocketRxMessage::KillMove { data } => {
            let _ = match pieces::update_pieces(
              &recv_pool,
              data.id.parse::<i64>().unwrap(),
              UpdatePiece {
                state: Some("inactive".to_string()),
                position: None,
              },
            )
            .await
            {
              Ok(piece) => piece,
              Err(_) => break,
            };

            let new_game = res_game.clone();
            let game = match chess::update_game(
              &recv_pool,
              res_game.clone().unwrap().id,
              &chess::UpdateGame {
                state: None,
                result: None,
                turn: if new_game.unwrap().turn == "white".to_string() {
                  Some("black".to_string())
                } else {
                  Some("white".to_string())
                },
                white_team: None,
                black_team: None,
              },
            )
            .await
            {
              Ok(game) => game,
              Err(err) => {
                println!("{:?}", err);
                break;
              }
            };

            let msg = serde_json::to_string(&SocketResMessage::Killed {
              data: KillData {
                id: data.id,
                turn: game.turn,
              },
            })
            .unwrap();
            let _ = tx.send(msg);
          }
          SocketRxMessage::Promote { data } => {
            let _ = match pieces::update_pieces(
              &recv_pool,
              data.id.parse::<i64>().unwrap(),
              UpdatePiece {
                state: Some("promoted".to_string()),
                position: None,
              },
            )
            .await
            {
              Ok(piece) => piece,
              Err(_) => continue,
            };
            let mut generator = Generator::new(0);

            let piece_data = data.clone();
            let piece = match pieces::create_pieces(
              &recv_pool,
              &vec![NewPiece {
                id: generator.generate(),
                belongs_to: roomid.parse::<i64>().unwrap(),
                position: piece_data.position,
                state: "active".to_string(),
                team: piece_data.team,
                type_: piece_data.piece,
              }],
            )
            .await
            {
              Ok(piece) => piece,
              Err(_) => continue,
            };

            let data = PromoteDataReturn {
              id: data.id,
              new_id: piece.id.to_string(),
              piece: data.piece,
              position: data.position,
              team: data.team,
            };

            let msg = serde_json::to_string(&SocketResMessage::Promote { data }).unwrap();
            let _ = tx.send(msg);
          }
        }
      }
    })
  };

  tokio::select! {
  _ = (&mut send_task) => recv_task.abort(),
  _ = (&mut recv_task) => send_task.abort(),
  };

  let msg = format!("{} left {}.", user.id, roomid);
  tracing::debug!("{}", msg);
  let _ = tx.send(msg);
  let mut rooms = state.rooms.lock().unwrap();

  rooms.get_mut(&roomid).unwrap().user_set.remove(&user);
}

#[derive(Serialize, Deserialize, Debug)]
#[serde(tag = "type")]
pub enum SocketResMessageGames {
  #[serde(rename = "get-games")]
  Games,
}

pub async fn games(
  ws: WebSocketUpgrade,
  State(state): State<Arc<AppState>>,
  cookies: CookieJar,
) -> Result<Response, AppError> {
  let token = cookies.get("token");
  if token.is_some() {
    let id = decode_header(token.unwrap().value())?.kid;

    if id.is_some() {
      let user = user::get_user_by_id(&state.pool, id.unwrap().parse::<i64>().unwrap())
        .await?
        .ok_or(AppError::InvalidToken)?;

      return Ok(ws.on_upgrade(move |socket| handle_games_socket(socket, state, user.id.clone())));
    }
  }

  let user_id = cookies
    .get("user_id")
    .ok_or(AppError::GuestCookieNotFound)
    .map_err(|_| AppError::GuestCookieNotFound)?
    .value()
    .parse::<i64>()
    .map_err(|_| AppError::GuestCookieInvalid)?;

  Ok(ws.on_upgrade(move |socket| handle_games_socket(socket, state, user_id.clone())))
}

async fn handle_games_socket(socket: WebSocket, state: Arc<AppState>, userid: i64) {
  let (mut sender, mut receiver) = socket.split();

  let mut tx = None::<broadcast::Sender<String>>;
  let mut roomid = String::new();
  let user = User {
    id: userid,
    username: None,
    role: UserRole::Spectator,
  };

  while let Some(Ok(msg)) = receiver.next().await {
    if let Message::Text(msg) = msg {
      #[derive(Deserialize)]
      struct Connect {
        roomid: String,
      }

      let connect: Connect = match serde_json::from_str(&msg) {
        Ok(connect) => connect,
        Err(error) => {
          tracing::error!(%error);
          let _ = sender
            .send(Message::Text(String::from(
              "Failed to parse connect message",
            )))
            .await;
          break;
        }
      };
      // when user joins room, just add another entry to the state, just like below and then send a emit on the client, see if message is only recieved in that socket.

      {
        let mut rooms = state.rooms.lock().unwrap();

        roomid = connect.roomid.clone();
        let room = rooms.entry(connect.roomid).or_insert_with(RoomState::new);

        tx = Some(room.tx.clone());

        if !room.contains_user(userid) {
          room.user_set.insert(user.clone());
        }
      }

      if tx.is_some() {
        break;
      } else {
        let _ = sender
          .send(Message::Text(String::from("Username already in room.")))
          .await;

        return;
      }
    }
  }

  let tx = tx.unwrap();

  let mut rx: broadcast::Receiver<String> = tx.subscribe();

  // Send joined message to all subscribers.
  let msg = serde_json::to_string(&SocketResMessage::UserJoined { data: user.clone() }).unwrap();
  tracing::debug!("{:?}", msg);
  let _ = tx.send(msg);

  let _send_roomid = roomid.clone();
  let mut send_task = tokio::spawn(async move {
    while let Ok(msg) = rx.recv().await {
      // println!("[{}:send]: {:?}", send_roomid, msg);
      // In any websocket error, break loop.
      if sender.send(Message::Text(msg)).await.is_err() {
        break;
      }
    }
  });

  let mut recv_task = {
    // Clone things we want to pass to the receiving task.
    let tx: broadcast::Sender<String> = tx.clone();
    let _user = user.clone();
    let _roomid = roomid.clone();
    let recv_pool = state.pool.clone();

    // This task will receive messages from client and send them to broadcast subscribers.
    tokio::spawn(async move {
      while let Some(Ok(Message::Text(text))) = receiver.next().await {
        // println!("[{}:recv]: {:?}", roomid, text);

        let packets: SocketResMessageGames = match serde_json::from_str(&text) {
          Ok(msg) => msg,
          Err(er) => {
            break;
          }
        };

        match packets {
          SocketResMessageGames::Games => {
            let games =
              match chess::get_games_by_state(&recv_pool, CONSTANTS.awaiting.to_string()).await {
                Ok(games) => games,
                Err(_) => continue,
              };

            let msg = serde_json::to_string(&SocketResMessage::Games {
              data: match games {
                Some(games) => {
                  join_all(games.into_iter().map(async |game| {
                    let belongs_to = match user::get_user_by_id(&recv_pool, game.belongs_to).await {
                      Ok(user) => user.unwrap(),
                      Err(_) => panic!("User should exist"),
                    };

                    let mut white_team: Option<String> = None;
                    let mut black_team: Option<String> = None;

                    if game.white_team.is_some() && game.white_team.unwrap() == belongs_to.id {
                      white_team = Some(belongs_to.username.clone());
                      black_team = if game.black_team.is_some() {
                        match user::get_user_by_id(&recv_pool, game.black_team.unwrap()).await {
                          Ok(user) => match user {
                            Some(user) => Some(user.username),
                            None => None,
                          },
                          Err(_) => panic!("User should exist"),
                        }
                      } else {
                        None
                      }
                    } else if game.black_team.is_some() && game.black_team.unwrap() == belongs_to.id
                    {
                      black_team = Some(belongs_to.username.clone());
                      white_team = if game.white_team.is_some() {
                        match user::get_user_by_id(&recv_pool, game.white_team.unwrap()).await {
                          Ok(user) => match user {
                            Some(user) => Some(user.username),
                            None => None,
                          },
                          Err(_) => panic!("User should exist"),
                        }
                      } else {
                        None
                      }
                    }

                    game.into_string(belongs_to.username, white_team, black_team)
                  }))
                  .await
                }
                // .collect(),
                None => vec![],
              },
            })
            .unwrap();
            let _ = tx.send(msg);
          }
        }
      }
    })
  };

  tokio::select! {
  _ = (&mut send_task) => recv_task.abort(),
  _ = (&mut recv_task) => send_task.abort(),
  };

  let msg = format!("{} left {}.", userid, roomid);
  tracing::debug!("{}", msg);
  let _ = tx.send(msg);
  let mut rooms = state.rooms.lock().unwrap();

  rooms.get_mut(&roomid).unwrap().user_set.remove(&user);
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

  let rooms = state.rooms.lock().unwrap();

  if rooms.contains_key("room-games") {
    let room = rooms.get("room-games").unwrap();

    let msg = serde_json::to_string(&SocketResMessage::GameCreated {
      data: game.clone().into_string(
        user.username.clone(),
        if game.clone().white_team.is_some() {
          Some(user.username.clone())
        } else {
          None
        },
        if game.clone().black_team.is_some() {
          Some(user.username.clone())
        } else {
          None
        },
      ),
    })
    .unwrap();

    let _ = room.tx.send(msg);
  }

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
