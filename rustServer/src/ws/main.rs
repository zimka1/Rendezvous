use super::process_login::process_login;
use warp::ws::{Message};
use futures_util::{StreamExt, SinkExt};
use serde_json::{Value};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::{RwLock, mpsc::{UnboundedSender, UnboundedReceiver, unbounded_channel}};
use once_cell::sync::Lazy;
use crate::models::ws::{Command, COMMAND_MAP};
use crate::auth::token::verify_token;

pub type Tx = UnboundedSender<Message>;
pub type UsersMap = Arc<RwLock<HashMap<i32, Tx>>>;

pub static CONNECTED_USERS: Lazy<UsersMap> = Lazy::new(|| Arc::new(RwLock::new(HashMap::new())));

pub async fn websocket_handler(ws: warp::ws::Ws) -> Result<impl warp::Reply, warp::Rejection> {
    Ok(ws.on_upgrade(|websocket| async move {
        let (mut ws_sender, mut ws_receiver) = websocket.split();
        let (tx, mut rx): (Tx, UnboundedReceiver<Message>) = unbounded_channel();

        // Task: forward messages from rx to ws_sender
        tokio::task::spawn(async move {
            while let Some(msg) = rx.recv().await {
                if ws_sender.send(msg).await.is_err() {
                    break;
                }
            }
        });

        // Send welcome message
        let _ = tx.send(Message::text("Welcome to Rendezvous"));

        while let Some(result) = ws_receiver.next().await {
            match result {
                Ok(msg) => {
                    if let Ok(text) = msg.to_str() {
                        match serde_json::from_str::<Value>(text) {
                            Ok(parsed) => {
                                let command_opt = parsed.get("command").and_then(|v| v.as_str());
                                if let Some(command_str) = command_opt {
                                    println!("Command: {}", command_str);
                                    if let Some(cmd) = COMMAND_MAP.get(command_str) {
                                        let token_opt = parsed.get("token").and_then(|v| v.as_str());
                                        let token = token_opt.map(|t| format!("Bearer {}", t));
                                        let user_id = token
                                            .as_deref()
                                            .map_or(Ok(-1), verify_token);
                                        match cmd {
                                            Command::PrivateMsg => println!("process_private_msg(&parsed, &tx).await"),
                                            Command::Login => process_login(user_id, tx.clone()).await,
                                            Command::Logout => println!("process_logout(tx.clone()).await"),
                                            Command::UserListDb => println!("process_user_list_db(tx.clone()).await"),
                                            Command::GetMessages => println!("process_get_messages(&parsed, &tx).await"),
                                            Command::GetLastMessage => println!("process_get_last_message(&parsed, &tx).await"),
                                            Command::SaveReadPrivateMsg => println!("process_save_read_private_msg(&parsed, &tx).await"),
                                            Command::GetUnreadMessagesCount => println!("process_get_unread_messages_count(&parsed, &tx).await"),
                                            Command::GetPendingUsers => println!("process_get_pending_users(tx.clone()).await"),
                                            Command::VerifyUser => println!("process_verify_user(&parsed, &tx).await"),
                                            Command::RejectUser => println!("process_reject_user(&parsed, &tx).await"),
                                            Command::Match => println!("process_match(&parsed, &tx).await"),
                                            Command::CheckVerification => println!("process_check_verification(user_id, &tx).await"),
                                        }
                                    } else {
                                        let _ = tx.send(Message::text("Unknown command"));
                                    }
                                } else {
                                    let _ = tx.send(Message::text("Missing command"));
                                }
                            }
                            Err(_) => {
                                let _ = tx.send(Message::text("Invalid JSON"));
                            }
                        }
                    }
                }
                Err(e) => {
                    eprintln!("WebSocket error: {}", e);
                    break;
                }
            }
        }
    }))
}
