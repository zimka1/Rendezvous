use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct UserListResponse {
    pub command: String,
    pub users: Vec<UserListItem>,
}

#[derive(Debug, Serialize)]
pub struct UserListItem {
    pub id: i32,
    pub name: String,
    pub unread_count: i64,
    pub last_message: Option<LastMessage>,
}

#[derive(Debug, Serialize)]
pub struct LastMessage {
    pub id: i32,
    pub from_user_id: i32,
    pub to_user_id: i32,
    pub text: String,
}
