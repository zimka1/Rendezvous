use crate::auth::token::verify_token;
use crate::db::msg::{get_last_message_from_db, get_unread_messages_count_from_db};
use crate::app_errors::msg::MsgError;
use warp::{http::HeaderMap, Rejection, Reply};
use crate::models::msg::{GetLastMessageRequest, GetUnreadMessagesCountRequest};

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