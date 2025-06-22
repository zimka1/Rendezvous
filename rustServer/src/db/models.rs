use serde::{Serialize, Deserialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LoginResponse {
    pub user_id: i32,
    pub token: String,
    pub role: String,
    pub theme: String,
}

#[derive(Debug)]
pub struct UserAuth {
    pub id: i32,
    pub password_salt: String,
    pub password_hash: String,
    pub role: String,
    pub reviewed: bool,
    pub theme: String,
}