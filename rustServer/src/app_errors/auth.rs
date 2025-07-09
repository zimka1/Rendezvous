use warp::reject::Reject;

use thiserror::Error;

#[derive(thiserror::Error, Debug)]
pub enum LoginError {
    #[error("Invalid credentials")]
    InvalidCredentials,

    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),

    #[error("Token generation failed")]
    TokenError,

    #[error("User not reviewed yet")]
    NotReviewed {
        user_id: i32,
        token: String,
        role: String,
        theme: String,
    },

    #[error("Password hash verification failed")]
    HashingError,
}

#[derive(Error, Debug)]
pub enum RegisterError {
    #[error("Token generation failed")]
    TokenError,

    #[error("Something went wrong")]
    OtherError,

    #[error("Duplicate Email")]
    DuplicateEmail,

    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
}

#[derive(Error, Debug)]
pub enum UnregisterError {
    #[error("Missing Authorization token")]
    MissingToken,

    #[error("Invalid token format")]
    InvalidTokenFormat,

    #[error("Invalid or expired token")]
    InvalidToken,

    #[error("User not found")]
    UserNotFound,

    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
}

impl Reject for UnregisterError {}
