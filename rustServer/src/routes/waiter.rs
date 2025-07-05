use warp::{http::HeaderMap, Rejection, Reply};
use crate::app_errors::waiter::GetPendingUsersError;
use crate::db::waiter::{get_pending_users_from_db, get_user_role};
use crate::models::waiter::PendingUsersResponse;
use warp::reply::json;
use crate::auth::token::verify_token;

pub async fn handle_get_pending_users(
    headers: HeaderMap,
) -> Result<Box<dyn Reply>, Rejection> {
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(GetPendingUsersError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(GetPendingUsersError::InvalidTokenFormat))?;

    let user_id = verify_token(auth_header)
        .map_err(|_| warp::reject::custom(GetPendingUsersError::InvalidToken))?;

    let role = get_user_role(user_id)
        .await
        .map_err(|e| warp::reject::custom(e))?;

    if role != "waiter" {
        return Err(warp::reject::custom(GetPendingUsersError::Forbidden));
    }

    let users = get_pending_users_from_db()
        .await
        .map_err(|e| warp::reject::custom(e))?;

    let response = PendingUsersResponse {
        users,
    };

    Ok(Box::new(json(&response)))
}
