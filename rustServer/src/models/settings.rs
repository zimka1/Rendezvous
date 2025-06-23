use serde::{Serialize, Deserialize};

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


#[derive(Debug, Deserialize)]
pub struct UpdateSettingsRequest {
    pub show_age: bool,
    pub show_table_num: bool,
    pub show_only_after_match: bool,
    pub min_age: i32,
    pub max_age: i32,
    pub preference: String,
    pub theme: String,
}