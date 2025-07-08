use super::push_notification::send_push_notification;
use crate::db::waiter::{get_user_verification, get_all_waiters, delete_user_by_id};
use crate::ws::main::{Tx, CONNECTED_USERS};
use serde_json::json;
use crate::db::push_token::get_push_token_by_user_id;
use warp::ws::Message;

pub async fn process_check_verification(user_id: Result<i32, impl std::error::Error>, tx: Tx) {
    let id = match user_id {
        Ok(id) => id,
        Err(err) => {
            eprintln!("Invalid user_id: {}", err);
            return;
        }
    };
    match get_user_verification(id).await {
        Ok(Some(is_verified)) => {
            let response = json!({
                "command": "check_verification_result",
                "verified": is_verified,
                "answer": is_verified,
            });
            let _ = tx.send(Message::text(response.to_string()));

            if !is_verified {
                let _ = delete_user_by_id(id).await;
            }
        }
        Ok(None) => {
            let response = json!({
                "command": "check_verification_result",
                "verified": false,
                "answer": false,
            });
            let _ = tx.send(Message::text(response.to_string()));
            notify_waiters_about_new_user(id).await;
        }
        Err(_) => {
            let response = json!({
                "command": "check_verification_result",
                "verified": false,
                "error": "Database error or user not found"
            });
            let _ = tx.send(Message::text(response.to_string()));
        }
    }
}


pub async fn notify_waiters_about_new_user(user_id: i32) {
    match get_all_waiters().await {
        Ok(waiter_ids) => {
            let users = CONNECTED_USERS.read().await;
            for id in waiter_ids {
                if let Some(waiter_tx) = users.get(&id).cloned() {
                    let notification = json!({
                        "command": "new_user_to_verify",
                        "user_id": user_id,
                    });
                    let _ = waiter_tx.send(Message::text(notification.to_string()));
                    if let Some(push_token) = get_push_token_by_user_id(id).await {
                        let _ = send_push_notification(
                            &push_token,
                            "New user to verify",
                            "Please, verify user",
                        )
                        .await;
                    }
                }
            }
        }
        Err(err) => {
            eprintln!("Notify failed: {}", err);
        }
    }
}
