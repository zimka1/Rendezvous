use crate::auth::token::verify_token;
use crate::db::msg::{get_last_message_from_db, get_unread_messages_count_from_db, get_messages_before_from_db};
use crate::app_errors::msg::{MsgError, GetMessagesError};
use warp::{http::HeaderMap, Rejection, Reply};
use warp::reply::json;
use crate::models::msg::{GetLastMessageRequest, GetUnreadMessagesCountRequest, GetMessagesQuery, GetMessagesResponse};

pub async fn handle_get_last_message(
    query: GetLastMessageRequest,
    headers: HeaderMap,
) -> Result<Box<dyn Reply>, Rejection> {
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(MsgError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(MsgError::InvalidTokenFormat))?;

    let user_from = verify_token(auth_header)
        .map_err(|_| warp::reject::custom(MsgError::InvalidToken))?;

    let user_to = query.user_id;

    let response = get_last_message_from_db(user_from, user_to)
        .await
        .map_err(|e| warp::reject::custom(e))?;

    Ok(Box::new(warp::reply::json(&response)))
}


pub async fn handle_get_unread_msg_count(
    query: GetUnreadMessagesCountRequest,
    headers: HeaderMap,
) -> Result<Box<dyn Reply>, Rejection> {
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(MsgError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(MsgError::InvalidTokenFormat))?;

    let user_to = verify_token(auth_header)
        .map_err(|_| warp::reject::custom(MsgError::InvalidToken))?;

    let user_from = query.user_id;

    let response = get_unread_messages_count_from_db(user_from, user_to)
        .await
        .map_err(|e| warp::reject::custom(e))?;

    Ok(Box::new(warp::reply::json(&response)))
}


pub async fn handle_get_messages_before(
    query: GetMessagesQuery,
    headers: HeaderMap,
) -> Result<Box<dyn Reply>, Rejection> {
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(GetMessagesError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(GetMessagesError::InvalidTokenFormat))?;

    let user_id = verify_token(auth_header)
        .map_err(|_| warp::reject::custom(GetMessagesError::InvalidToken))?;

    let target_user_id = query.user_id.ok_or_else(|| warp::reject::custom(GetMessagesError::MissingUserId))?;

    let before_id = query.before_id.unwrap_or(i32::MAX);
    let limit = 20;

    let messages = get_messages_before_from_db(user_id, target_user_id, before_id, limit)
        .await
        .map_err(|e| warp::reject::custom(e))?;

    let has_more = messages.len() as i64 == limit;

    let response = GetMessagesResponse {
        messages,
        has_more,
    };

    Ok(Box::new(json(&response)))
}
