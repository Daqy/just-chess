use std::sync::Arc;

use argon2::{
  Argon2,
  password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString, rand_core::OsRng},
};
use axum::{
  Extension, Json,
  extract::{Request, State},
  http::StatusCode,
  middleware::Next,
  response::Response,
};
use axum_extra::extract::{
  CookieJar,
  cookie::{Cookie, SameSite},
};
use chrono::{Duration, TimeDelta, Utc};
use jsonwebtoken::{EncodingKey, Header, decode_header, encode};
use serde::{Deserialize, Serialize};
use snowflaked::Generator;

use crate::{
  AppState,
  error::AppError,
  models::user::{self, NewUser, User},
};

#[derive(Debug, Serialize, Deserialize)]
struct Claims {
  exp: usize,
}

const TOKEN_EXPIRY_DURATION: TimeDelta = Duration::days(1);

fn generate_cookie(cookies: CookieJar, user: User) -> CookieJar {
  let token = encode(
    &Header {
      kid: Some(user.id.to_string()),
      ..Default::default()
    },
    &Claims {
      exp: (Utc::now().naive_utc() + TOKEN_EXPIRY_DURATION)
        .and_utc()
        .timestamp() as usize,
    },
    &EncodingKey::from_secret("secret".as_ref()),
  )
  .unwrap();

  let cookie = Cookie::build(("token", token))
    .path("/")
    .secure(true)
    // .http_only(true)
    .same_site(SameSite::Strict)
    .max_age(time::Duration::seconds(TOKEN_EXPIRY_DURATION.num_seconds()))
    .build();

  cookies.add(cookie)
}

#[derive(Serialize, Deserialize)]
pub struct CreateUser {
  username: String,
  email: String,
  password: String,
}

pub async fn create(
  State(state): State<Arc<AppState>>,
  cookies: CookieJar,
  Json(input): Json<CreateUser>,
) -> Result<(StatusCode, CookieJar), AppError> {
  if user::get_user_by_username(&state.pool, &input.username)
    .await?
    .is_some()
  {
    return Err(AppError::NameExist);
  }

  if user::get_user_by_email(&state.pool, &input.email)
    .await?
    .is_some()
  {
    return Err(AppError::EmailExist);
  }

  let password = input.password.as_bytes();
  let salt = SaltString::generate(&mut OsRng);
  let argon2 = Argon2::default();

  let password_hash = argon2.hash_password(password, &salt).unwrap().to_string();

  let mut generator = Generator::new(0);

  let user = user::create(
    &state.pool,
    &NewUser {
      id: generator.generate(),
      username: input.username,
      email: input.email,
      password_hash,
    },
  )
  .await?;

  let cookies = generate_cookie(cookies, user);

  Ok((StatusCode::OK, cookies))
}

#[derive(Serialize, Deserialize)]
pub struct LoginUser {
  username: String,
  password: String,
}

pub async fn login(
  State(state): State<Arc<AppState>>,
  cookies: CookieJar,
  Json(input): Json<LoginUser>,
) -> Result<(StatusCode, CookieJar), AppError> {
  let user = user::get_user_by_username(&state.pool, &input.username).await?;

  if user.is_none() {
    return Err(AppError::IncorrectCredentials);
  }

  let user = user.unwrap();
  let parsed_hash = PasswordHash::new(&user.password_hash).unwrap();

  if Argon2::default()
    .verify_password(&input.password.as_bytes(), &parsed_hash)
    .is_err()
  {
    return Err(AppError::IncorrectCredentials);
  };

  let cookies = generate_cookie(cookies, user);

  Ok((StatusCode::OK, cookies))
}

pub async fn verify(
  State(state): State<Arc<AppState>>,
  cookies: CookieJar,
  mut request: Request,
  next: Next,
) -> Result<Response, AppError> {
  let token = cookies.get("token").ok_or(AppError::InvalidToken)?.value();

  let user_id = decode_header(token)?
    .kid
    .ok_or(AppError::InvalidToken)?
    .parse::<i64>()
    .unwrap();

  let user = user::get_user_by_id(&state.pool, user_id)
    .await?
    .ok_or(AppError::InvalidToken)?;

  request.extensions_mut().insert(user);
  Ok(next.run(request).await)
}

#[derive(Serialize, Deserialize)]
pub struct ResponseUser {
  username: String,
  rating: i64,
}

pub async fn get(
  Extension(user): Extension<User>,
) -> Result<(StatusCode, Json<ResponseUser>), AppError> {
  Ok((
    StatusCode::OK,
    Json(ResponseUser {
      username: user.username,
      rating: user.rating,
    }),
  ))
}

pub async fn logout(cookies: CookieJar) -> CookieJar {
  let token = encode(
    &Header {
      kid: None,
      ..Default::default()
    },
    &Claims {
      exp: (Utc::now().naive_utc()).and_utc().timestamp() as usize,
    },
    &EncodingKey::from_secret("secret".as_ref()),
  )
  .unwrap();

  let cookie = Cookie::build(("token", token))
    .path("/")
    .secure(true)
    // .http_only(true)
    .same_site(SameSite::Strict)
    .max_age(time::Duration::seconds(1))
    .build();

  cookies.add(cookie)
}
