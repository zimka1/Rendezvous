use warp::reject::Reject;

use thiserror::Error;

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

// Позволяет использовать SettingsError с warp::reject::custom
impl Reject for SettingsError {}