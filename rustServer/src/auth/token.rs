use jsonwebtoken::{encode, Header, EncodingKey, decode, DecodingKey, Validation, Algorithm};
use serde::{Serialize, Deserialize};
use chrono::{Utc, Duration};
use std::env;
use dotenvy::dotenv;

// JWT claims structure
#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: i32,    // Subject (user ID)
    pub exp: usize,  // Expiration timestamp
}

// Creates a JWT token for authenticated users
pub fn create_token(user_id: i32) -> Result<String, jsonwebtoken::errors::Error> {
    // Load environment variables
    dotenv().ok();
    
    // Get secret key from environment
    let secret = env::var("JWT_SECRET")
        .map_err(|_| jsonwebtoken::errors::Error::from(
            jsonwebtoken::errors::ErrorKind::InvalidKeyFormat
        ))?;
    
    // Set token expiration (24 hours from now)
    let expiration = Utc::now()
        .checked_add_signed(Duration::hours(24))
        .expect("Invalid timestamp")
        .timestamp() as usize;
    
    // Create token claims
    let claims = Claims {
        sub: user_id,
        exp: expiration,
    };
    
    // Generate and return JWT
    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(secret.as_ref()),
    )
}

/// Verifies a JWT token and returns the user ID and role if valid
pub fn verify_token(token: &str) -> Result<i32, jsonwebtoken::errors::Error> {
    // Load environment variables
    dotenv().ok();

    // Get secret key from environment
    let secret = env::var("JWT_SECRET")
        .map_err(|_| jsonwebtoken::errors::Error::from(
            jsonwebtoken::errors::ErrorKind::InvalidKeyFormat
        ))?;

    // Validate token
    let token_data = decode::<Claims>(
        token.trim().strip_prefix("Bearer ").unwrap_or(token),
        &DecodingKey::from_secret(secret.as_ref()),
        &Validation::new(Algorithm::HS256),
    )?;

    Ok(token_data.claims.sub)
}