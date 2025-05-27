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

/* Multipart parser was written by deepseek, this function is used 
 * to parse the packet with the photo in binary form. Since we used the uwebsockets as it is the fastest API 
 * possible on the C++ server it does not had its own parser for multipart data, so we had to create it from scratch */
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
        {"match", 12},
        {"check_verification", 13}
};

/* Function which verifies the token and returns user_id */
int verify_token(const string& authHeader) {
    if (authHeader.rfind("Bearer ", 0) != 0) {
        throw std::invalid_argument("Missing or malformed Authorization header");
    }
    string token = authHeader.substr(7);

    const char* jwt_secret = std::getenv("JWT_SECRET");
    if (!jwt_secret) {
        cerr << "JWT_SECRET not set in environment!" << std::endl;
        throw std::runtime_error("JWT_SECRET not set in environment!");
    }

    auto decoded = jwt::decode(token);
    auto verifier = jwt::verify()
            .allow_algorithm(jwt::algorithm::hs256{jwt_secret})
            .with_issuer("rendezvous-server");

    verifier.verify(decoded);
    string user_id_str = decoded.get_payload_claim("user_id").as_string();
    int user_id = -1;
    try{
        user_id = std::stoi(user_id_str);
    }
    catch(...){
        throw std::runtime_error("Error while converting uid");
        return -1;
    }
    return user_id;
}

/* Function that creates token for user */
string create_token(int user_id){
    const char* jwt_secret = std::getenv("JWT_SECRET");
    if (!jwt_secret) {
        std::cerr << "JWT_SECRET not set in environment!" << std::endl;
        throw std::runtime_error("JWT_SECRET not set in environment!");
    }

    std::string token = jwt::create()
            .set_issuer("rendezvous-server")
            .set_type("JWS")
            .set_payload_claim("user_id", jwt::claim(std::to_string(user_id)))
            .set_expires_at(std::chrono::system_clock::now() + std::chrono::hours(24))
            .sign(jwt::algorithm::hs256{jwt_secret});
    return token;
}


