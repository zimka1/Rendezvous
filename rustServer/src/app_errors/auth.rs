use thiserror::Error;

#[derive(Error, Debug)]
pub enum AuthError {
    #[error("Invalid credentials")]
    InvalidCredentials,
    
    #[error("Database error")]
    DbError(#[from] tokio_postgres::Error),
    
    #[error("Token generation failed")]
    TokenError,
    
    #[error("User not reviewed yet")]
    NotReviewed,
}