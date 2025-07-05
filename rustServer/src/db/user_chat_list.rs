use super::connection::get_db_client;
use crate::app_errors::user_chat_list::GetUserListError;
use crate::models::user_chat_list::{UserListItem, LastMessage};

pub async fn get_user_list_from_db(user_id: i32) -> Result<Vec<UserListItem>, GetUserListError> {
    let client = get_db_client();
    let rows = client
        .query(
            r#"
            SELECT u.id, u.name
            FROM users u
            WHERE u.id != $1 AND u.id IN (
                SELECT CASE
                         WHEN m.user1_id = $1 THEN m.user2_id
                         WHEN m.user2_id = $1 THEN m.user1_id
                       END
                FROM matches m
                WHERE (m.user1_id = $1 OR m.user2_id = $1) AND m.active = TRUE
            )
            "#,
            &[&user_id],
        )
        .await
        .map_err(|e| {
            println!("DB error: {:?}", e);
            GetUserListError::DbError(e)
        })?;

    let mut users = Vec::new();

    for row in rows {
        let chat_user_id: i32 = row.get(0);
        let chat_user_name: String = row.get(1);

        let unread_count_row = client
            .query_one(
                r#"
                SELECT COUNT(*) FROM messages
                WHERE user_from = $1 AND user_to = $2 AND hasBeenRead = FALSE
                "#,
                &[&chat_user_id, &user_id],
            )
            .await
            .map_err(|e| {
                println!("DB error: {:?}", e);
                GetUserListError::DbError(e)
            })?;

        let unread_count: i64 = unread_count_row.get(0);

        let last_msg_row = client
            .query_opt(
                r#"
                SELECT id, user_from, user_to, message
                FROM messages
                WHERE (user_from = $1 AND user_to = $2) OR (user_from = $2 AND user_to = $1)
                ORDER BY id DESC
                LIMIT 1
                "#,
                &[&chat_user_id, &user_id],
            )
            .await
            .map_err(|e| {
                println!("DB error: {:?}", e);
                GetUserListError::DbError(e)
            })?;

        let last_message = last_msg_row.map(|msg_row| LastMessage {
            id: msg_row.get(0),
            from_user_id: msg_row.get(1),
            to_user_id: msg_row.get(2),
            text: msg_row.get(3),
        });

        users.push(UserListItem {
            id: chat_user_id,
            name: chat_user_name,
            unread_count,
            last_message,
        });
    }

    Ok(users)
}
