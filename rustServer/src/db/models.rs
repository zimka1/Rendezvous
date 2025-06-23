use serde::{Serialize, Deserialize};
use chrono::NaiveDate;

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
    pub reviewed: Option<bool>,
    pub theme: String,
}


#[derive(Debug, Deserialize)]
pub struct RegisterRequest {
    pub name: String,
    pub email: String,
    pub password: String,
    pub nickname: String,
    pub sex: String,
    pub birthday: NaiveDate,
    pub gender: String,
    pub preference: String,
    pub bio: String,
}


#[derive(Debug, Serialize, Deserialize)]
pub struct RegisterResponse{
    pub status: String,
    pub user_id: i32,
    pub token: String,
}


#[derive(Debug, Serialize, Deserialize)]
pub struct GetSettingsResponse {
    pub show_age: bool,
    pub show_table_num: bool,
    pub show_only_after_match: bool,
    pub theme: String,
    pub min_age: i32,
    pub max_age: i32,
    pub preference: String,
}