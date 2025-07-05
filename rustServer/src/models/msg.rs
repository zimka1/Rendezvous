use serde::Deserialize;
use serde::Serialize;

#[derive(Deserialize)]
pub struct PrivateMsgRequest {
    pub user_from: i32,
    pub user_to: i32,
    pub message: String,
    pub timestamp: String,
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
