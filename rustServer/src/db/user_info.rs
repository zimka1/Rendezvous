use super::connection::get_db_client;
use crate::app_errors::user_info::{GetUserError, UpdateUserError};
use crate::models::user_info::{GetUserResponse, UpdateUserRequest};
use chrono::NaiveDate;

pub async fn get_user_by_id(user_id: i32) -> Result<Option<GetUserResponse>, GetUserError> {
    let client = get_db_client();
    let row = client
        .query_opt(
            "SELECT 
                u.name, u.email, u.nickname, u.sex, u.birthday, 
                u.gender, u.preference, u.bio, b.table_num,
                u.show_table_num
            FROM 
                users u
            LEFT JOIN 
                bars_users b ON u.id = b.user_id
            WHERE 
                u.id = $1",
            &[&user_id],
        )
        .await
        .map_err(GetUserError::DbError)?;

    if let Some(r) = row {
        let user_response = GetUserResponse {
            id: user_id,
            name: r.get::<_, String>(0),
            email: r.get::<_, String>(1),
            nickname: r.get::<_, String>(2),
            sex: r.get::<_, String>(3),
            birthday: r.get(4),
            gender: r.get::<_, String>(5),
            preference: r.get::<_, String>(6),
            bio: r.get::<_, String>(7),
            table_num: r.get::<_, Option<i32>>(8),
        };

        Ok(Some(user_response))
    } else {
        Ok(None)
    }
}

pub async fn update_user_in_db(
    user_id: i32,
    update_data: &UpdateUserRequest,
) -> Result<(), UpdateUserError> {
    let client = get_db_client();

    let birthday_date = match &update_data.birthday {
        Some(date_str) => Some(
            NaiveDate::parse_from_str(date_str, "%Y-%m-%d")
                .map_err(|_| UpdateUserError::InvalidDateFormat)?,
        ),
        None => None,
    };

    client
        .execute(
            r#"
        UPDATE users
        SET name = COALESCE($1, name),
            nickname = COALESCE($2, nickname),
            birthday = COALESCE($3, birthday),
            bio = COALESCE($4, bio)
        WHERE id = $5
        "#,
            &[
                &update_data.name,
                &update_data.nickname,
                &birthday_date,
                &update_data.bio,
                &user_id,
            ],
        )
        .await
        .map_err(UpdateUserError::DbError)?;

    Ok(())
}

pub async fn update_user_bio_in_db(user_id: i32, bio: &str) -> Result<(), UpdateUserError> {
    let client = get_db_client();

    client
        .execute("UPDATE users SET bio = $1 WHERE id = $2", &[&bio, &user_id])
        .await
        .map_err(UpdateUserError::DbError)?;

    Ok(())
}
