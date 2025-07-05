use thiserror::Error;
use warp::reject::Reject;
use tokio_postgres::Error as PgError;

#[derive(Error, Debug)]
pub enum PushTokenError {
    #[error("Missing Authorization header")]
    MissingAuthHeader,

    #[error("Invalid Authorization header format")]
    InvalidAuthHeaderFormat,

    #[error("Invalid or expired token")]
    InvalidToken,

    #[error("Invalid Expo push token format")]
    InvalidPushTokenFormat,

    #[error("User not found when saving push token")]
    UserNotFound,

    #[error("Database error: {0}")]
    DatabaseError(#[from] PgError),
}

impl Reject for PushTokenError {}
