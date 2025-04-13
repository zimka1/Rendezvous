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

struct ParsedFormPart {
    string name;
    string filename;
    string content_type;
    vector<uint8_t> data;
};

struct MultipartForm {  /* Structure for holding parsed data */
    unordered_map<std::string, ParsedFormPart> fields;
};

static std::string trim(const std::string& str) {
    auto start = str.find_first_not_of("\r\n ");
    auto end = str.find_last_not_of("\r\n ");
    return (start == std::string::npos) ? "" : str.substr(start, end - start + 1);
}

MultipartForm parse_multipart_form(const string& body, const string& header) {
    MultipartForm result;

    string boundary_prefix = "boundary=";
    auto pos = header.find(boundary_prefix);
    if (pos == string::npos) { // If there was no boundary then the HTTP request is corrupted or its not multipart
        throw std::runtime_error("Not a multipart/form-data");
    }

    string boundary = "--" + header.substr(pos + boundary_prefix.length()); // Setting boundary string to parse the multipart

    size_t part_start = 0;
    while ((part_start = body.find(boundary, part_start)) != string::npos) {
        size_t headers_start = part_start + boundary.length();
        if (body.compare(headers_start, 2, "--") == 0) break; // Check last two symbols after boundary, if they are -- then it is end of multipart

        if (body.compare(headers_start, 2, "\r\n") == 0) {
            headers_start += 2;
            cout << "Headers off" << endl; 
        }

        size_t headers_end = body.find("\r\n\r\n", headers_start);
        if (headers_end == string::npos) break;

        string header_block = body.substr(headers_start, headers_end - headers_start);
        size_t content_start = headers_end + 4;
        size_t next_boundary = body.find(boundary, content_start);
        if (next_boundary == string::npos) break;

        string content = body.substr(content_start, next_boundary - content_start);
        ParsedFormPart part;

        std::istringstream header_stream(header_block);
        string line;
        while (std::getline(header_stream, line)) {
            line = trim(line);
            if (line.find("Content-Disposition:") == 0) {
                auto name_pos = line.find("name=\"");
                if (name_pos != std::string::npos) {
                    size_t start = name_pos + 6;
                    size_t end = line.find("\"", start);
                    part.name = line.substr(start, end - start);
                }

                auto file_pos = line.find("filename=\"");
                if (file_pos != std::string::npos) {
                    size_t start = file_pos + 10;
                    size_t end = line.find("\"", start);
                    part.filename = line.substr(start, end - start);
                }
            }
            if (line.find("Content-Type:") == 0) {
                part.content_type = trim(line.substr(13));
            }
        }

        part.data.assign(content.begin(), content.end());
        result.fields[part.name] = part;
        part_start = next_boundary;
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
        {"get_unread_messages_count", 8} // Command for getting the count of unread messages
};


void verify_token(const string& token) {
    if (load_env()) {return;};

    const char* jwt_secret = std::getenv("JWT_SECRET");
    if (!jwt_secret) {
        cerr << "JWT_SECRET not set in environment!" << std::endl;
        return;
    }

    try {
        auto decoded = jwt::decode(token);

        auto verifier = jwt::verify()
                .allow_algorithm(jwt::algorithm::hs256{jwt_secret})
                .with_issuer("rendezvous-server");

        verifier.verify(decoded);

        string user_id = decoded.get_payload_claim("user_id").as_string();

    } catch (const std::exception& e) {
        cerr << "Token invalid: " << e.what() << std::endl;
    }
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
                std::optional<string> dbError = register_user(name, email, nickname, sex, birthday, salt, hash, gender, preference, bio);
                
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

                    if (!parsed.contains("token")) {
                        cerr << "Missing token" << endl;
                        return;
                    }
                    string token = parsed["token"];
                    verify_token(token);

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

                    if (load_env()) {return;};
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
                            {"token", token}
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

        .post("/get_user", [conn](auto* res, auto* /*req*/) {
            std::shared_ptr<string> body = std::make_shared<string>();

            res->onData([res, conn, body](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;

                try {
                    json parsed = json::parse(*body);
                    int user_id = parsed["user_id"];

                    if (!parsed.contains("token")) {
                        if (!res->hasResponded())
                            respond_json_error(res, "Missing token");
                        return;
                    }

                    string token = parsed["token"];
                    verify_token(token);  // предположим, она выбрасывает исключение при ошибке

                    const char* query = R"(
                        SELECT name, email, nickname, sex, birthday, gender, preference, bio
                        FROM users WHERE id = $1
                    )";

                    const char* params[1] = { std::to_string(user_id).c_str() };
                    PGresult* result = PQexecParams(conn, query, 1, nullptr, params, nullptr, nullptr, 0);

                    if (PQresultStatus(result) != PGRES_TUPLES_OK || PQntuples(result) == 0) {
                        PQclear(result);
                        if (!res->hasResponded())
                            respond_row_not_found(res, "User not found");
                        return;
                    }

                    json response = {
                            {"name", PQgetvalue(result, 0, 0)},
                            {"email", PQgetvalue(result, 0, 1)},
                            {"nickname", PQgetvalue(result, 0, 2)},
                            {"sex", PQgetvalue(result, 0, 3)},
                            {"birthday", PQgetvalue(result, 0, 4)},
                            {"gender", PQgetvalue(result, 0, 5)},
                            {"preference", PQgetvalue(result, 0, 6)},
                            {"bio", PQgetvalue(result, 0, 7)}
                    };

                    PQclear(result);
                    respond_ok(res, response.dump());

                } catch (const std::exception& e) {
                    if (!res->hasResponded()) {
                        respond_json_error(res, e.what());
                    }
                }
            });

            res->onAborted([]() {
                std::cout << "Request aborted by client" << std::endl;
            });
        })


        .put("/post_photo", [conn](auto* res, auto* req) {
            std::shared_ptr<std::string> body = std::make_shared<std::string>();
            string contentType = std::string(req->getHeader("content-type"));

            res->onData([res, body, conn, contentType](std::string_view data, bool last) mutable {
                body->append(data);
                if (!last) return;
                try {
                    MultipartForm parsed = parse_multipart_form(*body, contentType);

                    string email = parsed.fields["email"].data.empty() ? "" : std::string(parsed.fields["email"].data.begin(), parsed.fields["email"].data.end());
                    const auto& photo_data = parsed.fields["photo"].data;


                    if (!parsed.fields.contains("token")) {
                        cerr << "Missing token" << endl;
                        return;
                    }
                    string token = parsed.fields["token"].data.empty() ? "" : std::string(parsed.fields["token"].data.begin(), parsed.fields["token"].data.end());
                    verify_token(token);

                    if (email.empty() || photo_data.empty()) {
                        throw std::runtime_error("Missing email or photo");
                    }

                    while (!email.empty() && (email.back() == '\n' || email.back() == '\r' || email.back() == ' ')) {
                        email.pop_back();
                    }

                    std::optional<string> dbError = update_photo(email, photo_data);

                    if (dbError.has_value()) {
                        respond_db_error(res, dbError.value());
                        return;
                    }

                    respond_ok(res, "Photo updated");

                } catch (const std::exception& e) {
                    res->writeStatus("400 Bad Request")
                        ->writeHeader("Content-Type", "text/plain")
                        ->end("Parse error: " + std::string(e.what()));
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
                    if (!parsed.contains("token")) {
                        cerr << "Missing token" << endl;
                        return;
                    }
                    string token = parsed["token"];

                    verify_token(token);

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

                    PQclear(result);

                    res->writeStatus("200 OK")
                    ->writeHeader("Content-Type", "image/jpeg")
                    ->end(std::string(reinterpret_cast<const char*>(binaryPhoto), length));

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

                        if (!parsed.contains("token")) {
                            ws->send("Missing token", uWS::OpCode::TEXT);
                            ws->close();
                            return;
                        }
                        string token = parsed["token"];
                        verify_token(token);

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
