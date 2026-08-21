use diesel::{
  ExpressionMethods, OptionalExtension, QueryDsl, Queryable, Selectable, SelectableHelper,
  prelude::Insertable, query_builder::AsChangeset,
};
use diesel_async::{AsyncPgConnection, RunQueryDsl, pooled_connection::deadpool::Pool};
use serde::{Deserialize, Serialize};

use crate::{
  constants::serialize_i64_as_string,
  error::AppError,
  models::{schema::games, user},
};

#[derive(Debug, Queryable, Selectable, Clone, Serialize, Deserialize)]
#[diesel(table_name = crate::models::schema::games)]
#[diesel(check_for_backend(diesel::pg::Pg))]
#[allow(dead_code)]
pub struct Chess<T = i64> {
  #[serde(serialize_with = "serialize_i64_as_string")]
  pub id: i64,

  pub belongs_to: T,
  pub state: String,
  pub result: Option<String>,
  pub white_team: Option<T>,
  pub black_team: Option<T>,
  pub turn: String,
  pub length_of_game: i64,
  pub increments: i64,
}

impl Chess<i64> {
  pub async fn userify(self, pool: &Pool<AsyncPgConnection>) -> Result<Chess<String>, AppError> {
    let user = user::get_user_by_id(pool, self.belongs_to)
      .await?
      .ok_or(AppError::NoUserFound)?;

    let mut white_id: Option<String> = None;
    let mut black_id: Option<String> = None;

    if self.black_team.is_some() {
      if self.black_team.unwrap() == self.belongs_to {
        black_id = Some(user.clone().username)
      } else {
        black_id = Some(
          user::get_user_by_id(pool, self.black_team.unwrap())
            .await?
            .ok_or(AppError::NoUserFound)?
            .username,
        );
      }
    }

    if self.white_team.is_some() {
      if self.white_team.unwrap() == self.belongs_to {
        white_id = Some(user.clone().username)
      } else {
        white_id = Some(
          user::get_user_by_id(pool, self.white_team.unwrap())
            .await?
            .ok_or(AppError::NoUserFound)?
            .username,
        );
      }
    }

    Ok(Chess::<String> {
      id: self.id,
      belongs_to: user.clone().username,
      state: self.state,
      result: self.result,
      white_team: white_id,
      black_team: black_id,
      turn: self.turn,
      length_of_game: self.length_of_game,
      increments: self.increments,
    })
    // Ok(self)
  }
}

pub async fn get_game_by_user_id(
  pool: &Pool<AsyncPgConnection>,
  id: i64,
) -> Result<Option<Chess>, diesel::result::Error> {
  Ok(
    games::table
      .filter(games::belongs_to.eq(id))
      .or_filter(games::white_team.eq(id))
      .or_filter(games::black_team.eq(id))
      .select(Chess::as_select())
      .order_by(games::created.desc())
      .first(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

pub async fn get_game_by_id(
  pool: &Pool<AsyncPgConnection>,
  id: i64,
) -> Result<Option<Chess>, diesel::result::Error> {
  Ok(
    games::table
      .filter(games::id.eq(id))
      .select(Chess::as_select())
      .order_by(games::created.desc())
      .first(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

pub async fn get_games_by_state(
  pool: &Pool<AsyncPgConnection>,
  state: String,
) -> Result<Option<Vec<Chess>>, diesel::result::Error> {
  Ok(
    games::table
      .filter(games::state.eq(state))
      .select(Chess::as_select())
      .order_by(games::created.desc())
      .get_results(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

#[derive(Insertable)]
#[diesel(table_name = games)]
pub struct NewGame {
  pub id: i64,
  pub belongs_to: i64,
  pub state: String,
  pub result: Option<String>,
  pub white_team: Option<i64>,
  pub black_team: Option<i64>,
  pub length_of_game: i64,
  pub increments: i64,
}

pub async fn create(
  pool: &Pool<AsyncPgConnection>,
  game: &NewGame,
) -> Result<Chess, diesel::result::Error> {
  Ok(
    diesel::insert_into(games::table)
      .values(game)
      .returning(Chess::as_returning())
      .get_result(&mut pool.get().await.unwrap())
      .await?,
  )
}
#[derive(AsChangeset)]
#[diesel(table_name = games)]
pub struct UpdateGame {
  pub state: Option<String>,
  pub result: Option<String>,
  pub white_team: Option<i64>,
  pub black_team: Option<i64>,
  pub turn: Option<String>,
}

pub async fn update_game(
  pool: &Pool<AsyncPgConnection>,
  game_id: i64,
  game: &UpdateGame,
) -> Result<Chess, diesel::result::Error> {
  Ok(
    diesel::update(games::table)
      .filter(games::id.eq(game_id))
      .set(game)
      .returning(Chess::as_returning())
      .get_results(&mut pool.get().await.unwrap())
      .await?
      .pop()
      .unwrap(),
  )
}
