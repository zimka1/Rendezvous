use super::connection::get_db_client;
use tokio_postgres::Error;
use crate::models::msg::{LastMessageResponse, UnreadMessagesCountResponse};
use crate::app_errors::msg::MsgError;

pub async fn save_message(
    user_from: i32,
    user_to: i32,
    message: &str,
    timestamp: &str,
) -> Result<(), Error> {
    let client = get_db_client();
    client
        .execute(
            "INSERT INTO messages (user_from, user_to, hasBeenRead, timestamp, message) VALUES ($1, $2, $3, $4, $5)",
            &[&user_from, &user_to, &false, &timestamp, &message],
        )
        .await?;
    Ok(())
}


pub async fn get_last_message_from_db(user_from: i32, user_to: i32) -> Result<LastMessageResponse, MsgError> {
    let client = get_db_client();

    let row_opt = client
        .query_opt(
            r#"
            SELECT user_from, user_to, message
            FROM messages
            WHERE (user_from = $1 AND user_to = $2) OR (user_from = $2 AND user_to = $1)
            ORDER BY id DESC
            LIMIT 1
            "#,
            &[&user_from, &user_to],
        )
        .await
        .map_err(MsgError::DbError)?;

    if let Some(row) = row_opt {
        Ok(LastMessageResponse {
            user_from: row.get(0),
            user_to: row.get(1),
            message: row.get(2),
        })
    } else {
        Ok(LastMessageResponse {
            user_from,
            user_to,
            message: "".to_string(),
        })
    }
}


pub async fn get_unread_messages_count_from_db(
    user_from: i32,
    user_to: i32,
) -> Result<UnreadMessagesCountResponse, MsgError> {
    let client = get_db_client();

    let row = client
        .query_one(
            r#"
            SELECT COUNT(*)
            FROM messages
            WHERE user_from = $1 AND user_to = $2 AND hasBeenRead = FALSE
            "#,
            &[&user_from, &user_to],
        )
        .await
        .map_err(MsgError::DbError)?;

    let count: i64 = row.get(0);

    Ok(UnreadMessagesCountResponse {
        command: "unreadMessagesCount".to_string(),
        user_id: user_from,
        messages_count: count,
    })
}