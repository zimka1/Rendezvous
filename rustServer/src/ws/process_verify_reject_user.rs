use crate::db::push_token::get_push_token_by_user_id;
use super::push_notification::send_push_notification;
use serde_json::json;
use warp::ws::Message;
use crate::db::connection::get_db_client;
use crate::ws::main::{Tx, CONNECTED_USERS};
use crate::models::waiter::VerifyRejectUserRequest;


pub async fn process_verify_user(parsed: &VerifyRejectUserRequest, client_tx: &Tx) {
    let client = get_db_client();
    let result = client
        .execute("UPDATE users SET reviewed = TRUE WHERE id = $1", &[&parsed.user_id])
        .await;

    match result {
        Ok(_) => {
            println!("Verified for {}", parsed.user_id);
            let message = json!({"command": "user_verified", "user_id": parsed.user_id}).to_string();
            
            let _ = client_tx.send(Message::text(message));
            let users = CONNECTED_USERS.read().await;
            if let Some(tx) = users.get(&parsed.user_id) {
                let _ = tx.send(Message::text(json!({"command": "account_verified"}).to_string()));
            }

            if let Some(push_token) = get_push_token_by_user_id(parsed.user_id).await {
                let _ = send_push_notification(&push_token, "Verification update", "Tap Refresh to see the result.").await;
            }
        },
        Err(e) => {
            eprintln!("Error verifying user {}: {}", parsed.user_id, e);
        }
    }
}

pub async fn process_reject_user(parsed: &VerifyRejectUserRequest, client_tx: &Tx) {
    let client = get_db_client();
    let result = client
        .execute("UPDATE users SET reviewed = FALSE WHERE id = $1", &[&parsed.user_id])
        .await;

    match result {
        Ok(_) => {
            println!("Rejected for {}", parsed.user_id);
            let message = json!({"command": "user_rejected", "user_id": parsed.user_id}).to_string();
            
            let _ = client_tx.send(Message::text(message));
            let users = CONNECTED_USERS.read().await;
            if let Some(tx) = users.get(&parsed.user_id) {
                let _ = tx.send(Message::text(json!({"command": "account_rejected"}).to_string()));
            }

            if let Some(push_token) = get_push_token_by_user_id(parsed.user_id).await {
                let _ = send_push_notification(&push_token, "Verification update", "Tap Refresh to see the result.").await;
            }
        },
        Err(e) => {
            eprintln!("Error rejecting user {}: {}", parsed.user_id, e);
        }
    }
}
