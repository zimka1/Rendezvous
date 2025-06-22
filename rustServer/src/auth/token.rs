use jsonwebtoken::{encode, Header, EncodingKey};
use serde::{Serialize, Deserialize};
use chrono::{Utc, Duration};
use std::env;
use dotenvy::dotenv;

// JWT claims structure
#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: i32,    // Subject (user ID)
    pub exp: usize,  // Expiration timestamp
    pub role: String, // User role
}

// Creates a JWT token for authenticated users
pub fn create_token(user_id: i32, role: &str) -> Result<String, jsonwebtoken::errors::Error> {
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
        role: role.to_string(),
    };
    
    // Generate and return JWT
    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(secret.as_ref()),
    )
}