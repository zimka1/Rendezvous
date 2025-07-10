use super::push_notification::send_push_notification;
use crate::db::msg::save_message;
use crate::db::push_token::get_push_token_by_user_id;
use crate::models::msg::{PrivateMsgRequest, SaveMsgRequest};
use crate::ws::main::{Tx, CONNECTED_USERS};
use serde_json::json;
use warp::ws::Message;

pub async fn process_private_msg(parsed: &PrivateMsgRequest, tx: &Tx) {
    let user_from = parsed.user_from;
    let user_to = parsed.user_to;
    let message_text = &parsed.message;


    println!("User {} sent message to {}", user_from, user_to);

    let connected = {
        let users = CONNECTED_USERS.read().await;
        users.get(&user_to).cloned()
    };

    if let Some(user_tx) = connected {
        // User is online: send message directly
        let response = json!({
            "command": "private_msg",
            "user_from": user_from,
            "user_to": user_to,
            "message": message_text
        });
        let _ = user_tx.send(Message::text(response.to_string()));

        if let Some(push_token) = get_push_token_by_user_id(user_to).await {
            let _ = send_push_notification(
                &push_token,
                &format!("Message from {}", user_from),
                message_text,
            )
            .await;
        }
    } else {

        let save_msg_data = SaveMsgRequest {
            user_from: parsed.user_from,
            user_to: parsed.user_to,
            message: parsed.message.clone(),
            timestamp: parsed.timestamp,
            has_been_read: false,
        };        
        
        println!("{:?}", save_msg_data);
        // User is offline: save to database
        if let Err(e) = save_message(&save_msg_data).await {
            eprintln!("Failed to save message: {}", e);
            let _ = tx.send(Message::text("Failed to save message"));
            return;
        }

        if let Some(push_token) = get_push_token_by_user_id(user_to).await {
            let _ = send_push_notification(
                &push_token,
                &format!("Message from {}", user_from),
                message_text,
            )
            .await;
        }
    }

    // Send acknowledgment to the sender
    let ack = json!({
        "command": "sentAcknowledgement",
        "user_from": user_from,
        "user_to": user_to,
        "message": message_text
    });
    let _ = tx.send(Message::text(ack.to_string()));
}
