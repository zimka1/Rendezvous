mod auth;       // Authentication module
mod db;         // Database module
mod app_errors; // Application errors module

use std::net::SocketAddr;
use warp::{Filter, Rejection, Reply};
use futures_util::{SinkExt, StreamExt};
use serde_json::json;
use crate::app_errors::auth::AuthError;

use db::models::LoginRequest;

// Login request handler
pub async fn handle_login(body: LoginRequest) -> Result<Box<dyn Reply>, Rejection> {
    // Attempt to login user with provided credentials
    match db::auth::login_user(body).await {
        Ok(response) => Ok(Box::new(warp::reply::json(&response))),
        
        // Handle different authentication errors
        Err(e) => {
            let (status_code, error_message) = match e {
                AuthError::InvalidCredentials => (
                    warp::http::StatusCode::UNAUTHORIZED,
                    "Invalid email or password".to_string()
                ),
                AuthError::NotReviewed => (
                    warp::http::StatusCode::FORBIDDEN,
                    "Your account is awaiting review".to_string()
                ),
                AuthError::DbError(_) | AuthError::TokenError => (
                    warp::http::StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_string()
                ),
            };

            // Return error response with appropriate status code
            Ok(Box::new(warp::reply::with_status(
                warp::reply::json(&json!({ "error": error_message })),
                status_code
            )))
        }
    }
}

// WebSocket connection handler
async fn websocket_handler(ws: warp::ws::Ws) -> Result<impl Reply, Rejection> {
    // Handle WebSocket upgrade
    Ok(ws.on_upgrade(|websocket| async move {
        // Split WebSocket into sender and receiver
        let (mut ws_sender, mut ws_receiver) = websocket.split();

        // Send welcome message to client
        if let Err(e) = ws_sender.send(warp::ws::Message::text("Welcome to WebSocket!")).await {
            eprintln!("WebSocket send error: {}", e);
            return;
        }

        // Process incoming messages
        while let Some(result) = ws_receiver.next().await {
            match result {
                Ok(msg) => {
                    if msg.is_text() {
                        let text = msg.to_str().unwrap();
                        println!("Received message: {}", text);
                        
                        // Echo received message back to client
                        if let Err(e) = ws_sender.send(warp::ws::Message::text(format!("You said: {}", text))).await {
                            eprintln!("WebSocket send error: {}", e);
                            break;
                        }
                    } else if msg.is_close() {
                        println!("Client disconnected");
                        break;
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

// Main application entry point
#[tokio::main]
async fn main() {
    // Initialize database and create tables
    db::init_db().await.expect("Failed to initialize database");
    db::create_tables().await.expect("Failed to create tables");

    // Define route for login endpoint
    let login_route = warp::path!("login")
        .and(warp::post())
        .and(warp::body::json())
        .and_then(handle_login);

    // Define route for WebSocket endpoint
    let websocket_route = warp::path!("ws")
        .and(warp::ws())
        .and_then(websocket_handler);

    // Combine all routes with CORS support
    let routes = login_route
        .or(websocket_route)
        .with(warp::cors().allow_any_origin());

    // Start the server
    let addr: SocketAddr = "127.0.0.1:8080".parse().unwrap();
    println!("Server running on http://{}", addr);
    
    warp::serve(routes).run(addr).await;
}