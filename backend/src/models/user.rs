use diesel::{
  ExpressionMethods, OptionalExtension, QueryDsl, Queryable, Selectable, SelectableHelper,
  prelude::Insertable,
};
use diesel_async::{AsyncPgConnection, RunQueryDsl, pooled_connection::deadpool::Pool};

use crate::models::schema::users;

#[derive(Debug, Queryable, Selectable, Clone)]
#[diesel(table_name = crate::models::schema::users)]
#[diesel(check_for_backend(diesel::pg::Pg))]
#[allow(dead_code)]
pub struct User {
  pub id: i64,
  pub username: String,
  pub email: String,
  pub password_hash: String,
  pub rating: i64,
  pub created: chrono::NaiveDateTime,
}

pub async fn get_user_by_username(
  pool: &Pool<AsyncPgConnection>,
  username: &str,
) -> Result<Option<User>, diesel::result::Error> {
  Ok(
    users::table
      .filter(users::username.eq(username))
      .select(User::as_select())
      .first(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

pub async fn get_user_by_email(
  pool: &Pool<AsyncPgConnection>,
  email: &str,
) -> Result<Option<User>, diesel::result::Error> {
  Ok(
    users::table
      .filter(users::email.eq(email))
      .select(User::as_select())
      .first(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

pub async fn get_user_by_id(
  pool: &Pool<AsyncPgConnection>,
  id: i64,
) -> Result<Option<User>, diesel::result::Error> {
  Ok(
    users::table
      .filter(users::id.eq(id))
      .select(User::as_select())
      .first(&mut pool.get().await.unwrap())
      .await
      .optional()?,
  )
}

#[derive(Insertable)]
#[diesel(table_name = users)]
pub struct NewUser {
  pub id: i64,
  pub username: String,
  pub email: String,
  pub password_hash: String,
}

pub async fn create(
  pool: &Pool<AsyncPgConnection>,
  user: &NewUser,
) -> Result<User, diesel::result::Error> {
  Ok(
    diesel::insert_into(users::table)
      .values(user)
      .returning(User::as_returning())
      .get_result(&mut pool.get().await.unwrap())
      .await?,
  )
}
