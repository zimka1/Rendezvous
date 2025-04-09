#include "../include/database.h"
#include "../include/globals.h"
#include "../include/user.h"
#include "../include/websocket.h"
#include "../include/message.h"
#include "../include/http_utils.h"
#include <nlohmann/json.hpp>
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <cppcodec/base64_rfc4648.hpp>
#include <fstream>
#include <cstdlib>

using base64 = cppcodec::base64_rfc4648;
using json = nlohmann::json;
using std::string;
using std::cout;
using std::endl;
using std::vector;
using std::unordered_map;
using std::getenv;
using std::cerr;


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


/* Command map for web socket */
const unordered_map<string, int> COMMAND_MAP = {
        {"private_msg", 1},       // Command for sending a private message
        {"register", 2},          // Command for user registration
        {"login", 3},             // Command for user login
        {"logout", 4},            // Command for user logout
        {"user_list_db", 5},      // Command for fetching the list of users from the database
        {"get_messages", 6},      // Command for retrieving messages between users
        {"get_last_message", 7},  // Command for fetching the last message between users
        {"save_read_private_msg", 8}, // Command for saving a private message and marking it as read
        {"get_unread_messages_count", 9} // Command for getting the count of unread messages
};

// === Main ===
int main() {
    // Initialize the database (create tables if they don't exist and establish a connection)
    if(initDatabase()){
        cerr << "Failed to initialize database, shutting down..." << endl;
        exit(1);
    };

    // Get the latest user ID from the database and increment it by 1 for the next user
    latest_user_id = getLastUserId(db) + 1;
    PGconn* conn = db;
    uWS::App()
        /******************* REST API part *******************/
        /* Endpoint for user registration */
        .post("/register", [](auto* res, auto* /*req*/) {
            std::shared_ptr<string> body = std::make_shared<string>();

            res->onData([res, body](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;
                string name, email, password, nickname, sex, birthday, gender, preference;
                try {
                    json parsed = json::parse(*body);
                    name       = parsed["name"];
                    email      = parsed["email"];
                    password   = parsed["password"];
                    nickname   = parsed["nickname"];
                    sex        = parsed["sex"];
                    birthday   = parsed["birthday"];
                    gender     = parsed.value("gender", "");
                    preference = parsed["preference"];
                } 
                catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, string(e.what()));
                    }
                    return;
                }

                const char* genderParam = gender.empty() ? nullptr : gender.c_str();

                auto [salt, hash] = hash_password(password);
                std::optional<string> dbError = register_user(name, email, nickname, sex, birthday, salt, hash, gender, preference);
                
                if (dbError.has_value()) {
                    respond_db_error(res, dbError.value());
                    return;
                }
                respond_ok(res, "Registered");
            });

            res->onAborted([]() {
                cout << "Register aborted by client" << endl;
            });
        })


        // === HTTP /unregister ===
        .del("/unregister", [conn](auto* res, auto* /*req*/) {
            std::shared_ptr<string> body = std::make_shared<string>();

            res->onData([res, conn, body](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    json parsed = json::parse(*body);

                    string name       = parsed["name"];
                    string email      = parsed["email"];
                    string nickname   = parsed["nickname"];

        

                    const char* deleteSQL = R"(
            DELETE FROM users WHERE name = $1 AND email = $2 AND nickname = $3
        )";

                    const char* params[3] = {
                            name.c_str(), email.c_str(), nickname.c_str()
                    };

                    PGresult* result = PQexecParams(conn, deleteSQL, 3, nullptr, params, nullptr, nullptr, 0);

                    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
                        string err = PQerrorMessage(conn);
                        PQclear(result);
                        res->writeStatus("500 Internal Server Error")
                                ->writeHeader("Content-Type", "text/plain")
                                ->end("DB Error: " + err);
                        return;
                    }

                    PQclear(result);
                    res->writeStatus("200 OK")
                            ->writeHeader("Content-Type", "text/plain")
                            ->end("User deleted");

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        res->writeStatus("400 Bad Request")
                                ->writeHeader("Content-Type", "text/plain")
                                ->end("JSON Error: " + string(e.what()));
                    }
                }
            });

            res->onAborted([]() {
                cout << "Removing aborted by client" << endl;
            });
        })


                // === HTTP /login ===
        .post("/login", [conn](auto* res, auto* /*req*/) {
            std::shared_ptr<string> body = std::make_shared<string>();

            res->onData([res, conn, body](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    json parsed = json::parse(*body);
                    string email = parsed["email"];
                    string password = parsed["password"];

                    const char* query = "SELECT id, password_salt, password_hash FROM users WHERE email = $1";
                    const char* params[1] = { email.c_str() };

                    PGresult* result = PQexecParams(conn, query, 1, nullptr, params, nullptr, nullptr, 0);

                    if (PQresultStatus(result) != PGRES_TUPLES_OK || PQntuples(result) == 0) {
                        PQclear(result);
                        res->writeStatus("401 Unauthorized")
                                ->writeHeader("Content-Type", "text/plain")
                                ->end("Invalid email or password");
                        return;
                    }

                    int user_id = std::stoi(PQgetvalue(result, 0, 0));
                    string salt_hex = PQgetvalue(result, 0, 1);
                    string hash_hex = PQgetvalue(result, 0, 2);
                    PQclear(result);

                    if (!verify_password(password, salt_hex, hash_hex)) {
                        res->writeStatus("401 Unauthorized")
                                ->writeHeader("Content-Type", "text/plain")
                                ->end("Invalid email or password");
                        return;
                    }

                    json response = {
                            {"user_id", user_id}
                    };
                    res->writeStatus("200 OK")
                            ->writeHeader("Content-Type", "application/json")
                            ->end(response.dump());



                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        res->writeStatus("400 Bad Request")
                                ->writeHeader("Content-Type", "text/plain")
                                ->end("JSON Error: " + string(e.what()));
                    }
                }
            });

            res->onAborted([]() {
                cout << "Login aborted by client" << endl;
            });
        })


                // === HTTP /login ===
        .put("/post_photo", [conn](auto* res, auto* /*req*/) {
            std::shared_ptr<string> body = std::make_shared<string>();

            res->onData([res, conn, body](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    json parsed = json::parse(*body);
                    string email = parsed["email"];
                    string base64_data = parsed["photo_base64"];

                    auto comma_pos = base64_data.find(',');
                    if (comma_pos != string::npos) {
                        base64_data = base64_data.substr(comma_pos + 1);
                    }

                    vector<uint8_t> binary = base64::decode(base64_data); 

                
                    const char* updateSQL = R"(
                        UPDATE users SET photo = $1 WHERE email = $2
                    )";
                    const char* paramValues[2] = {
                        reinterpret_cast<const char*>(binary.data()),
                        email.c_str()
                    };
                    int paramLengths[2] = {
                        static_cast<int>(binary.size()),
                        static_cast<int>(email.length())
                    };
                    const char* params[1] = { email.c_str() };
                    int paramFormats[2] = {1, 0};


                    PGresult* result = PQexecParams(
                        conn,
                        updateSQL,
                        2,
                        nullptr,
                        paramValues,
                        paramLengths,
                        paramFormats,
                        0
                    );

                    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
                        string err = PQerrorMessage(conn);
                        PQclear(result);
                        res->writeStatus("500 Internal Server Error")
                            ->writeHeader("Content-Type", "text/plain")
                            ->end("DB Error: " + err);
                        return;
                    }
                    int rowsAffected = std::stoi(PQcmdTuples(result));
                    PQclear(result);

                    if (rowsAffected == 0) {
                        res->writeStatus("404 Not Found")
                            ->writeHeader("Content-Type", "text/plain")
                            ->end("User not found");
                        return;
                    }

                    
                    res->writeStatus("200 OK")
                            ->writeHeader("Content-Type", "application/json")
                            ->end(R"({"status":"success","message":"Photo uploaded into database"})");



                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        res->writeStatus("400 Bad Request")
                                ->writeHeader("Content-Type", "text/plain")
                                ->end("JSON Error: " + string(e.what()));
                    }
                }
            });

            res->onAborted([]() {
                cout << "Login aborted by client" << endl;
            });
        })


        // === HTTP /login ===
        .get("/get_photo", [conn](auto* res, auto* /*req*/) {
        std::shared_ptr<string> body = std::make_shared<string>();

        res->onData([res, conn, body](std::string_view data, bool last) mutable {
            body->append(data);
            if (!last) return;

            try {
                json parsed = json::parse(*body);
                string email = parsed["email"];
            
                const char* selectSQL = R"(
                    SELECT photo FROM users WHERE email = $1
                )";
                const char* params[1] = { email.c_str() };
                int paramLengths[1] = { static_cast<int>(email.length()) };
                int paramFormats[1] = { 0 }; // 0 = text, 1 = binary

                PGresult* result = PQexecParams(
                    conn,
                    selectSQL,
                    1,
                    nullptr,
                    params,
                    paramLengths,
                    paramFormats,
                    1 // Expect binary result
                );

                if (PQresultStatus(result) != PGRES_TUPLES_OK) {
                    string err = PQerrorMessage(conn);
                    PQclear(result);
                    res->writeStatus("500 Internal Server Error")
                        ->writeHeader("Content-Type", "text/plain")
                        ->end("DB Error: " + err);
                    return;
                }
                int rows = PQntuples(result);

                if (rows == 0) {
                    res->writeStatus("404 Not Found")
                        ->writeHeader("Content-Type", "text/plain")
                        ->end("User not found");
                    return;
                }
                
                        // Extract binary photo data
                int length = PQgetlength(result, 0, 0);
                const unsigned char* binaryPhoto = reinterpret_cast<const unsigned char*>(PQgetvalue(result, 0, 0));
                vector<uint8_t> photoData(binaryPhoto, binaryPhoto + length);

                // Encode in Base64
                string base64Photo = base64::encode(photoData);

                PQclear(result);

                // Return base64 photo as JSON
                json responseJson = {
                    {"status", "success"},
                    {"photo_base64", base64Photo}
                };

                res->writeStatus("200 OK")
                    ->writeHeader("Content-Type", "application/json")
                    ->end(responseJson.dump());

            } catch (const std::exception& e) {
                if (!res->hasResponded()) {
                    res->writeStatus("400 Bad Request")
                        ->writeHeader("Content-Type", "text/plain")
                        ->end("JSON Error: " + string(e.what()));
                }
            }
                
        });

        res->onAborted([]() {
            cout << "Login aborted by client" << endl;
        });
    })



                // === WebSocket ===
        .ws<UserData>("/*", {
                .idleTimeout = 30,
                .open = [](auto* ws) {
                    ws->send("Welcome to Rendezvous");
                    cout << "Welcome to Rendezvous";
                },
                .message = [](auto* ws, std::string_view message, uWS::OpCode opCode) {
                    try {
                        json parsed = json::parse(message);
                        string command = parsed["command"];

                        auto it = COMMAND_MAP.find(command);
                        if (it == COMMAND_MAP.end()) return;

                        switch (it->second) {
                            case 1: process_private_msg(parsed, ws); break;
                            case 2: process_registration(parsed, ws); break;
                            case 3: process_login(parsed, ws); break;
                            case 4: process_logout(ws); break;
                            case 5: process_user_list_from_db(ws); break;
                            case 6: process_get_messages(parsed, ws); break;
                            case 7: process_get_last_message(parsed, ws); break;
                            case 8: saveMessage(parsed, ws); break;
                            case 9: process_get_unreadMessagesCount(parsed, ws); break;
                        }
                    } catch (...) {
                        ws->send("Invalid JSON", uWS::OpCode::TEXT);
                    }
                },
                .close = [](auto* ws, int, std::string_view) {
                    auto* data = ws->getUserData();
                    connectedUsers.erase(data->id);
                    cout << "Disconnected: " << data->id << endl;
                }
        })

        .listen(8080, [](auto* token) {
            if (token) cout << "Unified server on http://localhost:8080\n";
        })

        .run();
        
    PQfinish(conn);
    return 0;
}
