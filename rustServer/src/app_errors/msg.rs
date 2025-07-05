use thiserror::Error;
use warp::reject::Reject;

#[derive(Error, Debug)]
pub enum MsgError {
    #[error("Missing Authorization token")]
    MissingToken,

    #[error("Invalid token format")]
    InvalidTokenFormat,

    #[error("Invalid or expired token")]
    InvalidToken,

    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
}

impl Reject for MsgError {}


#[derive(Error, Debug)]
pub enum GetMessagesError {
    #[error("Missing Authorization token")]
    MissingToken,
    #[error("Invalid token format")]
    InvalidTokenFormat,
    #[error("Invalid or expired token")]
    InvalidToken,
    #[error("Missing user_id")]
    MissingUserId,
    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
}

impl Reject for GetMessagesError {}