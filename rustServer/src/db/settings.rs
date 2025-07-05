use super::connection::get_db_client;
use crate::models::settings::{GetSettingsResponse, UpdateSettingsRequest};

use crate::app_errors::settings::{SettingsError, UpdateSettingsError};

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

pub async fn update_user_settings(
    user_id: i32,
    data: UpdateSettingsRequest,
) -> Result<(), UpdateSettingsError> {
    let client = get_db_client();

    client
        .execute(
            "UPDATE users SET
                show_age = $1,
                show_table_num = $2,
                show_only_after_match = $3,
                theme = $4,
                min_age = $5,
                max_age = $6,
                preference = $7
             WHERE id = $8",
            &[
                &data.show_age,
                &data.show_table_num,
                &data.show_only_after_match,
                &data.theme,
                &data.min_age,
                &data.max_age,
                &data.preference,
                &user_id,
            ],
        )
        .await
        .map_err(UpdateSettingsError::DbError)?;

    Ok(())
}
