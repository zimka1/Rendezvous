use warp::reject::Reject;
use thiserror::Error;
use tokio_postgres::Error as PgError;


#[derive(Error, Debug)]
pub enum SettingsError {
    #[error("Missing Authorization token")]
    MissingToken,

    #[error("Invalid token format")]
    InvalidTokenFormat,

    #[error("Invalid or expired token")]
    InvalidToken,

    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
}


#[derive(Error, Debug)]
pub enum UpdateSettingsError {
    #[error("Missing Authorization token")]
    MissingToken,

    #[error("Invalid token format")]
    InvalidTokenFormat,

    #[error("Invalid or expired token")]
    InvalidToken,

    #[error("Database error")]
    DbError(#[from] PgError),
}

impl Reject for UpdateSettingsError {}
impl Reject for SettingsError {}