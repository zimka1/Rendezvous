use super::connection::get_db_client;
use tokio_postgres::Error;
use tokio_postgres::Row;
use crate::models::msg::{LastMessageResponse, UnreadMessagesCountResponse, MessageItem, SaveMsgRequest};
use crate::app_errors::msg::{MsgError, GetMessagesError};

pub async fn save_message(parsed: &SaveMsgRequest) -> Result<(), Error> {
    let user_from = parsed.user_from;
    let user_to = parsed.user_to;
    let has_been_read = parsed.has_been_read;
    let message_text = &parsed.message;
    let timestamp = &parsed.timestamp;
    
    let client = get_db_client();
    println!("{:?}", parsed);
    client
        .execute(
            "INSERT INTO messages (user_from, user_to, hasBeenRead, timestamp, message) VALUES ($1, $2, $3, $4, $5)",
            &[&user_from, &user_to, &has_been_read, &timestamp, &message_text],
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


pub async fn get_messages_before_from_db(
    user_id: i32,
    target_user_id: i32,
    before_id: i32,
    limit: i64,
) -> Result<Vec<MessageItem>, GetMessagesError> {
    let client = get_db_client();

    let rows = client
        .query(
            r#"
            SELECT id, user_from, user_to, message, hasBeenRead, timestamp
            FROM messages
            WHERE ((user_from = $1 AND user_to = $2) OR (user_from = $2 AND user_to = $1))
              AND id < $3
            ORDER BY id DESC
            LIMIT $4
            "#,
            &[&user_id, &target_user_id, &before_id, &limit],
        )
        .await
        .map_err(GetMessagesError::DbError)?;

    let messages = rows
        .iter()
        .map(|row: &Row| MessageItem {
            id: row.get(0),
            from: row.get(1),
            to: row.get(2),
            message: row.get(3),
            has_been_read: row.get(4),
            timestamp: row.get(5),
        })
        .collect();

    let unread_count_row = client
        .query_one(
            "SELECT COUNT(*) FROM messages WHERE user_from = $1 AND user_to = $2 AND hasBeenRead = FALSE",
            &[&target_user_id, &user_id],
        )
        .await
        .map_err(GetMessagesError::DbError)?;

    let unread_count: i64 = unread_count_row.get(0);

    if unread_count > 0 {
        client
            .execute(
                "UPDATE messages SET hasBeenRead = TRUE WHERE user_from = $1 AND user_to = $2",
                &[&target_user_id, &user_id],
            )
            .await
            .map_err(GetMessagesError::DbError)?;
    }

    Ok(messages)
}