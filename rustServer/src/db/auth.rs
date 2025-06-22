use super::connection::get_db_client;
use super::models::{UserAuth, LoginRequest, LoginResponse};
use crate::auth::{password, token};
use crate::app_errors::auth::AuthError;

// Handle user login process
pub async fn login_user(login_data: LoginRequest) -> Result<LoginResponse, AuthError> {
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
    ).map_err(|_| AuthError::InvalidCredentials)? {
        return Err(AuthError::InvalidCredentials);
    }

    // Check if account is reviewed
    if !user_auth.reviewed && user_auth.role == "user" {
        return Err(AuthError::NotReviewed);
    }

    // Generate JWT token
    let token = token::create_token(user_auth.id, &user_auth.role)
        .map_err(|_| AuthError::TokenError)?;

    // Return successful login response
    Ok(LoginResponse {
        user_id: user_auth.id,
        token,
        role: user_auth.role,
        theme: user_auth.theme,
    })
}