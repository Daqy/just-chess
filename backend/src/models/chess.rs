use diesel::{
  ExpressionMethods, OptionalExtension, QueryDsl, Queryable, Selectable, SelectableHelper,
  prelude::Insertable,
};
use diesel_async::{AsyncPgConnection, RunQueryDsl, pooled_connection::deadpool::Pool};
use serde::Serialize;

use crate::models::schema::games;

#[derive(Debug, Queryable, Selectable, Clone, Serialize)]
#[diesel(table_name = crate::models::schema::games)]
#[diesel(check_for_backend(diesel::pg::Pg))]
#[allow(dead_code)]
pub struct Chess {
  pub id: i64,
  pub belongs_to: i64,
  pub state: String,
  pub result: Option<String>,
  pub white_team: Option<i64>,
  pub black_team: Option<i64>,
  pub length_of_game: i64,
  pub increments: i64,
}

pub async fn get_game_by_owner_id(
  pool: &Pool<AsyncPgConnection>,
  id: i64,
) -> Result<Option<Chess>, diesel::result::Error> {
  Ok(
    games::table
      .filter(games::belongs_to.eq(id))
      .select(Chess::as_select())
      .order_by(games::created.desc())
      .first(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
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
