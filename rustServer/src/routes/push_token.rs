use crate::app_errors::push_token::PushTokenError;
use crate::auth::token::verify_token;
use crate::db::push_token::save_push_token;
use crate::models::push_token::SavePushTokenRequest;
use serde_json::json;
use warp::{http::StatusCode, Rejection, Reply};

pub async fn handle_save_push_token(
    headers: warp::http::HeaderMap,
    body: SavePushTokenRequest,
) -> Result<impl Reply, Rejection> {
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(PushTokenError::MissingAuthHeader))?;
    let auth_str = auth_header
        .to_str()
        .map_err(|_| warp::reject::custom(PushTokenError::InvalidAuthHeaderFormat))?;

    let user_id =
        verify_token(auth_str).map_err(|_| warp::reject::custom(PushTokenError::InvalidToken))?;

    if !body.push_token.contains("ExponentPushToken") {
        return Err(warp::reject::custom(PushTokenError::InvalidPushTokenFormat));
    }

    save_push_token(user_id, &body.push_token)
        .await
        .map_err(warp::reject::custom)?;
    let json = warp::reply::json(&json!({ "status": "Push token saved successfully" }));
    Ok(warp::reply::with_status(json, StatusCode::OK))
}
