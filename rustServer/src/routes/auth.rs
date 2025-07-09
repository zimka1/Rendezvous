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
            match e {
                LoginError::InvalidCredentials => {
                    let body = json!({ "error": "Invalid email or password" });
                    Ok(Box::new(warp::reply::with_status(
                        warp::reply::json(&body),
                        warp::http::StatusCode::UNAUTHORIZED,
                    )))
                },
                LoginError::NotReviewed { user_id, token, role, theme } => {
                    let body = json!({
                        "error": "Your account is awaiting review",
                        "user_id": user_id,
                        "token": token,
                        "role": role,
                        "theme": theme,
                    });
                    Ok(Box::new(warp::reply::with_status(
                        warp::reply::json(&body),
                        warp::http::StatusCode::FORBIDDEN,
                    )))
                },
                LoginError::TokenError => {
                    let body = json!({ "error": "Failed to generate token" });
                    Ok(Box::new(warp::reply::with_status(
                        warp::reply::json(&body),
                        warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    )))
                },
                LoginError::HashingError => {
                    let body = json!({ "error": "Password verification failed" });
                    Ok(Box::new(warp::reply::with_status(
                        warp::reply::json(&body),
                        warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    )))
                },
                LoginError::DbError(_) => {
                    let body = json!({ "error": "Database error" });
                    Ok(Box::new(warp::reply::with_status(
                        warp::reply::json(&body),
                        warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    )))
                },
            }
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
