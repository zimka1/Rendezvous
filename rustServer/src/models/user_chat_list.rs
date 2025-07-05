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
}