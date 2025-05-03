#include "../include/globals.h"
#include "../include/user.h"
#include "../include/websocket.h"
#include "../include/messagedb.h"
#include "../include/http_utils.h"
#include "../include/passwordHash.h"
#include <nlohmann/json.hpp>
#include <cppcodec/base64_rfc4648.hpp>
#include <fstream>
#include <cstdlib>
#include <jwt-cpp/jwt.h>


using json = nlohmann::json;
using std::string;
using std::cout;
using std::endl;
using std::vector;
using std::unordered_map;
using std::getenv;
using std::cerr;



struct MultipartFile {
    std::string content;
    std::string filename;
    std::string content_type;
};

std::map<std::string, MultipartFile> parse_multipart(
    const std::string& body,
    const std::string& boundary
) {
    std::map<std::string, MultipartFile> result;
    const std::string delimiter = "--" + boundary;
    size_t pos = 0;

    while ((pos = body.find(delimiter, pos)) != std::string::npos) {
        pos += delimiter.length();
        if (body.substr(pos, 2) == "--") break; 

        size_t headers_end = body.find("\r\n\r\n", pos);
        if (headers_end == std::string::npos) break;

        std::string headers = body.substr(pos, headers_end - pos);
        size_t name_pos = headers.find("name=\"");
        if (name_pos == std::string::npos) continue;

        size_t name_start = name_pos + 6;
        size_t name_end = headers.find("\"", name_start);
        std::string name = headers.substr(name_start, name_end - name_start);


        size_t file_pos = headers.find("filename=\"");
        std::string filename;
        if (file_pos != std::string::npos) {
            size_t file_start = file_pos + 10;
            size_t file_end = headers.find("\"", file_start);
            filename = headers.substr(file_start, file_end - file_start);
        }

     
        size_t data_start = headers_end + 4;
        size_t data_end = body.find("\r\n" + delimiter, data_start);
        std::string content = body.substr(data_start, data_end - data_start);


        result[name] = MultipartFile{content, filename, ""};
        pos = data_end;
    }

    return result;
}


/* Command map for web socket */
const unordered_map<string, int> COMMAND_MAP = {
        {"private_msg", 1},       // Command for sending a private message
        {"login", 2},             // Command for user login
        {"logout", 3},            // Command for user logout
        {"user_list_db", 4},      // Command for fetching the list of users from the database
        {"get_messages", 5},      // Command for retrieving messages between users
        {"get_last_message", 6},  // Command for fetching the last message between users
        {"save_read_private_msg", 7}, // Command for saving a private message and marking it as read
        {"get_unread_messages_count", 8}, // Command for getting the count of unread messages
        {"get_pending_users", 9},
        {"verify_user", 10},
        {"reject_user", 11},
        {"match", 12}

};


