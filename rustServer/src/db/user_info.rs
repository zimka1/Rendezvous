use super::connection::get_db_client;
use crate::models::user_info::{GetUserResponse};
use crate::app_errors::user_info::{GetUserError};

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
