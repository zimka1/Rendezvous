use crate::app_errors::user_chat_list::GetUserListError;
use crate::db::user_chat_list::get_user_list_from_db;
use crate::auth::token::verify_token;
use crate::models::user_chat_list::UserListResponse;
use warp::{http::HeaderMap, Rejection, Reply};
use serde_json::json;

pub async fn handle_get_user_chat_list(headers: HeaderMap) -> Result<Box<dyn Reply>, Rejection> {
    // Извлечение и проверка токена
    let auth_header = headers
        .get("authorization")
        .ok_or_else(|| warp::reject::custom(GetUserListError::MissingToken))?
        .to_str()
        .map_err(|_| warp::reject::custom(GetUserListError::InvalidTokenFormat))?;

    let user_id = verify_token(auth_header)
        .map_err(|_| warp::reject::custom(GetUserListError::InvalidToken))?;

    // Получение списка пользователей из БД
    match get_user_list_from_db(user_id).await {
        Ok(users) => {
            let response = UserListResponse {
                command: "user_list".to_string(),
                users,
            };
            Ok(Box::new(warp::reply::json(&response)))
        }
        Err(e) => {
            let (status_code, error_message) = match e {
                GetUserListError::MissingToken => (
                    warp::http::StatusCode::BAD_REQUEST,
                    "Missing Authorization token",
                ),
                GetUserListError::InvalidTokenFormat | GetUserListError::InvalidToken => (
                    warp::http::StatusCode::UNAUTHORIZED,
                    "Invalid or expired token",
                ),
                GetUserListError::DbError(_) => (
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
