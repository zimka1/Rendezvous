use crate::db::connection::get_db_client;
use tokio_postgres::Error;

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