void verify_token(const string& token) {
    if (load_env()) {return;};

    const char* jwt_secret = std::getenv("JWT_SECRET");
    if (!jwt_secret) {
        cerr << "JWT_SECRET not set in environment!" << std::endl;
        return;
    }
    auto decoded = jwt::decode(token);
    auto verifier = jwt::verify()
            .allow_algorithm(jwt::algorithm::hs256{jwt_secret})
            .with_issuer("rendezvous-server");

    verifier.verify(decoded);
    string user_id = decoded.get_payload_claim("user_id").as_string();

}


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
                string name, email, password, nickname, sex, birthday, gender, preference, bio;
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
                    bio        = parsed["bio"];
                } 
                catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, string(e.what()));
                    }
                    return;
                }

                auto [salt, hash] = hash_password(password);
                string dbError;
                std::optional<int> user_id = register_user(name, email, nickname, sex, birthday, salt, hash, gender, preference, bio, dbError);

                if (!user_id.has_value()) {
                    respond_db_error(res, dbError);
                    return;
                }


                if (load_env()) { return; }
                const char* jwt_secret = std::getenv("JWT_SECRET");
                if (!jwt_secret) {
                    std::cerr << "JWT_SECRET not set in environment!" << std::endl;
                    return;
                }

                std::string token = jwt::create()
                        .set_issuer("rendezvous-server")
                        .set_type("JWS")
                        .set_payload_claim("user_id", jwt::claim(std::to_string(user_id.value())))
                        .set_expires_at(std::chrono::system_clock::now() + std::chrono::hours(24))
                        .sign(jwt::algorithm::hs256{jwt_secret});

                json response = {
                        {"user_id", user_id.value()},
                        {"token", token}
                };

                respond_ok(res, "text/plain", response.dump());
            });

            res->onAborted([]() {
                cout << "Register aborted by client" << endl;
            });
        })


        .del("/unregister", [conn](auto* res, auto* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, conn, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    json parsed = json::parse(*body);
                    int user_id = parsed["id"];

                    std::string authHeader = *authHeader_ptr;
                    if (authHeader.rfind("Bearer ", 0) != 0) {
                        respond_json_error(res, "Invalid or missing Authorization header");
                        return;
                    }

                    std::string token = authHeader.substr(7);
                    try {
                        verify_token(token);
                    } catch (const std::exception& e) {
                        respond_json_error(res, std::string("Invalid token: ") + e.what());
                        return;
                    }

                    std::optional<std::string> dbErr = delete_user_by_id(user_id);
                    if (dbErr.has_value()) {
                        respond_db_error(res, dbErr.value());
                        return;
                    }

                    respond_ok(res, "text/plain", "User deleted");

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, std::string(e.what()));
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Unregister aborted by client" << std::endl;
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
                    int user_id;
                    string role;
                    string theme;

                    std::optional<string> dbError = login(email, password, user_id, role, theme);

                    if (dbError.has_value()) {
                        respond_db_error(res, dbError.value());
                        return;
                    }

                    if (load_env()) { return; }
                    const char* jwt_secret = std::getenv("JWT_SECRET");
                    if (!jwt_secret) {
                        std::cerr << "JWT_SECRET not set in environment!" << std::endl;
                        return;
                    }

                    std::string token = jwt::create()
                            .set_issuer("rendezvous-server")
                            .set_type("JWS")
                            .set_payload_claim("user_id", jwt::claim(std::to_string(user_id)))
                            .set_expires_at(std::chrono::system_clock::now() + std::chrono::hours(24))
                            .sign(jwt::algorithm::hs256{jwt_secret});

                    json response = {
                            {"user_id", user_id},
                            {"token", token},
                            {"role", role},
                            {"theme", theme}
                    };

                    respond_ok(res, "text/plain", response.dump());

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, string(e.what()));
                    }
                }
            });

            res->onAborted([]() {
                cout << "Login aborted by client" << endl;
            });
        })

        .get("/get_settings", [conn](auto* res, auto* req) {
            try {
                std::string_view idParam = req->getQuery("id");
                if (idParam.empty()) {
                    respond_json_error(res, "Missing user ID in query");
                    return;
                }

                int user_id = std::stoi(std::string(idParam));
                std::string token = std::string(req->getHeader("authorization"));
                if (token.rfind("Bearer ", 0) != 0) {
                    respond_json_error(res, "Invalid or missing Authorization header");
                    return;
                }

                verify_token(token.substr(7));

                std::optional<json> settings = get_user_settings(user_id);
                if (!settings.has_value()) {
                    respond_row_not_found(res, "User not found");
                    return;
                }

                respond_ok(res, "application/json", settings->dump());

            } catch (const std::exception& e) {
                respond_json_error(res, std::string("Exception: ") + e.what());
            }
        })

        .put("/update_settings", [conn](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, conn, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    std::string token = *authHeader_ptr;
                    if (token.rfind("Bearer ", 0) != 0) {
                        respond_json_error(res, "Invalid or missing Authorization header");
                        return;
                    }

                    verify_token(token.substr(7));
                    json parsed = json::parse(*body);
                    
                    int id = parsed["id"];
                    bool show_age = parsed["show_age"];
                    bool show_table_num = parsed["show_table_num"];
                    bool show_only_after_match = parsed["show_only_after_match"];
                    int min_age = parsed["min_age"];
                    int max_age = parsed["max_age"];
                    string theme = parsed["theme"];

                    std::optional<std::string> dbErr = update_user_settings(
                            id, show_age, show_table_num, show_only_after_match, min_age, max_age, theme);

                    if (dbErr.has_value()) {
                        respond_db_error(res, dbErr.value());
                        return;
                    }

                    respond_ok(res, "text/plain", "Settings updated");

                } catch (const std::exception& e) {
                    respond_json_error(res, std::string("Exception: ") + e.what());
                }
            });

            res->onAborted([]() {
                std::cout << "Settings update aborted by client" << std::endl;
            });
        })


        .get("/get_user", [conn](auto* res, auto* req) {
            try {
                std::string_view idParam = req->getQuery("id");

                if (idParam.empty()) {
                    respond_json_error(res, "Missing user ID in query");
                    return;
                }

                int user_id = std::stoi(std::string(idParam));

                std::string authHeader = std::string(req->getHeader("authorization"));
                if (authHeader.rfind("Bearer ", 0) != 0) {
                    respond_json_error(res, "Invalid or missing Authorization header");
                    return;
                }

                std::string token = authHeader.substr(7);

                try {
                    verify_token(token);
                } catch (const std::exception& e) {
                    respond_json_error(res, string("Invalid token: ") + e.what());
                    return;
                }
                
                std::optional<json> userData = get_user_by_id(user_id);

                if (!userData.has_value()) {
                    respond_row_not_found(res, "User not found");
                    return;
                }

                respond_ok(res, "text/plain", userData->dump());

            } catch (const std::exception& e) {
                respond_json_error(res, std::string("Exception: ") + e.what());
            }
        })

        .get("/get_unmatched_user_photo", [conn](auto* res, auto* req) {
            auto body = std::make_shared<std::string>();
            res->onData([res, conn, body](std::string_view chunk, bool last) mutable {
                body->append(chunk.data(), chunk.size());
                if (!last) return;
        
                try {
                    // 1) Parse incoming JSON
                    json parsed = json::parse(*body);
                    if (!parsed.contains("uid") || !parsed["uid"].is_number_integer() ||
                        !parsed.contains("uids_seen") || !parsed["uids_seen"].is_array()) {
                        respond_json_error(res, "Expected integer 'uid' and array 'uids_seen'");
                        return;
                    }
                    int uid = parsed["uid"].get<int>();
                    std::vector<int> uids_seen = parsed["uids_seen"].get<std::vector<int>>();
        
                    auto result = get_photo_of_unmatched_users(uid, uids_seen);
                    if (!result.has_value()) {
                        respond_db_error(res, "Internal server error");
                        return;
                    }
                    auto& photo = result.value();
                    respond_ok(res, "image/jpeg", std::string(reinterpret_cast<const char*>(photo.data()), photo.size()));
                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, std::string("Error: ") + e.what());
                    }
                }
            });
        
            res->onAborted([]() {
                std::cout << "get_unmatched_user_info aborted by client\n";
            });
        })

        .post("/get_unmatched_user_info", [conn](auto* res, auto* req) {
            // Accumulate body
            auto body = std::make_shared<std::string>();
            res->onData([res, conn, body](std::string_view chunk, bool last) mutable {
                body->append(chunk.data(), chunk.size());
                if (!last) return;
        
                try {
                    cout << "ENDPOINT WORKS" << endl;
                    // 1) Parse incoming JSON
                    json parsed = json::parse(*body);
                    if (!parsed.contains("uid") || !parsed["uid"].is_number_integer() ||
                        !parsed.contains("uids_seen") || !parsed["uids_seen"].is_array()) {
                        respond_json_error(res, "Expected integer 'uid' and array 'uids_seen'");
                        return;
                    }
                    int uid = parsed["uid"].get<int>();
                    std::vector<int> uids_seen = parsed["uids_seen"].get<std::vector<int>>();
        
                    auto result = get_info_of_unmatched_users(uid, uids_seen);
                    cout << "DB WORKS" << endl;
                    if (!result.has_value()) {
                        respond_row_not_found(res, "Internal server error");
                        return;
                    }
                    cout << "DB returned: \n" << result->dump(2) << endl;
                    respond_ok(res, "application/json", result->dump());
                    
                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, std::string("Error: ") + e.what());
                    }
                }
            });
        
            res->onAborted([]() {
                std::cout << "get_unmatched_user_info aborted by client\n";
            });
        })
        


        .post("/add_user_to_bar", [conn](uWS::HttpResponse<false>* res, uWS::HttpRequest* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            res->onData([res, req, body, conn, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    string authHeader = *authHeader_ptr;
                    if (authHeader.rfind("Bearer ", 0) != 0) {
                        respond_json_error(res, "Invalid or missing Authorization header");
                        return;
                    }

                    std::string token = authHeader.substr(7);
                    try {
                        verify_token(token);
                    } catch (const std::exception& e) {
                        respond_json_error(res, std::string("Invalid token: ") + e.what());
                        return;
                    }

                    json parsed = json::parse(*body);

                    int user_id = parsed["uid"];
                    int bar_id = parsed["bar_id"];
                    int table_num = parsed["table_num"];
                    cout << "USER ID: " << user_id << " BAR ID: " << bar_id << " Table NUM: " << table_num << endl;
                    std::string error_message;
                    auto err = add_user_to_bar(user_id, bar_id, table_num);
                    if (err.has_value()) {
                        cout << "Something here" << endl;
                        respond_db_error(res, error_message);
                        return;
                    }

                    respond_ok(res, "application/json", "{\"status\":\"success\",\"bar_id\":" + std::to_string(bar_id) + "}");
                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, std::string("Exception: ") + e.what());
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Update aborted by client" << std::endl;
            });
        })

        .post("/check_user_bars", [conn](uWS::HttpResponse<false>* res, uWS::HttpRequest* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            res->onData([res, req, body, conn, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    string authHeader = *authHeader_ptr;
                    if (authHeader.rfind("Bearer ", 0) != 0) {
                        respond_json_error(res, "Invalid or missing Authorization header");
                        return;
                    }

                    std::string token = authHeader.substr(7);
                    try {
                        verify_token(token);
                    } catch (const std::exception& e) {
                        respond_json_error(res, std::string("Invalid token: ") + e.what());
                        return;
                    }

                    json parsed = json::parse(*body);

                    int user_id = parsed["uid"];
                    
                    std::string error_message;
                    auto bar_id = check_user_bar(user_id);
                    if (!bar_id.has_value()) {
                        cout << "User is not in any bar" << endl;
                        respond_row_not_found(res, error_message);
                        return;
                    }
                    auto location = get_bar_location(*bar_id);
                    if (!location.has_value()) {
                        cout << "Bar location was unavailable" << endl;
                        respond_db_error(res, error_message);
                        return;
                    }
                    auto [lat, lon] = *location;
                    std::string json = 
                        "{"
                        "\"status\":\"success\","
                        "\"bar_id\":" + std::to_string(*bar_id) + "," +
                        "\"latitude\":" + std::to_string(lat) + "," +
                        "\"longitude\":" + std::to_string(lon) +
                        "}";
                    respond_ok(res, "application/json", json);
                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, std::string("Exception: ") + e.what());
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Update aborted by client" << std::endl;
            });
        })

        .put("/update_user", [conn](uWS::HttpResponse<false>* res, uWS::HttpRequest* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            res->onData([res, req, body, conn, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    string authHeader = *authHeader_ptr;
                    if (authHeader.rfind("Bearer ", 0) != 0) {
                        respond_json_error(res, "Invalid or missing Authorization header");
                        return;
                    }

                    std::string token = authHeader.substr(7);
                    try {
                        verify_token(token);
                    } catch (const std::exception& e) {
                        respond_json_error(res, std::string("Invalid token: ") + e.what());
                        return;
                    }

                    json parsed = json::parse(*body);

                    int id = parsed["id"];
                    string name;
                    string nickname;
                    string birthday;
                    string bio;

                    if (parsed.contains("name") && !parsed["name"].is_null()) name = parsed["name"];
                    if (parsed.contains("nickname") && !parsed["nickname"].is_null()) nickname = parsed["nickname"];
                    if (parsed.contains("birthday") && !parsed["birthday"].is_null()) birthday = parsed["birthday"];
                    if (parsed.contains("bio") && !parsed["bio"].is_null()) bio = parsed["bio"];

                    std::string error_message;

                    if (name.empty() && nickname.empty() && birthday.empty()) {
                        if (!update_user_bio_in_db(id, bio, error_message)) {
                            respond_db_error(res, error_message);
                            return;
                        }
                    } else {
                        if (!update_user_in_db(id, name, nickname, birthday, bio, error_message)) {
                            respond_db_error(res, error_message);
                            return;
                        }
                    }

                    respond_ok(res, "text/plain", "User updated");

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, std::string("Exception: ") + e.what());
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Update aborted by client" << std::endl;
            });
        })



        .post("/post_photo", [conn](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            std::string content_type(req->getHeader("content-type"));
        
            size_t boundary_pos = content_type.find("boundary=");
            if (boundary_pos == std::string::npos) {
                respond_parse_error(res, "Missing boundary in Content-Type");
                return;
            }
            std::string boundary = content_type.substr(boundary_pos + 9);
        
            res->onData([res, req, body, boundary, conn, authHeader_ptr](std::string_view data, bool last) {
                body->append(data);
                if (!last) return;
        
                try {
                    std::cout << "=== Raw Multipart Data ===" << std::endl;
                    std::cout << "Size: " << body->size() << " bytes" << std::endl;
                    std::cout << "Boundary: " << boundary << std::endl;
        
                    auto parts = parse_multipart(*body, boundary);
        
                    if (parts.count("uid") == 0 || parts.count("photo") == 0) {
                        throw std::runtime_error("Missing required fields (uid or photo)");
                    }
        
                    std::string uid_str = parts["uid"].content;
                    int user_id = std::stoi(uid_str);
                    const auto& photo_data = parts["photo"].content;
        
                    std::string authHeader = *authHeader_ptr;
                    if (authHeader.rfind("Bearer ", 0) != 0) {
                        respond_parse_error(res, "Invalid or missing Authorization header");
                        return;
                    }
        
                    std::string token = authHeader.substr(7);
                    verify_token(token);
        
                    if (photo_data.empty()) {
                        throw std::runtime_error("Photo data is empty");
                    }
        
                    std::optional<string> dbError = update_photo(user_id,
                        std::vector<uint8_t>(photo_data.begin(), photo_data.end()));
                    if (dbError.has_value()) {
                        respond_db_error(res, dbError.value());
                        return;
                    }
        
                    respond_ok(res, "text/plain", "Photo updated");
        
                } catch (const std::exception& e) {
                    std::cerr << "Error processing photo upload: " << e.what() << std::endl;
                    respond_parse_error(res, std::string(e.what()));
                }
            });
        
            res->onAborted([]() {
                std::cout << "Photo upload aborted by client" << std::endl;
            });
        })

        .post("/save_push_token", [](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    std::string token = *authHeader_ptr;
                    if (token.rfind("Bearer ", 0) != 0) {
                        respond_json_error(res, "Invalid or missing Authorization header");
                        return;
                    }

                    verify_token(token.substr(7)); // throws on error

                    json parsed = json::parse(*body);
                    int user_id = parsed["user_id"];
                    std::string push_token = parsed["push_token"];

                    if (push_token.find("ExponentPushToken") == std::string::npos) {
                        respond_json_error(res, "Invalid Expo push token format");
                        return;
                    }

                    std::optional<std::string> err = save_push_token(user_id, push_token);
                    if (err.has_value()) {
                        respond_db_error(res, err.value());
                        return;
                    }

                    if (load_env()) {
                        respond_json_error(res, "Failed to load environment variables");
                        return;
                    }

                    const char* expo_project_id = "5aba8bc5-63ce-4f1c-930d-47e73f9bf21e";
                    if (!expo_project_id) {
                        respond_json_error(res, "EXPO_PROJECT_ID not set in environment");
                        return;
                    }

                    respond_ok(res, "text/plain", "Push token saved successfully");
                } catch (const std::exception& e) {
                    respond_json_error(res, std::string("Exception: ") + e.what());
                }
            });

            res->onAborted([]() {
                std::cout << "Push token save aborted by client\n";
            });
        })



        .get("/get_photo", [conn](auto* res, auto* req) {
            try {
                std::string_view idParam = req->getQuery("id");
                if (idParam.empty()) {
                    respond_json_error(res, "Missing user ID in query");
                    return;
                }

                int user_id = std::stoi(std::string(idParam));

                std::string authHeader = std::string(req->getHeader("authorization"));

                if (authHeader.rfind("Bearer ", 0) != 0) {
                    if (!res->hasResponded())
                        respond_json_error(res, "Invalid or missing Authorization header");
                    return;
                }

                std::string token = authHeader.substr(7);

                try {
                    verify_token(token);
                } catch (const std::exception& e) {
                    respond_json_error(res, string("Invalid token: ") + e.what());
                    return;
                }

                auto photoOpt = get_photo_by_id(user_id);
                if (!photoOpt.has_value()) {
                    respond_row_not_found(res, "User not found or no photo");
                    return;
                }
                auto& photo = photoOpt.value();
                respond_ok(res, "image/jpeg", std::string(reinterpret_cast<const char*>(photo.data()), photo.size()));

            } catch (const std::exception& e) {
                if (!res->hasResponded()) {
                    respond_json_error(res, string(e.what()));
                }
            }

            res->onAborted([]() {
                cout << "Get photo aborted by client" << endl;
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

//                        if (!parsed.contains("token")) {
//                            ws->send("Missing token", uWS::OpCode::TEXT);
//                            ws->close();
//                            return;
//                        }
//                        string token = parsed["token"];
//                        verify_token(token);

                        cout << command << endl;
                        auto it = COMMAND_MAP.find(command);
                        if (it == COMMAND_MAP.end()) return;

                        switch (it->second) {
                            case 1: process_private_msg(parsed, ws); break;
                            case 2: process_login(parsed, ws); break;
                            case 3: process_logout(ws); break;
                            case 4: process_user_list_from_db(ws); break;
                            case 5: process_get_messages(parsed, ws); break;
                            case 6: process_get_last_message(parsed, ws); break;
                            case 7: saveMessage(parsed, ws); break;
                            case 8: process_get_unreadMessagesCount(parsed, ws); break;
                            case 9: process_get_pending_users(ws); break;
                            case 10: process_verify_user(parsed, ws); break;
                            case 11: process_reject_user(parsed, ws); break;
                            case 12: process_match_two_users(parsed, ws); break;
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

        .listen("0.0.0.0", 8080, [](auto* token) {
            if (token) cout << "Unified server on http://localhost:8080\n";
        })

        .run();
        
    PQfinish(conn);
    return 0;
}
