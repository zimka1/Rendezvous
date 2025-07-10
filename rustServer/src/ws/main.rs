use super::process_login::process_login;
use super::process_logout::process_logout;
use super::process_private_msg::process_private_msg;
use super::process_check_verification_result::process_check_verification;
use super::process_verify_reject_user::{process_reject_user, process_verify_user};
use crate::auth::token::verify_token;
use crate::db::msg::save_message;
use crate::models::msg::{PrivateMsgRequest, SaveMsgRequest};
use crate::models::ws::{Command, COMMAND_MAP};
use crate::models::waiter::VerifyRejectUserRequest;
use futures_util::{SinkExt, StreamExt};
use once_cell::sync::Lazy;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::{
    mpsc::{unbounded_channel, UnboundedReceiver, UnboundedSender},
    RwLock,
};
use warp::ws::Message;

// Type alias for the sending side of the user message channel
pub type Tx = UnboundedSender<Message>;

// Type alias for the receiving side of the user message channel
type Rx = UnboundedReceiver<Message>;

// Type alias for the connected users map: user_id -> tx
pub type UsersMap = Arc<RwLock<HashMap<i32, Tx>>>;

// Global connected users map, accessible across modules
pub static CONNECTED_USERS: Lazy<UsersMap> = Lazy::new(|| Arc::new(RwLock::new(HashMap::new())));

// Main WebSocket handler, called when a client connects
pub async fn websocket_handler(ws: warp::ws::Ws) -> Result<impl warp::Reply, warp::Rejection> {
    Ok(ws.on_upgrade(|websocket| async move {
        // Split WebSocket into sender and receiver
        let (mut ws_sender, mut ws_receiver) = websocket.split();

        // Create unbounded channel for sending messages to this client
        let (tx, mut rx): (Tx, Rx) = unbounded_channel();

        // Spawn task to forward messages from rx to ws_sender
        tokio::task::spawn(async move {
            while let Some(msg) = rx.recv().await {
                if ws_sender.send(msg).await.is_err() {
                    break; // Exit if client disconnected
                }
            }
        });

        // Send welcome message to the client upon connection
        let _ = tx.send(Message::text("Welcome to Rendezvous"));

        // Main loop: handle incoming messages from the client
        while let Some(result) = ws_receiver.next().await {
            match result {
                Ok(msg) => {
                    // Check if the message is a text message
                    if let Ok(text) = msg.to_str() {
                        // Attempt to parse the incoming text as JSON
                        match serde_json::from_str::<Value>(text) {
                            Ok(parsed) => {
                                // Extract the "command" field from the JSON
                                let command_opt = parsed.get("command").and_then(|v| v.as_str());
                                if let Some(command_str) = command_opt {
                                    println!("Command: {}", command_str);

                                    // Map command string to Command enum using COMMAND_MAP
                                    if let Some(cmd) = COMMAND_MAP.get(command_str) {
                                        // Extract token from JSON if present
                                        let token_opt = parsed.get("token").and_then(|v| v.as_str());

                                        // Prepend "Bearer " to the token if it exists
                                        let token = token_opt.map(|t| format!("Bearer {}", t));

                                        // Verify token to get user_id, or use -1 if no token
                                        let user_id = token
                                            .as_deref()
                                            .map_or(Ok(-1), verify_token);
                                        
                                        // Match and handle the received command
                                        match cmd {
                                            Command::PrivateMsg => if let Ok(msg) = serde_json::from_value::<PrivateMsgRequest>(parsed.clone()) {
                                                process_private_msg(&msg, &tx).await;
                                            },
                                            Command::Login =>if let Ok(uid) = user_id{
                                                process_login(uid, &tx).await
                                            },
                                            Command::Logout => if let Ok(uid) = user_id{
                                                process_logout(uid, &tx).await
                                            },
                                            Command::SaveReadPrivateMsg => if let Ok(data) = serde_json::from_value::<SaveMsgRequest>(parsed.clone()) {
                                                let _ = save_message(&data).await;
                                            } else {
                                                println!("{:?}", parsed)
                                            },
                                            Command::VerifyUser => if let Ok(msg) = serde_json::from_value::<VerifyRejectUserRequest>(parsed.clone()) {
                                                process_verify_user(&msg, &tx).await
                                            },
                                            Command::RejectUser => if let Ok(msg) = serde_json::from_value::<VerifyRejectUserRequest>(parsed.clone()) {
                                                process_reject_user(&msg, &tx).await
                                            },
                                            Command::Match => println!("process_match(&parsed, &tx).await"),
                                            Command::CheckVerification => {
                                                process_check_verification(user_id, tx.clone()).await
                                            }
                                        }
                                    } else {
                                        // If the command is not recognized
                                        let _ = tx.send(Message::text("Unknown command"));
                                    }
                                } else {
                                    // If the "command" field is missing
                                    let _ = tx.send(Message::text("Missing command"));
                                }
                            }
                            Err(_) => {
                                // If JSON parsing failed
                                let _ = tx.send(Message::text("Invalid JSON"));
                            }
                        }
                    }
                }
                Err(e) => {
                    // Log WebSocket errors and break the loop on error
                    eprintln!("WebSocket error: {}", e);
                    break;
                }
            }
        }
    }))
}
