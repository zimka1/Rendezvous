use super::main::{Tx, CONNECTED_USERS};
use serde_json::json;
use warp::ws::Message;

pub async fn process_logout(user_id: i32, tx: &Tx) {
    let mut users = CONNECTED_USERS.write().await;
    if users.remove(&user_id).is_some() {
        let response = json!({ "command": "logged_out", "user_id": user_id });
        let _ = tx.send(Message::text(response.to_string()));
        println!("User logged out with ID: {}", user_id);
    } else {
        println!("User ID {} not found in connected users during logout.", user_id);
    }
}
