use crate::app_errors::push_token::PushTokenError;
use crate::db::connection::get_db_client;

pub async fn save_push_token(user_id: i32, push_token: &str) -> Result<(), PushTokenError> {
    let client = get_db_client();

    let rows_updated = client
        .execute(
            "UPDATE users SET expo_push_token = $1 WHERE id = $2",
            &[&push_token, &user_id],
        )
        .await
        .map_err(PushTokenError::DatabaseError)?;

    if rows_updated == 0 {
        return Err(PushTokenError::UserNotFound);
    }

    Ok(())
}

pub async fn get_push_token_by_user_id(user_id: i32) -> Option<String> {
    let client = get_db_client();
    let row = client
        .query_opt(
            "SELECT expo_push_token FROM users WHERE id = $1",
            &[&user_id],
        )
        .await
        .ok()??;
    row.get(0)
}