int main() {
    // Initialize the database (create tables if they don't exist and establish a connection)
    if(initDatabase()){
        cerr << "Failed to initialize database, shutting down..." << endl;
        exit(1);
    };
    /* Load .env file */
    if (load_env()) {
        cerr << "Failed to load .env, shutting down..." << endl;
        exit(1);
    };

    uWS::App()
        /*---------------------------------------- REST API part --------------------------------*/

        /* Endpoint for user registration */
        .post("/register", [](auto* res, auto* /*req*/) {
            std::shared_ptr<string> body = std::make_shared<string>();
            res->onData([res, body](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return; // Append data till last packet will arrive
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
                        respond_json_error(res, e.what());
                    }
                    return;
                }

                auto [salt, hash] = hash_password(password);
                std::optional<int> user_id;
                try{
                    user_id = register_user(name, email, nickname, sex, birthday, salt, hash, gender, preference, bio);
                }
                // Will be error if the insertion could not be executed or if user with the email already exists
                catch (const std::runtime_error& e) { 
                    std::string msg = e.what();
                    if (msg.find("already registered") != std::string::npos) {
                        respond_conflict_error(res, msg);
                    } else {
                        respond_internal_server_error(res, msg);
                    }
                    return;
                }
                
                if (!user_id.has_value()) { // Also a check, probably not neccessary but still will be for more safety
                    respond_internal_server_error(res, "User could not be registered");
                    return;
                }

                try {
                    string token = create_token(*user_id);
                    json response = {
                            {"status", "success"},
                            {"user_id", user_id.value()},
                            {"token", token}
                    };
                    respond_ok_json_manual(res, response);
                } catch (const std::exception& e) {
                    respond_internal_server_error(res, e.what()); 
                    return;
                }
            });

            res->onAborted([]() {
                cout << "Register aborted by client" << endl;
            });
        })

        /* Endpoint to delete account of user */
        .del("/unregister", [](auto* res, auto* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    std::string authHeader = *authHeader_ptr;
                    int user_id = -1;
                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (...) {
                        respond_internal_server_error(res, "Server could not respond"); 
                        return;
                    }
                    try{
                        delete_user_by_id(user_id);
                    }
                    catch (const std::runtime_error& e){
                        std::string msg = e.what();
                        if (msg.find("No user found") != string::npos) {
                            respond_row_not_found(res, "Mo user found with id: "+std::to_string(user_id));
                            return;
                        }
                        respond_internal_server_error(res, e.what());
                        return;
                    }
                    respond_ok_json(res, "User deleted");

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Unregister aborted by client" << std::endl;
            });
        })


        /* Admin-only: manually verify a user account */
        .post("/admin/verify_user", [](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();

            res->onData([res, body](std::string_view chunk, bool last) mutable {
                body->append(chunk);
                if (!last) return;

                try {
                    json parsed = json::parse(*body);
                    if (!parsed.contains("id") || !parsed["id"].is_number_integer()) {
                        respond_json_error(res, "Missing or invalid 'id' field");
                        return;
                    }

                    int user_id = parsed["id"].get<int>();
                    std::string db_error;

                    if (!verify_user_by_id(user_id, db_error)) {
                        if (db_error == "No user found with that ID") {
                            respond_row_not_found(res, db_error);
                        } else {
                            respond_internal_server_error(res, db_error);
                        }
                        return;
                    }

                    respond_ok_json(res, "User verified");

                } catch (const std::exception& e) {
                    respond_json_error(res, e.what());
                }
            });

            res->onAborted([]() {
                std::cout << "Verify aborted by client\n";
            });
        })





        /* Login endpoint, will also create a token for user */
        .post("/login", [](auto* res, auto* /*req*/) {
            std::shared_ptr<string> body = std::make_shared<string>();
            res->onData([res, body](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;
                try {
                    json parsed = json::parse(*body);
                    string email = parsed["email"];
                    string password = parsed["password"];
                    int user_id;
                    string role;
                    string theme;

                    try{
                        login(email, password, user_id, role, theme);
                    }
                    catch (const std::runtime_error& e){
                        std::string msg = e.what();
                        if (msg.find("awaiting") != string::npos) {
                            string token = create_token(user_id);
                            json response = {
                                {"user_id", user_id},
                                {"role", role},
                                {"theme", theme},
                                {"token", token}
                            };
                            respond_forbidden_error(res, response);
                            return;
                        }
                        else if (msg.find("Invalid") != string::npos) {
                            respond_unauthorized(res, "This account is not registered");
                            return;
                        }
                        respond_internal_server_error(res, e.what());
                        return;
                    }

                    try {
                        string token = create_token(user_id);
                        json response = {
                            {"user_id", user_id},
                            {"token", token},
                            {"role", role},
                            {"theme", theme}
                        };

                        respond_ok_json_manual(res, response);
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                }
            });

            res->onAborted([]() {
                cout << "Login aborted by client" << endl;
            });
        })

        /* Endpoint to get all settings that user has currently */
        .get("/get_settings", [](auto* res, auto* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, req, body, authHeader_ptr](std::string_view data, bool last) mutable {
                try {
                    std::string authHeader = *authHeader_ptr;
                    int user_id = -1;

                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }
                    std::optional<json> settings = get_user_settings(user_id);
                    
                    if (!settings.has_value()) {
                        respond_row_not_found(res, "User not found");
                        return;
                    }
                    respond_ok_json_manual(res, *settings);

                } catch (const std::exception& e) {
                    respond_json_error(res, e.what());
                }
            });
            res->onAborted([]() {
                std::cout << "Get settings aborted by client" << std::endl;
            });
        })

        /* Endpoint to update settings of user account */
        .put("/update_settings", [](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    std::string authHeader = *authHeader_ptr;
                    int user_id = -1;
                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }
                    json parsed = json::parse(*body);
                    
                    bool show_age = parsed["show_age"];
                    bool show_table_num = parsed["show_table_num"];
                    bool show_only_after_match = parsed["show_only_after_match"];
                    int min_age = parsed["min_age"];
                    int max_age = parsed["max_age"];
                    string preference = parsed["preference"];
                    string theme = parsed["theme"];

                    std::optional<std::string> dbErr = update_user_settings(
                            user_id, show_age, show_table_num, show_only_after_match, min_age, max_age, preference, theme);

                    if (dbErr.has_value()) {
                        respond_json_error(res, dbErr.value());
                        return;
                    }

                    respond_ok_json(res, "Settings updated");

                } catch (const std::exception& e) {
                    respond_json_error(res, e.what());
                }
            });

            res->onAborted([]() {
                std::cout << "Settings update aborted by client" << std::endl;
            });
        })

        /* Endpoint to get all information on user */
        .get("/get_user", [](auto* res, auto* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, req, body, authHeader_ptr](std::string_view data, bool last) mutable {
                try {
                    std::string_view idParam = req->getQuery("id");
                    std::string authHeader = *authHeader_ptr;
                    if (idParam.empty()) {
                        respond_json_error(res, "Missing user ID in query");
                        return;
                    }
                    int user_id = -1;
                    try{
                        user_id = std::stoi(std::string(idParam));
                    }
                    catch(...){
                        respond_internal_server_error(res, "Server could not respond"); 
                        return;
                    }
                    
                    try {
                        verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (...) {
                        respond_internal_server_error(res, "Server could not respond"); 
                        return;
                    }
                    
                    std::optional<json> userData = get_user_by_id(user_id);

                    if (!userData.has_value()) {
                        respond_row_not_found(res, "User not found");
                        return;
                    }

                    respond_ok_json_manual(res, *userData);

                } catch (const std::exception& e) {
                    respond_json_error(res, e.what());
                }
            });

            res->onAborted([]() {
                std::cout << "get_user aborted by client\n";
            });
        })


        /* Update user information */
        .put("/update_user", [](uWS::HttpResponse<false>* res, uWS::HttpRequest* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            res->onData([res, req, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    string authHeader = *authHeader_ptr;
                    int user_id = -1;
                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }

                    json parsed = json::parse(*body);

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
                        if (!update_user_bio_in_db(user_id, bio, error_message)) {
                            respond_internal_server_error(res, error_message);
                            return;
                        }
                    } 
                    else {
                        if (!update_user_in_db(user_id, name, nickname, birthday, bio, error_message)) {
                            respond_internal_server_error(res, error_message);
                            return;
                        }
                    }

                    respond_ok_json(res, "User updated");

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Update aborted by client" << std::endl;
            });
        })


        /* Get information about user that wasn't seen by the user that sent request. There is an array that passed via 
         * JSON to this function, array contains all users that were already seen by the active user */
        .post("/get_unmatched_user_info", [](auto* res, auto* req) {
            std::shared_ptr<string> body = std::make_shared<std::string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            res->onData([res, body, authHeader_ptr](std::string_view chunk, bool last) mutable {
                body->append(chunk.data(), chunk.size());
                if (!last) return;
        
                try {
                    std::string authHeader = *authHeader_ptr;
                    try {
                        verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }
                    json parsed = json::parse(*body);
                    if (!parsed.contains("uid") || !parsed["uid"].is_number_integer() ||
                        !parsed.contains("uids_seen") || !parsed["uids_seen"].is_array() || 
                        !parsed.contains("bar_id") || !parsed["bar_id"].is_number_integer()) {
                        respond_json_error(res, "Expected integer 'uid' and array 'uids_seen'");
                        return;
                    }
                    int uid = parsed["uid"].get<int>();
                    int bar_id = parsed["bar_id"].get<int>();
                    cout << "bar id " <<  bar_id << endl;
                    std::vector<int> uids_seen = parsed["uids_seen"].get<std::vector<int>>();
                    auto filters = get_user_filters(uid);
                    if (!filters.has_value()) {
                        respond_row_not_found(res, "The user could not be found");
                        return;
                    }
                    auto result = get_info_of_unmatched_users(uid, uids_seen, bar_id, *filters);
                    if (!result.has_value()) {
                        respond_row_not_found(res, "No more users");
                        return;
                    }
                    respond_ok_json_manual(res, *result);
                    cout << result->dump(2) << endl;
                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                }
            });
        
            res->onAborted([]() {
                std::cout << "get_unmatched_user_info aborted by client\n";
            });
        })
        

        /* Join user to some bar */
        .post("/add_user_to_bar", [](uWS::HttpResponse<false>* res, uWS::HttpRequest* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            res->onData([res, req, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    string authHeader = *authHeader_ptr;
                    int user_id = -1;
                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }
                    json parsed = json::parse(*body);

                    int bar_id = parsed["bar_id"];
                    int table_num = parsed["table_num"];
                    std::string error_message;
                    try{
                        add_user_to_bar(user_id, bar_id, table_num);
                    }
                    catch(std::runtime_error& e){
                        respond_internal_server_error(res, e.what());
                    }
                    
                    json response = {
                        {"status", "success"},
                        {"bar_id", std::to_string(bar_id)}
                    };

                    respond_ok_json_manual(res, response);
                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                    return;
                }
            });

            res->onAborted([]() {
                std::cout << "Update aborted by client" << std::endl;
            });
        })

        /* Delete user from some bar */
        .del("/delete_user_from_bar", [](uWS::HttpResponse<false>* res, uWS::HttpRequest* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            res->onData([res, req, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;
                cout << "Delete process started" << endl;
                try {
                    string authHeader = *authHeader_ptr;
                    int user_id = -1;
                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }
            
                    try{
                        delete_user_from_bar(user_id);
                    }
                    catch(std::runtime_error& e){
                        string msg = e.what();
                        if (msg.find("No user found") != string::npos) {
                            cout << "Row not found" << endl;
                            respond_row_not_found(res, "User not found");
                        }
                        else {
                            cout << "Internal server error" << endl;
                            respond_internal_server_error(res, msg);
                        }
                        return;
                    }
                    catch(...) {
                        respond_internal_server_error(res, "Internal server error");
                        return;
                    }

                    json response = {
                        {"status", "success"}
                    };

                    respond_ok_json_manual(res, response);
                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                }
            });
            res->onAborted([]() {
                std::cout << "Update aborted by client" << std::endl;
            });
        })

        /* Check if user is already in some bar. Is used if the app was rebooted and the user is still active in some bar*/
        .post("/check_user_bars", [](uWS::HttpResponse<false>* res, uWS::HttpRequest* req) {
            std::shared_ptr<string> body = std::make_shared<string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            res->onData([res, req, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    string authHeader = *authHeader_ptr;
                    int user_id = -1;
                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }
                    
                    auto result = check_user_bar(user_id);
                    int bar_id = -1;
                    int table_num = -1;
                    if (result) {
                        bar_id = result->first;
                        table_num = result->second;
                    }
                    cout << "Bar id is " << bar_id << " Table num is " << table_num << endl;
                    if (!result.has_value()) {  
                        cout << "WARNING: User is not in any bar" << endl;
                        respond_row_not_found(res, "User is not in any bar");
                        return;
                    }
                    auto location = get_bar_location(bar_id);
                    if (!location.has_value()) {
                        cerr << "Bar location was unavailable" << endl;
                        respond_internal_server_error(res, "Bar location was unavailable");
                        return;
                    }
                    auto [lat, lon] = *location;
                    json response = {
                        {"status", "success"},
                        {"bar_id", std::to_string(bar_id)},
                        {"table_num", std::to_string(table_num)},
                        {"latitude", std::to_string(lat)},
                        {"longitude", std::to_string(lon)}
                    };

                    respond_ok_json_manual(res, response);
                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Update aborted by client" << std::endl;
            });
        })


        /* Post photo for user */
        .post("/post_photo", [](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));
            std::string content_type(req->getHeader("content-type"));
        
            size_t boundary_pos = content_type.find("boundary=");
            if (boundary_pos == std::string::npos) {
                respond_parse_error(res, "Missing boundary in Content-Type");
                return;
            }
            std::string boundary = content_type.substr(boundary_pos + 9);
        
            res->onData([res, req, body, boundary, authHeader_ptr](std::string_view data, bool last) {
                body->append(data);
                if (!last) return;
        
                try {
                    auto parts = parse_multipart(*body, boundary);
        
                    if (parts.count("photo") == 0) {
                        throw std::runtime_error("Missing required fields (uid or photo)");
                    }
        
                    
                    const auto& photo_data = parts["photo"].content;
        
                    std::string authHeader = *authHeader_ptr;
                    int user_id = -1;
                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }
        
        
                    std::optional<string> dbError = update_photo(user_id,
                    std::vector<uint8_t>(photo_data.begin(), photo_data.end()));
                    if (dbError.has_value()) {
                        respond_internal_server_error(res, dbError.value());
                        return;
                    }
        
                    respond_ok_json(res, "Photo updated");
        
                } catch (const std::exception& e) {
                    std::cerr << "Error processing photo upload: " << e.what() << std::endl;
                    respond_parse_error(res, e.what());
                }
            });
        
            res->onAborted([]() {
                std::cout << "Photo upload aborted by client" << std::endl;
            });
        })

        /* Get photo of some user */
        .get("/get_photo", [](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, req, body, authHeader_ptr](std::string_view data, bool last) mutable {
                try {
                    std::string_view idParam = req->getQuery("id");
                    if (idParam.empty()) {
                        respond_json_error(res, "Missing user ID in query");
                        return;
                    }

                    int user_id = -1;
                    try{
                        user_id = std::stoi(std::string(idParam));
                    }
                    catch(...){
                        respond_internal_server_error(res, "Server could not respond"); 
                        return;
                    }

                    std::string authHeader = std::string(req->getHeader("authorization"));

                    try {
                        verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }

                    auto photoOpt = get_photo_by_id(user_id);
                    if (!photoOpt.has_value()) {
                        respond_row_not_found(res, "User not found or has no photo");
                        return;
                    }
                    auto& photo = photoOpt.value();
                    respond_ok_photo(res, std::string(reinterpret_cast<const char*>(photo.data()), photo.size()));

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Get photo aborted by client\n";
            });
        })

    .get("/get_messages_before", [](auto* res, auto* req) {
        std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

        res->onData([res, req, authHeader_ptr](std::string_view data, bool last) mutable {
            try {
                std::string authHeader = *authHeader_ptr;
                std::string_view idParam = req->getQuery("user_id");
                std::string_view beforeParam = req->getQuery("before_id");
                const int limit = 20;

                if (idParam.empty()) {
                    respond_json_error(res, "Missing user_id");
                    return;
                }
                
                int user_id = 0;
                int target_user_id = std::stoi(std::string(idParam));
                int before_id = beforeParam.empty() ? INT_MAX : std::stoi(std::string(beforeParam));

                cout << "BEFORE   " << before_id << endl;

                try {
                    user_id = verify_token(authHeader);
                } catch (const std::exception& e) {
                    respond_unauthorized(res, e.what());
                    return;
                }

                std::vector<json> messages = get_messages_before(user_id, target_user_id, before_id, limit);
                json response;
                response["messages"] = messages;
                for (const auto& msg : messages) {
                        std::cout << "id=" << msg["id"] << " text=" << msg["message"] << std::endl;
                    }
                response["has_more"] = (messages.size() == limit); // assume if < limit — no more
                respond_ok_json_manual(res, response);

            } catch (const std::exception& e) {
                respond_json_error(res, e.what());
            }
        });

        res->onAborted([]() {
            std::cout << "get_messages_before aborted\n";
        });
    })



        /* Save token that is used for notifiactions */
        .post("/save_push_token", [](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();
            std::shared_ptr<std::string> authHeader_ptr = std::make_shared<std::string>(req->getHeader("authorization"));

            res->onData([res, body, authHeader_ptr](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    std::string authHeader = *authHeader_ptr;
                    int user_id = -1;
                    try {
                        user_id = verify_token(authHeader);
                    } catch (const std::invalid_argument& e) {
                        respond_unauthorized(res, e.what());
                        return;
                    } catch (const std::exception& e) {
                        respond_internal_server_error(res, e.what()); 
                        return;
                    }

                    json parsed = json::parse(*body);
                    std::string push_token = parsed["push_token"];

                    if (push_token.find("ExponentPushToken") == std::string::npos) {
                        respond_json_error(res, "Invalid Expo push token format");
                        return;
                    }

                    std::optional<std::string> err = save_push_token(user_id, push_token);
                    if (err.has_value()) {
                        respond_internal_server_error(res, err.value());
                        return;
                    }

                    const char* expo_project_id = "5aba8bc5-63ce-4f1c-930d-47e73f9bf21e";
                    if (!expo_project_id) {
                        respond_json_error(res, "EXPO_PROJECT_ID not set in environment");
                        return;
                    }

                    respond_ok_json(res, "Push token saved successfully");
                } catch (const std::exception& e) {
                    respond_json_error(res, e.what());
                }
            });

            res->onAborted([]() {
                std::cout << "Push token save aborted by client\n";
            });
        })
    
          // === WebSocket ===
        .ws<UserData>("/*", {
                .idleTimeout = 30,
                .open = [](auto* ws) {
                    ws->send("Welcome to Rendezvous");
                    cout << "Welcome to Rendezvous" << endl;
                },
                .message = [](auto* ws, std::string_view message, uWS::OpCode opCode) {
                    try {
                        json parsed = json::parse(message);
                        string command = parsed["command"];
                        cout << "Command " << command << endl;
                        string token;
                        int user_id = -1;

                        try{
                            token = "Bearer " + parsed["token"].get<string>();
                            user_id = verify_token(token);
                        }
                        catch(...){
                            cout << "Missing token" << endl;
                        }
                        

                        auto it = COMMAND_MAP.find(command);
                        if (it == COMMAND_MAP.end()) return;
                        
                        switch (it->second) {
                            case 1: process_private_msg(parsed, ws); break;
                            case 2: process_login(user_id, ws); break;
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
                            case 13: process_check_verification_result(user_id, ws); break;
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
        
    PQfinish(db);
    return 0;
}
