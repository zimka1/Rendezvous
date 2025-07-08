use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct PendingUserItem {
    pub id: i32,
    pub name: String,
    pub nickname: String,
    pub sex: String,
}

#[derive(Debug, Serialize)]
pub struct PendingUsersResponse {
    pub users: Vec<PendingUserItem>,
}


