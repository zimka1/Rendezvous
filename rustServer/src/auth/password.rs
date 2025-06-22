use openssl::{pkcs5, rand};
use openssl::hash::MessageDigest;
use std::error::Error;

// Security parameters
const PBKDF2_ITERATIONS: u32 = 100_000;  // Number of iterations for key derivation
const SALT_LENGTH: usize = 16;           // Salt size in bytes (128 bits)
const KEY_LENGTH: usize = 64;            // Derived key size in bytes (512 bits)

/// Hashes a password using PBKDF2-HMAC-SHA256
/// Returns (salt, hash) as hex strings
pub fn hash_password(password: &str) -> Result<(String, String), Box<dyn Error>> {
    // Generate random salt
    let mut salt = vec![0u8; SALT_LENGTH];
    rand::rand_bytes(&mut salt)?;
    
    // Derive key using PBKDF2
    let mut hash = vec![0u8; KEY_LENGTH];
    pkcs5::pbkdf2_hmac(
        password.as_bytes(),
        &salt,
        PBKDF2_ITERATIONS as usize,
        MessageDigest::sha256(),
        &mut hash,
    )?;
    
    // Convert binary data to hex strings
    Ok((hex::encode(&salt), hex::encode(&hash)))
}

/// Verifies password against stored salt/hash
pub fn verify_password(password: &str, salt_hex: &str, hash_hex: &str) -> Result<bool, Box<dyn Error>> {
    // Convert hex strings back to binary
    let salt = hex::decode(salt_hex)?;
    let expected_hash = hex::decode(hash_hex)?;
    
    // Recompute hash using provided password
    let mut actual_hash = vec![0u8; KEY_LENGTH];
    pkcs5::pbkdf2_hmac(
        password.as_bytes(),
        &salt,
        PBKDF2_ITERATIONS as usize,
        MessageDigest::sha256(),
        &mut actual_hash,
    )?;
    
    // Compare computed hash with stored hash
    Ok(actual_hash == expected_hash)
}