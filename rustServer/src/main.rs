mod auth;       // Authentication module
mod db;         // Database module
mod app_errors; // Application errors module
mod routes;     // HTTP routes module
mod models;     // 
mod ws;

// Standard library and external crate imports
use std::net::SocketAddr;
use warp::{Filter,};
use crate::routes::auth::{handle_login, handle_register, handle_unregister};
use crate::routes::settings::{handle_get_settings, handle_update_settings};
use crate::models::user_info::UpdateUserRequest;
use crate::models::settings::UpdateSettingsRequest;
use crate::routes::user_info::{handle_get_user, handle_update_user};
use crate::models::user_info::GetUserRequest;
use crate::models::auth::{RegisterRequest, LoginRequest};
use crate::routes::push_token::handle_save_push_token;
use crate::models::push_token::SavePushTokenRequest;
use crate::ws::main::websocket_handler;

// Main application entry point
#[tokio::main]
async fn main() {
    // Initialize database and create tables
    db::init_db().await.expect("Failed to initialize database");
    db::create_tables().await.expect("Failed to create tables");

    // Define route for login endpoint
    let login_route = warp::path!("login")
        .and(warp::post())
        .and(warp::body::json::<LoginRequest>())
        .and_then(handle_login);

    // Define route for login endpoint
    let register_route = warp::path!("register")
        .and(warp::post())
        .and(warp::body::json::<RegisterRequest>())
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
        .and(warp::body::json::<UpdateSettingsRequest>())
        .and_then(handle_update_settings);

    let get_user_route = warp::path("get_user")
        .and(warp::get())
        .and(warp::query::<GetUserRequest>())
        .and(warp::header::headers_cloned())
        .and_then(handle_get_user);

    let update_user_route = warp::path("update_user")
        .and(warp::put())
        .and(warp::body::json::<UpdateUserRequest>())
        .and(warp::header::headers_cloned())
        .and_then(handle_update_user);

    let save_push_token_route = warp::path!("save_push_token")
        .and(warp::post())
        .and(warp::header::headers_cloned())
        .and(warp::body::json::<SavePushTokenRequest>())
        .and_then(handle_save_push_token);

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
        .or(save_push_token_route)
        .or(websocket_route)
        .with(warp::cors().allow_any_origin());

    // Start the server
    let addr: SocketAddr = "0.0.0.0:8080".parse().unwrap();
    println!("Server running on http://{}", addr);
    
    warp::serve(routes).run(addr).await;
}