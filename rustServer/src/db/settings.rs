use super::connection::get_db_client;
use super::models::{GetSettingsResponse};

use crate::app_errors::settings::SettingsError;

pub async fn get_user_settings(user_id: i32) -> Result<Option<GetSettingsResponse>, SettingsError> {
    let client = get_db_client();
    let row = client
        .query_opt(
            "SELECT show_age, show_table_num, show_only_after_match, theme, min_age, max_age, preference 
             FROM users WHERE id = $1",
            &[&user_id],
        )
        .await
        .map_err(SettingsError::DbError)?;

    if let Some(r) = row {
        Ok(Some(GetSettingsResponse {
            show_age: r.get::<_, Option<bool>>(0).unwrap_or(false),
            show_table_num: r.get::<_, Option<bool>>(1).unwrap_or(false),
            show_only_after_match: r.get::<_, Option<bool>>(2).unwrap_or(false),
            theme: r.get::<_, Option<String>>(3).unwrap_or("light".into()),
            min_age: r.get::<_, Option<i32>>(4).unwrap_or(18),
            max_age: r.get::<_, Option<i32>>(5).unwrap_or(100),
            preference: r.get::<_, Option<String>>(6).unwrap_or("any".into()),
        }))
    } else {
        Ok(None)
    }
}
