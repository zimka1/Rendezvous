use serde::Deserialize;

#[derive(Deserialize)]
pub struct PrivateMsgRequest {
    pub user_from: i32,
    pub user_to: i32,
    pub message: String,
    pub timestamp: String,
}
