mod auth;       // Authentication module
mod db;         // Database module
mod app_errors; // Application errors module
mod routes;     // HTTP routes module
mod models;     // 

// Standard library and external crate imports
use std::net::SocketAddr;
use warp::{Filter, Rejection, Reply};
use futures_util::{SinkExt, StreamExt};
use crate::routes::auth::{handle_login, handle_register, handle_unregister};
use crate::routes::settings::{handle_get_settings, handle_update_settings};
use crate::models::user_info::{UpdateUserRequest};
use crate::routes::user_info::{handle_get_user, handle_update_user};
use crate::models::user_info::GetUserQuery;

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

    // Define route for login endpoint
    let register_route = warp::path!("register")
        .and(warp::post())
        .and(warp::body::json())
        .and_then(handle_register);

    let unregister_route = warp::path!("unregister")
        .and(warp::delete())
        .and(warp::header::headers_cloned())
        .and_then(handle_unregister);

    let get_settings_route = warp::path!("get_settings")
        .and(warp::get())
        .and(warp::header::headers_cloned())
        .and_then(handle_get_settings);

    let update_settings_route = warp::path!("update_settings")
        .and(warp::put())
        .and(warp::header::headers_cloned())
        .and(warp::body::json())
        .and_then(handle_update_settings);

    let get_user_route = warp::path("get_user")
        .and(warp::get())
        .and(warp::query::<GetUserQuery>())
        .and(warp::header::headers_cloned())
        .and_then(handle_get_user);

    let update_user_route = warp::path("update_user")
        .and(warp::put())
        .and(warp::body::json::<UpdateUserRequest>())
        .and(warp::header::headers_cloned())
        .and_then(handle_update_user);

    // Define route for WebSocket endpoint
    let websocket_route = warp::path!("ws")
        .and(warp::ws())
        .and_then(websocket_handler);

    // Combine all routes with CORS support
    let routes = login_route
        .or(register_route)
        .or(unregister_route)
        .or(get_settings_route)
        .or(update_settings_route)
        .or(get_user_route)
        .or(update_user_route)
        .or(websocket_route)
        .with(warp::cors().allow_any_origin());

    // Start the server
    let addr: SocketAddr = "127.0.0.1:8080".parse().unwrap();
    println!("Server running on http://{}", addr);
    
    warp::serve(routes).run(addr).await;
}