use super::main::{CONNECTED_USERS, Tx};
use warp::ws::{Message};
use serde_json::{json};

pub async fn process_login(user_id: Result<i32, impl std::error::Error>, tx: Tx) {
    if let Ok(uid) = user_id {
        println!("{}", uid);
        CONNECTED_USERS.write().await.insert(uid, tx.clone());

        let response = json!({ "command": "logged_in", "user_id": uid });
        let _ = tx.send(Message::text(response.to_string()));
        println!("User logged in with ID: {}", uid);
    } else {
        let _ = tx.send(Message::text("Invalid or missing user_id"));
    }
}
