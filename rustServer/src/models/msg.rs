use serde::Deserialize;
use serde::Serialize;
use chrono::{DateTime, Utc};


#[derive(Deserialize, Clone)]
pub struct PrivateMsgRequest {
    pub user_from: i32,
    pub user_to: i32,
    pub message: String,
    pub timestamp: DateTime<Utc>,
}

#[derive(Deserialize, Clone, Debug)]
pub struct SaveMsgRequest {
    pub user_from: i32,
    pub user_to: i32,
    pub message: String,
    pub has_been_read: bool,
    pub timestamp: DateTime<Utc>,
}


#[derive(Debug, Serialize)]
pub struct LastMessageResponse {
    pub user_from: i32,
    pub user_to: i32,
    pub message: String,
}


#[derive(Debug, Deserialize)]
pub struct GetLastMessageRequest {
    pub user_id: i32,
}


#[derive(Debug, Serialize)]
pub struct UnreadMessagesCountResponse {
    pub command: String,
    pub user_id: i32,
    pub messages_count: i64,
}

#[derive(Debug, Deserialize)]
pub struct GetUnreadMessagesCountRequest {
    pub user_id: i32,
}


#[derive(Debug, Serialize)]
pub struct MessageItem {
    pub id: i32,
    pub from: i32,
    pub to: i32,
    pub message: String,
    pub has_been_read: bool,
    pub timestamp: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct GetMessagesResponse {
    pub messages: Vec<MessageItem>,
    pub has_more: bool,
}

#[derive(Debug, Deserialize)]
pub struct GetMessagesQuery {
    pub user_id: Option<i32>,
    pub before_id: Option<i32>,
}
