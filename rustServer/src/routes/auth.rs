use crate::app_errors::auth::{LoginError, RegisterError, UnregisterError};
use crate::db::auth;
use crate::models::auth::{LoginRequest, RegisterRequest};
use serde_json::json;
use warp::{Rejection, Reply};

// Login request handler
pub async fn handle_login(body: LoginRequest) -> Result<Box<dyn Reply>, Rejection> {
    println!("Logiiiin");
    match auth::login_user(body).await {
        Ok(response) => Ok(Box::new(warp::reply::json(&response))),
        Err(e) => {
            let (status_code, error_message) = match e {
                LoginError::InvalidCredentials => (
                    warp::http::StatusCode::UNAUTHORIZED,
                    "Invalid email or password".to_string(),
                ),
                LoginError::NotReviewed => (
                    warp::http::StatusCode::FORBIDDEN,
                    "Your account is awaiting review".to_string(),
                ),
                LoginError::TokenError => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Failed to generate token".to_string(),
                ),
                LoginError::HashingError => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Password verification failed".to_string(),
                ),
                LoginError::DbError(_) => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Database error".to_string(),
                ),
            };

            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": error_message })),
                status_code,
            )))
        }
    }
}

// Register request handler
pub async fn handle_register(body: RegisterRequest) -> Result<Box<dyn Reply>, Rejection> {
    println!("Register!!");
    // Attempt to login user with provided credentials
    match auth::register_user(body).await {
        Ok(response) => Ok(Box::new(warp::reply::json(&response))),

        // Handle different authentication errors
        Err(e) => {
            let (status_code, error_message) = match e {
                RegisterError::DuplicateEmail => (
                    warp::http::StatusCode::CONFLICT,
                    "This email is already registered".to_string(),
                ),
                RegisterError::DbError(_)
                | RegisterError::TokenError
                | RegisterError::OtherError => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_string(),
                ),
            };

            // Return error response with appropriate status code
            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": error_message })),
                status_code,
            )))
        }
    }
}

pub async fn handle_unregister(
    headers: warp::http::HeaderMap,
) -> Result<Box<dyn Reply>, Rejection> {
    // Extract authorization token from headers
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(UnregisterError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(UnregisterError::InvalidTokenFormat))?;

    match auth::unregister_user(auth_header).await {
        Ok(()) => Ok(Box::new(warp::reply::with_status(
            warp::reply::json(&json!({ "status": "User deleted" })),
            warp::http::StatusCode::OK,
        ))),
        Err(e) => {
            let (status_code, error_message) = match e {
                UnregisterError::MissingToken => (
                    warp::http::StatusCode::BAD_REQUEST,
                    "Missing Authorization token".to_string(),
                ),
                UnregisterError::InvalidTokenFormat | UnregisterError::InvalidToken => (
                    warp::http::StatusCode::UNAUTHORIZED,
                    "Invalid or expired token".to_string(),
                ),
                UnregisterError::UserNotFound => (
                    warp::http::StatusCode::NOT_FOUND,
                    "User not found".to_string(),
                ),
                UnregisterError::DbError(_) => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Database error".to_string(),
                ),
            };

            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": error_message })),
                status_code,
            )))
        }
    }
}
