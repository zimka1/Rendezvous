use warp::{Reply, Rejection, http::HeaderMap};
use crate::auth::token::verify_token;
use crate::db::user_info::get_user_by_id;
use crate::app_errors::user_info::GetUserError;
use serde_json::json;
use crate::models::user_info::GetUserQuery;

pub async fn handle_get_user(query: GetUserQuery, headers: HeaderMap) -> Result<Box<dyn Reply>, Rejection> {
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(GetUserError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(GetUserError::InvalidTokenFormat))?;

    verify_token(auth_header)
        .map_err(|_| warp::reject::custom(GetUserError::InvalidToken))?;

    match get_user_by_id(query.id).await {
        Ok(Some(user)) => Ok(Box::new(warp::reply::json(&user))),
        Ok(None) => {
            let error_message = "User not found";
            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": error_message })),
                warp::http::StatusCode::NOT_FOUND,
            )))
        }
        Err(e) => {
            let (status_code, error_message) = match e {
                GetUserError::MissingToken => (
                    warp::http::StatusCode::BAD_REQUEST,
                    "Missing Authorization token",
                ),
                GetUserError::InvalidTokenFormat | GetUserError::InvalidToken => (
                    warp::http::StatusCode::UNAUTHORIZED,
                    "Invalid or expired token",
                ),
                GetUserError::DbError(_) => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Database error",
                ),
            };

            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": error_message })),
                status_code,
            )))
        }
    }
}