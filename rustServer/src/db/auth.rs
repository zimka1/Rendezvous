use super::connection::get_db_client;
use super::models::{UserAuth, LoginRequest, LoginResponse, RegisterRequest, RegisterResponse};
use crate::auth::token::create_token;
use crate::auth::{password, token};
use crate::app_errors::auth::{LoginError, RegisterError};

// Handle user login process
pub async fn login_user(login_data: LoginRequest) -> Result<LoginResponse, LoginError> {
    // Fetch user auth data from database
    let user = get_db_client()
        .query_one(
            "SELECT id, password_salt, password_hash, role, reviewed, theme 
             FROM users WHERE email = $1",
            &[&login_data.email]
        )
        .await?;

    // Map database row to UserAuth struct
    let user_auth = UserAuth {
        id: user.get(0),
        password_salt: user.get(1),
        password_hash: user.get(2),
        role: user.get(3),
        reviewed: user.get(4),
        theme: user.get(5),
    };

    // Verify password
    if !password::verify_password(
        &login_data.password,
        &user_auth.password_salt,
        &user_auth.password_hash
    ).map_err(|_| LoginError::InvalidCredentials)? {
        return Err(LoginError::InvalidCredentials);
    }

    // Check if account is reviewed
    if !user_auth.reviewed && user_auth.role == "user" {
        return Err(LoginError::NotReviewed);
    }

    // Generate JWT token
    let token = token::create_token(user_auth.id, &user_auth.role)
        .map_err(|_| LoginError::TokenError)?;

    // Return successful login response
    Ok(LoginResponse {
        user_id: user_auth.id,
        token,
        role: user_auth.role,
        theme: user_auth.theme,
    })
}


pub async fn register_user(register_data: RegisterRequest) -> Result<RegisterResponse, RegisterError> {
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

    let (password_salt, password_hash) = password::hash_password(&register_data.password)
        .map_err(|_| RegisterError::OtherError)?;

    let client = get_db_client();
    let result = client.query_one(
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
    ).await;

    match result {
        Ok(row) => {
            let user_id: i32 = row.get(0);
            let token = token::create_token(user_id, role)
                .map_err(|_| RegisterError::TokenError)?;
            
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