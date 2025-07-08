use tokio_postgres::Error;
use super::connection::get_db_client;
use crate::app_errors::waiter::{GetPendingUsersError};
use crate::models::waiter::PendingUserItem;

pub async fn get_pending_users_from_db() -> Result<Vec<PendingUserItem>, GetPendingUsersError> {
    let client = get_db_client();

    let rows = client
        .query(
            r#"
            SELECT id, name, nickname, sex
            FROM users
            WHERE reviewed IS NULL AND role = 'user'
            "#,
            &[],
        )
        .await
        .map_err(GetPendingUsersError::DbError)?;

    let users = rows
        .iter()
        .map(|row| PendingUserItem {
            id: row.get(0),
            name: row.get(1),
            nickname: row.get(2),
            sex: row.get(3),
        })
        .collect();

    Ok(users)
}


pub async fn get_user_role(user_id: i32) -> Result<String, GetPendingUsersError> {
    let client = get_db_client();

    let row = client
        .query_one(
            "SELECT role FROM users WHERE id = $1",
            &[&user_id],
        )
        .await
        .map_err(GetPendingUsersError::DbError)?;

    let role: String = row.get(0);
    Ok(role)
}


pub async fn get_user_verification(user_id: i32) -> Result<Option<bool>, Error> {
    let client = get_db_client();

    let row = client
        .query_one("SELECT reviewed FROM users WHERE id = $1", 
        &[&user_id],
    ).await?;

    let reviewed: Option<bool> = row.get(0);

    Ok(reviewed)
}

pub async fn get_all_waiters() -> Result<Vec<i32>, Error> {
    let client = get_db_client();

    let rows = client
        .query(
            "SELECT id FROM users WHERE role = 'waiter'", 
            &[]
        )
        .await?;
    
    let waiter_ids = rows
        .into_iter()
        .map(|row| row.get::<_, i32>("id"))
        .collect();

    Ok(waiter_ids)
}

pub async fn delete_user_by_id(user_id: i32) -> Result<(), Error> {
    let client = get_db_client();

    let affected = client
        .execute(
            "DELETE FROM users WHERE id = $1",
            &[&user_id],
        )
        .await?;

    if affected == 0 {
        eprintln!("User with id {} not found", user_id);
    }

    Ok(())
}
