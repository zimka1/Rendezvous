use super::connection::get_db_client;
use crate::app_errors::auth::{LoginError, RegisterError, UnregisterError};
use crate::auth::token::verify_token;
use crate::auth::{password, token};
use crate::models::auth::{
    LoginRequest, LoginResponse, RegisterRequest, RegisterResponse, UserAuth,
};

// Handle user login process
pub async fn login_user(login_data: LoginRequest) -> Result<LoginResponse, LoginError> {
    // Fetch user auth data from database
    let row = get_db_client()
        .query_opt(
            "SELECT id, password_salt, password_hash, role, reviewed, theme 
             FROM users WHERE email = $1",
            &[&login_data.email],
        )
        .await
        .map_err(LoginError::DbError)?;

    let row = match row {
        Some(r) => r,
        None => return Err(LoginError::InvalidCredentials),
    };

    // Map database row to UserAuth struct
    let user_auth = UserAuth {
        id: row.get(0),
        password_salt: row.get(1),
        password_hash: row.get(2),
        role: row.get(3),
        reviewed: row.get(4),
        theme: row.get(5),
    };

    // Verify password
    let password_ok = password::verify_password(
        &login_data.password,
        &user_auth.password_salt,
        &user_auth.password_hash,
    )
    .map_err(|_| LoginError::HashingError)?;

    if !password_ok {
        return Err(LoginError::InvalidCredentials);
    }

    // Generate JWT token
    let token = token::create_token(user_auth.id).map_err(|_| LoginError::TokenError)?;

    // Check if account is reviewed
    if user_auth.reviewed.unwrap_or(false) == false && user_auth.role == "user" {
        return Err(LoginError::NotReviewed {
            user_id: user_auth.id,
            token,
            role: user_auth.role.clone(),
            theme: user_auth.theme.clone(),
        });
    }

    // Return successful login response
    Ok(LoginResponse {
        user_id: user_auth.id,
        token,
        role: user_auth.role,
        theme: user_auth.theme,
    })
}


pub async fn register_user(
    register_data: RegisterRequest,
) -> Result<RegisterResponse, RegisterError> {
    let insert_sql = r#"
        INSERT INTO users (name, email, nickname, sex, birthday, password_salt, password_hash, gender, preference, bio, role)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id
    "#;

    let role = "user";
    let gender = if register_data.gender.is_empty() {
        None
    } else {
        Some(register_data.gender.as_str())
    };

    let (password_salt, password_hash) =
        password::hash_password(&register_data.password).map_err(|_| RegisterError::OtherError)?;

    let client = get_db_client();
    let result = client
        .query_one(
            insert_sql,
            &[
                &register_data.name,
                &register_data.email,
                &register_data.nickname,
                &register_data.sex,
                &register_data.birthday,
                &password_salt,
                &password_hash,
                &gender,
                &register_data.preference,
                &register_data.bio,
                &role,
            ],
        )
        .await;

    match result {
        Ok(row) => {
            let user_id: i32 = row.get(0);
            let token = token::create_token(user_id).map_err(|_| RegisterError::TokenError)?;

            Ok(RegisterResponse {
                status: "success".to_string(),
                user_id,
                token,
            })
        }
        Err(e) => {
            println!("Registration error: {}", e);
            if e.to_string().contains("duplicate key") && e.to_string().contains("email") {
                Err(RegisterError::DuplicateEmail)
            } else {
                Err(RegisterError::OtherError)
            }
        }
    }
}

// Delete user by ID extracted from token
pub async fn unregister_user(auth_header: &str) -> Result<(), UnregisterError> {
    let token = auth_header
        .trim()
        .strip_prefix("Bearer ")
        .unwrap_or(auth_header);

    let user_id = verify_token(token).map_err(|_| UnregisterError::InvalidToken)?;

    let client = get_db_client();
    let affected = client
        .execute("DELETE FROM users WHERE id = $1", &[&user_id])
        .await
        .map_err(UnregisterError::DbError)?;

    if affected == 0 {
        return Err(UnregisterError::UserNotFound);
    }

    Ok(())
}
