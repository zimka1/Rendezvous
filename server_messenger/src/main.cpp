#include "../include/globals.h"
#include "../include/user.h"
#include "../include/websocket.h"
#include "../include/message.h"
#include "../include/http_utils.h"
#include "../include/passwordHash.h"
#include <nlohmann/json.hpp>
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
                        respond_db_error(res, err);
                        return;
                    }

                    PQclear(result);
                    respond_ok(res, "User deleted");

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, string(e.what()));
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
                    int user_id;

                    std::optional<string> dbError = login(email, password, user_id);

                    if (dbError.has_value()) {
                        respond_db_error(res, dbError.value());
                        return;
                    }

                    cout << user_id << endl;

                    json response = {
                            {"user_id", user_id}
                    };
                    respond_ok(res, response.dump());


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
                        respond_db_error(res, err);
                        return;
                    }
                    int rowsAffected = std::stoi(PQcmdTuples(result));
                    PQclear(result);

                    if (rowsAffected == 0) {
                        respond_row_not_found(res, "User not found");
                        return;
                    }

                    respond_ok(res, R"({"status":"success","message":"Photo uploaded into database"})");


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
                    respond_db_error(res, err);
                    return;
                }
                int rows = PQntuples(result);

                if (rows == 0) {
                    respond_row_not_found(res, "User not found");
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

                respond_ok(res, responseJson.dump());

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
