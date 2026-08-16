use diesel::{
  ExpressionMethods, OptionalExtension, QueryDsl, Queryable, Selectable, SelectableHelper,
  prelude::Insertable, query_builder::AsChangeset,
};
use diesel_async::{AsyncPgConnection, RunQueryDsl, pooled_connection::deadpool::Pool};
use serde::{Deserialize, Serialize};

use crate::{
  constants::serialize_i64_as_string,
  models::schema::{moves, pieces},
};

#[derive(Debug, Queryable, Selectable, Clone, Serialize, Deserialize)]
#[diesel(table_name = crate::models::schema::pieces)]
#[diesel(check_for_backend(diesel::pg::Pg))]
#[allow(dead_code)]
pub struct Pieces {
  #[serde(serialize_with = "serialize_i64_as_string")]
  pub id: i64,

  #[serde(serialize_with = "serialize_i64_as_string")]
  pub belongs_to: i64,

  pub position: String,
  pub state: String,
  pub team: String,
  pub type_: String,
}

#[derive(Debug, Queryable, Selectable, Clone, Serialize, Deserialize)]
#[diesel(table_name = crate::models::schema::moves)]
#[diesel(check_for_backend(diesel::pg::Pg))]
#[allow(dead_code)]
pub struct Moves {
  #[serde(serialize_with = "serialize_i64_as_string")]
  pub id: i64,

  #[serde(serialize_with = "serialize_i64_as_string")]
  pub belongs_to: i64,

  pub move_: String,
}

pub async fn get_piece_by_id(
  pool: &Pool<AsyncPgConnection>,
  id: i64,
) -> Result<Option<Pieces>, diesel::result::Error> {
  Ok(
    pieces::table
      .filter(pieces::id.eq(id))
      .select(Pieces::as_select())
      .first(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

pub async fn get_move_by_id(
  pool: &Pool<AsyncPgConnection>,
  id: i64,
) -> Result<Option<Moves>, diesel::result::Error> {
  Ok(
    moves::table
      .filter(moves::belongs_to.eq(id))
      .select(Moves::as_select())
      .first(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

pub async fn get_pieces_by_game_id(
  pool: &Pool<AsyncPgConnection>,
  id: i64,
) -> Result<Option<Vec<Pieces>>, diesel::result::Error> {
  Ok(
    pieces::table
      .filter(pieces::belongs_to.eq(id))
      .select(Pieces::as_select())
      .get_results(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

pub async fn get_moves_by_piece_id(
  pool: &Pool<AsyncPgConnection>,
  id: i64,
) -> Result<Option<Vec<Moves>>, diesel::result::Error> {
  Ok(
    moves::table
      .filter(moves::belongs_to.eq(id))
      .select(Moves::as_select())
      .order_by(moves::moved.asc())
      .get_results(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

pub async fn get_moves_by_pieces_id(
  pool: &Pool<AsyncPgConnection>,
  ids: Vec<i64>,
) -> Result<Option<Vec<Moves>>, diesel::result::Error> {
  Ok(
    moves::table
      .filter(moves::belongs_to.eq_any(ids))
      .select(Moves::as_select())
      .order_by(moves::moved.asc())
      .get_results(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

#[derive(Insertable)]
#[diesel(table_name = pieces)]
pub struct NewPiece {
  pub id: i64,
  pub belongs_to: i64,
  pub position: String,
  pub state: String,
  pub team: String,
  pub type_: String,
}

pub async fn create_pieces(
  pool: &Pool<AsyncPgConnection>,
  pieces: &Vec<NewPiece>,
) -> Result<Pieces, diesel::result::Error> {
  Ok(
    diesel::insert_into(pieces::table)
      .values(pieces)
      .returning(Pieces::as_returning())
      .get_result(&mut pool.get().await.unwrap())
      .await?,
  )
}

#[derive(Insertable)]
#[diesel(table_name = moves)]
pub struct NewMove {
  pub id: i64,
  pub belongs_to: i64,
  pub move_: String,
}

pub async fn create_move(
  pool: &Pool<AsyncPgConnection>,
  move_made: &NewMove,
) -> Result<Moves, diesel::result::Error> {
  Ok(
    diesel::insert_into(moves::table)
      .values(move_made)
      .returning(Moves::as_returning())
      .get_result(&mut pool.get().await.unwrap())
      .await?,
  )
}

#[derive(AsChangeset)]
#[diesel(table_name = pieces)]
pub struct UpdatePiece {
  pub state: Option<String>,
  pub position: Option<String>,
}

pub async fn update_pieces(
  pool: &Pool<AsyncPgConnection>,
  piece_id: i64,
  piece: UpdatePiece,
) -> Result<Pieces, diesel::result::Error> {
  Ok(
    diesel::update(pieces::table)
      .filter(pieces::id.eq(piece_id))
      .set(piece)
      .returning(Pieces::as_returning())
      .get_results(&mut pool.get().await.unwrap())
      .await?
      .pop()
      .unwrap(),
  )
}

#[derive(AsChangeset)]
#[diesel(table_name = moves)]
pub struct UpdateMove {
  pub belongs_to: Option<i64>,
}

pub async fn update_move(
  pool: &Pool<AsyncPgConnection>,
  move_id: i64,
  piece: UpdateMove,
) -> Result<Moves, diesel::result::Error> {
  Ok(
    diesel::update(moves::table)
      .filter(moves::id.eq(move_id))
      .set(piece)
      .returning(Moves::as_returning())
      .get_results(&mut pool.get().await.unwrap())
      .await?
      .pop()
      .unwrap(),
  )
}
