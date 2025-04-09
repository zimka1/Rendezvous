#include "../include/passwordHash.h"


// Converts a binary string to a hexadecimal string
string toHex(const string& input) {
    std::stringstream ss;
    for (unsigned char c : input) {
        ss << std::hex << std::setw(2) << std::setfill('0') << (int)c;
    }
    return ss.str();
}

// Converts a hexadecimal string back to a binary string
string fromHex(const string& hex) {
    string result;
    for (size_t i = 0; i < hex.length(); i += 2) {
        string byteString = hex.substr(i, 2);
        char byte = (char) strtol(byteString.c_str(), nullptr, 16);
        result.push_back(byte);
    }
    return result;
}

// Generates a PBKDF2-HMAC-SHA256 hash of a password using the given salt
string pbkdf2_hash(const string& password, const string& salt) {
    const int iterations = 100000;   // Number of iterations (higher = stronger)
    const int key_len = 64;          // Length of derived key (in bytes)

    vector<unsigned char> hash(key_len);

    PKCS5_PBKDF2_HMAC(password.c_str(), password.length(),
                      (const unsigned char*)salt.data(), salt.size(),
                      iterations, EVP_sha256(),
                      key_len, hash.data());

    // Return binary string of hash
    return string((char*)hash.data(), key_len);
}

// Hashes a password and returns a pair of hex-encoded (salt, hash)
std::pair<string, string> hash_password(const string& password) {
    unsigned char salt_bytes[16];
    RAND_bytes(salt_bytes, sizeof(salt_bytes)); // Generate 16 random bytes for salt

    string salt(reinterpret_cast<char*>(salt_bytes), sizeof(salt_bytes));
    string hash = pbkdf2_hash(password, salt);

    return {toHex(salt), toHex(hash)}; // Return both as hex strings
}

// Verifies if the password matches the stored hash using the stored salt
bool verify_password(const string& password, const string& salt_hex, const string& hash_hex) {
    string salt = fromHex(salt_hex);
    string expected_hash = fromHex(hash_hex);

    string actual_hash = pbkdf2_hash(password, salt);
    return actual_hash == expected_hash;
}