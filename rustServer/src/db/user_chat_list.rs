use super::connection::get_db_client;
use crate::app_errors::user_chat_list::GetUserListError;
use tokio_postgres::Row;
use crate::models::user_chat_list::{UserListItem};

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
        .map_err(GetUserListError::DbError)?;

        let users = rows
        .iter()
        .map(|row: &Row| UserListItem {
            id: row.get(0),
            name: row.get(1),
        })
        .collect();

    Ok(users)
}