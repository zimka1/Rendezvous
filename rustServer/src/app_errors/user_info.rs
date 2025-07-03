use warp::reject::Reject;
use thiserror::Error;

#[derive(Error, Debug)]
pub enum GetUserError {
    #[error("Missing Authorization token")]
    MissingToken,

    #[error("Invalid token format")]
    InvalidTokenFormat,

    #[error("Invalid or expired token")]
    InvalidToken,

    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
}

impl Reject for GetUserError {}

#[derive(Debug, thiserror::Error)]
pub enum UpdateUserError {
    #[error("Invalid token")]
    InvalidToken,
    
    #[error("Invalid date format, expected YYYY-MM-DD")]
    InvalidDateFormat,
    
    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
}

impl warp::reject::Reject for UpdateUserError {}