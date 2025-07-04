use chrono::NaiveDate;
use serde::{Serialize};

#[derive(Debug, Serialize)]
pub struct GetUserResponse {
    pub id: i32,
    pub name: String,
    pub email: String,
    pub nickname: String,
    pub sex: String,
    pub birthday: NaiveDate,
    pub gender: String,
    pub preference: String,
    pub bio: String,
    pub table_num: Option<i32>,
}


#[derive(serde::Deserialize)]
pub struct GetUserRequest {
   pub id: i32,
}


#[derive(Debug, Serialize)]
pub struct UpdateUserResponse {
    pub message: String,
}

#[derive(Debug, serde::Deserialize)]
pub struct UpdateUserRequest {
    pub name: Option<String>,
    pub nickname: Option<String>,
    pub birthday: Option<String>,
    pub bio: Option<String>,
}