use super::main::{Tx, CONNECTED_USERS};
use serde_json::json;
use warp::ws::Message;

pub async fn process_login(user_id: i32, tx: &Tx) {
    CONNECTED_USERS.write().await.insert(user_id, tx.clone());
    let response = json!({ "command": "logged_in", "user_id": user_id });
    let _ = tx.send(Message::text(response.to_string()));
    println!("User logged in with ID: {}", user_id);
    println!("{:?}", CONNECTED_USERS);
}