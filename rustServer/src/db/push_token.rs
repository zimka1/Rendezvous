use crate::db::connection::get_db_client;
use crate::app_errors::push_token::PushTokenError;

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
