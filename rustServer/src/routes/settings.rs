use warp::{Reply, Rejection, http::HeaderMap};
use crate::auth::token::verify_token;
use crate::db::settings::get_user_settings;
use crate::app_errors::settings::SettingsError;
use serde_json::json;

pub async fn handle_get_settings(headers: HeaderMap) -> Result<Box<dyn Reply>, Rejection> {
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(SettingsError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(SettingsError::InvalidTokenFormat))?;

    let user_id = verify_token(auth_header)
        .map_err(|_| warp::reject::custom(SettingsError::InvalidToken))?;

    match get_user_settings(user_id).await {
        Ok(Some(settings)) => Ok(Box::new(warp::reply::json(&settings))),
        Ok(None) => {
            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": "User not found" })),
                warp::http::StatusCode::NOT_FOUND,
            )))
        }
        Err(e) => {
            let (status_code, error_message) = match e {
                SettingsError::MissingToken => (
                    warp::http::StatusCode::BAD_REQUEST,
                    "Missing Authorization token".to_string(),
                ),
                SettingsError::InvalidTokenFormat | SettingsError::InvalidToken => (
                    warp::http::StatusCode::UNAUTHORIZED,
                    "Invalid or expired token".to_string(),
                ),
                SettingsError::DbError(_) => (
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
