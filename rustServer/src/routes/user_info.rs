use warp::{Reply, Rejection, http::HeaderMap};
use crate::auth::token::verify_token;
use crate::db::user_info::{get_user_by_id, update_user_bio_in_db, update_user_in_db};
use crate::models::user_info::{UpdateUserRequest, UpdateUserResponse};
use crate::app_errors::user_info::{GetUserError, UpdateUserError};
use serde_json::json;
use crate::models::user_info::GetUserRequest;

pub async fn handle_get_user(query: GetUserRequest, headers: HeaderMap) -> Result<Box<dyn Reply>, Rejection> {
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


pub async fn handle_update_user(
    update_data: UpdateUserRequest,
    headers: HeaderMap,
) -> Result<Box<dyn Reply>, Rejection>  {
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(GetUserError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(GetUserError::InvalidTokenFormat))?;

    let user_id = verify_token(&auth_header)
        .map_err(|_| warp::reject::custom(UpdateUserError::InvalidToken))?;
    
    if update_data.name.is_none() 
        && update_data.nickname.is_none() 
        && update_data.birthday.is_none() 
    {
        if let Some(bio) = update_data.bio {
            update_user_bio_in_db(user_id, &bio)
                .await
                .map_err(|e| warp::reject::custom(e))?;
        }
    } else {
        update_user_in_db(user_id, &update_data)
            .await
            .map_err(|e| warp::reject::custom(e))?;
    }

    Ok(Box::new(warp::reply::json(&UpdateUserResponse {
        message: "User updated".to_string(),
    })))
}