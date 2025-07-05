use thiserror::Error;
use warp::reject::Reject;

#[derive(Error, Debug)]
pub enum GetPendingUsersError {
    #[error("Missing Authorization token")]
    MissingToken,

    #[error("Invalid token format")]
    InvalidTokenFormat,

    #[error("Invalid or expired token")]
    InvalidToken,

    #[error("Forbidden: insufficient permissions")]
    Forbidden,

    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
}

impl Reject for GetPendingUsersError {}
