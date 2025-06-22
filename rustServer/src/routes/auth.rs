use serde_json::json;
use crate::app_errors::auth::{LoginError, RegisterError};
use warp::{Rejection, Reply};
use crate::db::{models::LoginRequest, models::RegisterRequest};
use crate::db::auth;

// Login request handler
pub async fn handle_login(body: LoginRequest) -> Result<Box<dyn Reply>, Rejection> {
    // Attempt to login user with provided credentials
    match auth::login_user(body).await {
        Ok(response) => Ok(Box::new(warp::reply::json(&response))),
        
        // Handle different authentication errors
        Err(e) => {
            let (status_code, error_message) = match e {
                LoginError::InvalidCredentials => (
                    warp::http::StatusCode::UNAUTHORIZED,
                    "Invalid email or password".to_string()
                ),
                LoginError::NotReviewed => (
                    warp::http::StatusCode::FORBIDDEN,
                    "Your account is awaiting review".to_string()
                ),
                LoginError::DbError(_) | LoginError::TokenError => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_string()
                ),
            };

            // Return error response with appropriate status code
            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": error_message })),
                status_code
            )))
        }
    }
}


// Register request handler
pub async fn handle_register(body: RegisterRequest) -> Result<Box<dyn Reply>, Rejection> {
    // Attempt to login user with provided credentials
    match auth::register_user(body).await {
        Ok(response) => Ok(Box::new(warp::reply::json(&response))),
        
        // Handle different authentication errors
        Err(e) => {
            let (status_code, error_message) = match e {
                RegisterError::DuplicateEmail => (
                    warp::http::StatusCode::CONFLICT,
                    "This email is already registered".to_string()
                ),
                RegisterError::DbError(_) | RegisterError::TokenError | RegisterError::OtherError => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_string()
                ),

            };

            // Return error response with appropriate status code
            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": error_message })),
                status_code
            )))
        }
    }
}