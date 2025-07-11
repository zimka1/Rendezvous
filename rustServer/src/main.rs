mod app_errors; // Application errors module
mod auth; // Authentication module
mod db; // Database module
mod models; //
mod routes; // HTTP routes module
mod ws;

// Standard library and external crate imports
use crate::models::auth::{LoginRequest, RegisterRequest};
use crate::models::push_token::SavePushTokenRequest;
use crate::models::settings::UpdateSettingsRequest;
use crate::models::user_info::GetUserRequest;
use crate::models::user_info::UpdateUserRequest;
use crate::models::msg::{GetLastMessageRequest, GetUnreadMessagesCountRequest, GetMessagesQuery};
use crate::routes::auth::{handle_login, handle_register, handle_unregister};
use crate::routes::push_token::handle_save_push_token;
use crate::routes::settings::{handle_get_settings, handle_update_settings};
use crate::routes::user_info::{handle_get_user, handle_update_user};
use crate::routes::user_chat_list::handle_get_user_chat_list;
use crate::routes::msg::{handle_get_last_message, handle_get_unread_msg_count, handle_get_messages_before};
use crate::routes::waiter::handle_get_pending_users;
use crate::ws::main::websocket_handler;
use std::net::SocketAddr;
use warp::Filter;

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

    let get_user_chat_list_route = warp::path("get_user_chat_list")
        .and(warp::get())
        .and(warp::header::headers_cloned())
        .and_then(handle_get_user_chat_list);

    let get_last_message_route = warp::path("get_last_message")
        .and(warp::get())
        .and(warp::query::<GetLastMessageRequest>())
        .and(warp::header::headers_cloned())
        .and_then(handle_get_last_message);

    let get_unread_msg_count_route = warp::path("get_unread_msg_count")
        .and(warp::get())
        .and(warp::query::<GetUnreadMessagesCountRequest>())
        .and(warp::header::headers_cloned())
        .and_then(handle_get_unread_msg_count);

    let get_messages_before_route = warp::path("get_messages_before")
        .and(warp::get())
        .and(warp::query::<GetMessagesQuery>())
        .and(warp::header::headers_cloned())
        .and_then(handle_get_messages_before);

    let get_pending_users_route = warp::path("get_pending_users")
        .and(warp::get())
        .and(warp::header::headers_cloned())
        .and_then(handle_get_pending_users);
    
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
        .or(get_user_chat_list_route)
        .or(get_last_message_route)
        .or(get_unread_msg_count_route)
        .or(get_messages_before_route)
        .or(get_pending_users_route)
        .or(websocket_route)
        .or(save_push_token_route)
        .with(warp::cors().allow_any_midnight());

    // Start the server
    let addr: SocketAddr = "0.0.0.0:8080".parse().unwrap();
    println!("Server running on http://{}", addr);

    warp::serve(routes).run(addr).await;
}
