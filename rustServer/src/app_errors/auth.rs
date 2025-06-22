use core::error;

use thiserror::Error;

#[derive(Error, Debug)]
pub enum LoginError {
    #[error("Invalid credentials")]
    InvalidCredentials,
    
    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
    
    #[error("Token generation failed")]
    TokenError,
    
    #[error("User not reviewed yet")]
    NotReviewed,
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