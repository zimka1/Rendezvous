#include "../include/globals.h"
#include "../include/websocket.h"
#include "../include/messagedb.h"
#include <chrono>
#include <thread>
#include <atomic>

#include <curl/curl.h>

using namespace std;


bool send_push_notification(const std::string& push_token, const std::string& title, const std::string& body) {
    CURL* curl = curl_easy_init();
    if (!curl) return false;

    std::string payload = R"({
        "to": ")" + push_token + R"(",
        "title": ")" + title + R"(",
        "body": ")" + body + R"("
    })";

    struct curl_slist* headers = nullptr;
    headers = curl_slist_append(headers, "Content-Type: application/json");
    headers = curl_slist_append(headers, "accept: application/json");
    headers = curl_slist_append(headers, "expo-project-id: 5aba8bc5-63ce-4f1c-930d-47e73f9bf21e");

    curl_easy_setopt(curl, CURLOPT_URL, "https://exp.host/--/api/v2/push/send");
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
    curl_easy_setopt(curl, CURLOPT_POSTFIELDS, payload.c_str());

    CURLcode res = curl_easy_perform(curl);
    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);

    return (res == CURLE_OK);
}


void startMatchTimer(int user1, int user2) {
    std::this_thread::sleep_for(std::chrono::seconds(10));

    if (!checkMessagesExist(user1, user2)) {
        auto push_token_opt = get_push_token_by_user_id(user1);
        if (push_token_opt.has_value()) {
            send_push_notification(push_token_opt.value(), "You haven't replied", "Please respond to your match!");
        }
    }

    if (!checkMessagesExist(user2, user1)) {
        auto push_token_opt = get_push_token_by_user_id(user2);
        if (push_token_opt.has_value()) {
            send_push_notification(push_token_opt.value(), "You haven't replied", "Please respond to your match!");
        }
    }
}


// auto push_token_opt = get_push_token_by_user_id(user_to);
// if (push_token_opt.has_value()) {
//     send_push_notification(push_token_opt.value(), "New message", message);
// }
void process_match_two_users(nlohmann::json parsed_data,
                             uWS::WebSocket<false, true, UserData>* ws) {
    try {
        cout << "PRocess match started"<< endl;
        // Check that both keys are present and are strings
        if (!parsed_data.contains("uid1") || !parsed_data["uid1"].is_string() ||
            !parsed_data.contains("uid2") || !parsed_data["uid2"].is_string()) {
            // Send an error back to the client
            nlohmann::json err = {
                { "error", "Expected string fields 'uid1' and 'uid2'." }
            };
            std::cout << "Something went wrong" << std::endl;
            ws->send(err.dump(), uWS::OpCode::TEXT);
            return;
        }
        std::cout << "MAybe here" << endl;
        // Extract the IDs
        std::string uid1_str = parsed_data["uid1"].get<std::string>();
        std::string uid2_str = parsed_data["uid2"].get<std::string>();
        bool result = false;
        try{
            result = match_users(uid1_str, uid2_str);
        }
        catch(std::runtime_error& e){
            ws->send(R"({"error":"Internal server error"})", uWS::OpCode::TEXT);
            std::cout << "error occured during running DB" << std::endl;
        }
        int uid1, uid2;
        try {
            uid1 = std::stoi(uid1_str);
            uid2 = std::stoi(uid2_str);
        } catch (const std::invalid_argument&) {
            std::cout << "error occured during conversion" << std::endl;
            ws->send(R"({"error":"UIDs must be valid integer strings."})", uWS::OpCode::TEXT);
            return;
        } catch (const std::out_of_range&) {
            std::cout << "error occured during conversion" << std::endl;
            ws->send(R"({"error":"UID value out of int range."})", uWS::OpCode::TEXT);
            return;
        }
        std::cout << "This part works" << std::endl;
        if(result){
            if(connectedUsers[uid1] != NULL) {
                nlohmann::json response = {
                    { "command", "match"},
                    { "uid", uid2}
                }; 
                connectedUsers[uid1]->send(response.dump(), uWS::OpCode::TEXT);
                std::cout << "Sending match signal to " << uid1 << endl;
            }
            else{
                auto push_token_opt = get_push_token_by_user_id(uid1);
                if (push_token_opt.has_value()) {
                    send_push_notification(push_token_opt.value(), "There is a match 🤩", "Go to app to see who is it");
                }
            }
            if(connectedUsers[uid2] != NULL) {
                nlohmann::json response = {
                    { "command", "match"},
                    { "uid", uid1}
                }; 
                connectedUsers[uid2]->send(response.dump(), uWS::OpCode::TEXT);
                std::cout << "Sending match signal to " << uid2 << endl;
            }
            else{
                auto push_token_opt = get_push_token_by_user_id(uid2);
                if (push_token_opt.has_value()) {
                    send_push_notification(push_token_opt.value(), "There is a match 🤩", "Go to app to see who is it");
                }
            }
            std::thread([uid1, uid2]() {
                startMatchTimer(uid1, uid2);
            }).detach();
        } 
        
    } catch (const std::exception& e) {
        
        nlohmann::json err = {
            { "error", std::string("Failed to parse JSON: ") + e.what() }
        };
        ws->send(err.dump(), uWS::OpCode::TEXT);
    }
}


void process_get_pending_users(uWS::WebSocket<false, true, UserData>* ws) {
    const char* sql = "SELECT id, name, nickname, sex, role FROM users WHERE reviewed is NULL AND role = 'user'";
    PGresult* res = PQexec(db, sql);

    json users = json::array();

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        int rows = PQntuples(res);
        for (int i = 0; i < rows; ++i) {
            users.push_back({
                {"id", std::stoi(PQgetvalue(res, i, 0))},
                {"name", PQgetvalue(res, i, 1)},
                {"nickname", PQgetvalue(res, i, 2)},
                {"sex", PQgetvalue(res, i, 3)}
            });
        }
    }
    PQclear(res);

    json response = {
            {"command", "pending_users"},
            {"users", users}
    };
    ws->send(response.dump(), uWS::OpCode::TEXT);
}


void process_verify_user(json parsed, uWS::WebSocket<false, true, UserData>* ws) {
    int user_id = parsed["user_id"];
    const char* sql = "UPDATE users SET reviewed = TRUE WHERE id = $1";
    std::string id_str = std::to_string(user_id);
    const char* params[1] = { id_str.c_str() };

    PGresult* res = PQexecParams(db, sql, 1, nullptr, params, nullptr, nullptr, 0);
    PQclear(res);
    cout << "Verified for " << user_id << endl;
    ws->send(json({{"command", "user_verified"}, {"user_id", user_id}}).dump(), uWS::OpCode::TEXT);
    if(connectedUsers[user_id]) connectedUsers[user_id]->send(json({{"command", "account_verified"}, {"user_id", user_id}}).dump(), uWS::OpCode::TEXT);
    auto push_token_opt = get_push_token_by_user_id(user_id);
    if (push_token_opt.has_value()) {
        send_push_notification(push_token_opt.value(), "Verification update", "Tap Refresh to see the result.");
    }
}

void process_reject_user(json parsed, uWS::WebSocket<false, true, UserData>* ws) {
    int user_id = parsed["user_id"];
    const char* sql = "UPDATE users SET reviewed = FALSE WHERE id = $1";
    std::string id_str = std::to_string(user_id);
    const char* params[1] = { id_str.c_str() };

    PGresult* res = PQexecParams(db, sql, 1, nullptr, params, nullptr, nullptr, 0);
    PQclear(res);
    cout << "Rejected for " << user_id << endl;
    ws->send(json({{"command", "user_rejected"}, {"user_id", user_id}}).dump(), uWS::OpCode::TEXT);
    if (connectedUsers[user_id]) connectedUsers[user_id]->send(json({{"command", "account_rejected"}, {"user_id", user_id}}).dump(), uWS::OpCode::TEXT);
    auto push_token_opt = get_push_token_by_user_id(user_id);
    if (push_token_opt.has_value()) {
        send_push_notification(push_token_opt.value(), "Verification update", "Tap Refresh to see the result.");
    }
}

void notify_waiters_about_new_user(int new_user_id) {
    const char* sql = "SELECT id FROM users WHERE role = 'waiter'";
    PGresult* res = PQexec(db, sql);

    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::cerr << "Failed to fetch waiters: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        return;
    }

    int rows = PQntuples(res);
    for (int i = 0; i < rows; ++i) {
        int waiter_id = std::stoi(PQgetvalue(res, i, 0));
        auto it = connectedUsers.find(waiter_id);
        if (it != connectedUsers.end() && it->second) {
            json notification = {
                {"command", "new_user_to_verify"},
                {"user_id", new_user_id},
            };
            it->second->send(notification.dump(), uWS::OpCode::TEXT);
            auto push_token_opt = get_push_token_by_user_id(waiter_id);
            if (push_token_opt.has_value()) {
                    send_push_notification(push_token_opt.value(), "New user to verify", "Please, verify user.");
            }
        }
    }

    PQclear(res);
}


void process_check_verification_result(int user_id, uWS::WebSocket<false, true, UserData>* ws) {
    if (user_id == -1){ 
        cout << "User id mssing in the process_check_verification_result" << endl;
        return;
    }
    const char* sql = "SELECT reviewed FROM users WHERE id = $1";
    std::string id_str = std::to_string(user_id);
    const char* params[1] = { id_str.c_str() };

    PGresult* res = PQexecParams(db, sql, 1, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(res) != PGRES_TUPLES_OK || PQntuples(res) != 1) {
        PQclear(res);
        ws->send(json({
            {"command", "check_verification_result"},
            {"verified", false},
            {"error", "Database error or user not found"}
        }).dump(), uWS::OpCode::TEXT);
        return;
    }

    bool verified = false;
    bool answer = false;

    // Check if the 'reviewed' field is NOT NULL
    if (!PQgetisnull(res, 0, 0)) {
        std::string reviewed_str = PQgetvalue(res, 0, 0);
        verified = true;
        answer = (reviewed_str == "t");
    }

    PQclear(res);

    ws->send(json({
        {"command", "check_verification_result"},
        {"verified", verified},
        {"answer", answer}
    }).dump(), uWS::OpCode::TEXT);

    if (!verified) {
        notify_waiters_about_new_user(user_id);
    }

    if (verified && !answer) {
        delete_user_by_id(user_id);
    }
}



// Process private message
void process_private_msg(json parsed_data, uWS::WebSocket<false, true, UserData> *ws) {
    // Extract sender, recipient, and message from the parsed JSON data
    int user_from = parsed_data["user_from"];
    int user_to = parsed_data["user_to"];
    string message = parsed_data["message"];

    // Log the message sending event
    cout << "User " << user_from << " sent message to " << user_to << endl;

    auto userInfoOpt = get_user_by_id(user_to);
    if (!userInfoOpt.has_value()) {
        std::cerr << "User info not found for user_id=" << user_to << std::endl;
        return;
    }
    json userInfo = userInfoOpt.value(); // или *userInfoOpt



    // If the recipient is connected, send the message directly
    if (connectedUsers[user_to]) {
        json response = {
                {"command", "private_msg"},
                {"user_from", user_from},
                {"user_to", user_to},
                {"message", message}
        };
        
       //ws->publish("user" + to_string(user_to), response.dump());
       connectedUsers[user_to]->send(response.dump(), uWS::OpCode::TEXT);
       auto push_token_opt = get_push_token_by_user_id(user_to);
       if (push_token_opt.has_value()) {
            send_push_notification(push_token_opt.value(), userInfo["name"], message);
        }
    } else {
        // If the recipient is offline, save the message to the database
        parsed_data["hasBeenRead"] = 0;
        saveMessage(parsed_data, ws);

        auto push_token_opt = get_push_token_by_user_id(user_to);
        if (push_token_opt.has_value()) {
            send_push_notification(push_token_opt.value(), userInfo["name"], message);
        }
    }
}

// Process login and subscribe user to channels
void process_login(int user_id, uWS::WebSocket<false, true, UserData> *ws) {
    if (user_id == -1){
        cout << "User id was not passed to login" << endl;
        return;
    }
    // Store user_id and chat channel in the user data
    auto* udata = ws->getUserData();
    udata->id = user_id;
    udata->hisChat = "user" + std::to_string(user_id); // personal channel name

    // Subscribe the socket to the public and personal channels
    ws->subscribe("public");
    ws->subscribe(udata->hisChat);
    
    // Add user to the connected users map
    connectedUsers[user_id] = ws;

    // Send confirmation back to the client
    json response = {
            {"command", "logged_in"},
            {"user_id", user_id}
    };
    ws->send(response.dump(), uWS::OpCode::TEXT);

    // Log to server console
    std::cout << "User logged in with ID: " << user_id << std::endl;

    // Notify all in public channel
    ws->publish("public", "User " + std::to_string(user_id) + " logged in");
}


// Process logout
void process_logout(uWS::WebSocket<false, true, UserData> *ws) {
    // Get user data from the WebSocket connection
    auto* udata = ws->getUserData();
    if (udata->id != 0) {
        // Log the logout event
        cout << "User " << udata->id << " logged out" << endl;

        // Mark the user as disconnected
        //connectedUsers[udata->id] = false;

        // Clear user data
        udata->id = 0;
        udata->nickname = "";
        udata->password = "";
        udata->hisChat = "";
    }

    // Notify all users about the logout
    ws->publish("public", "User " + udata->nickname + " logged out");
}


// Process user list request from the database
void process_user_list_from_db(uWS::WebSocket<false, true, UserData> *ws) {\
    // Get user list from database
    json userList = getUserList(ws);

    // Send the user list to the client
    json response = {
            {"command", "user_list"},
            {"users", userList}
    };
    std::string msg = json({{"command", "user_list"}, {"users", userList}}).dump();
    std::cout << "Sending to client: " << msg << std::endl;
    ws->send(msg, uWS::OpCode::TEXT);

}


// Process get messages
void process_get_messages(json parsed_data, uWS::WebSocket<false, true, UserData> *ws) {
    // Get user data from the WebSocket connection
    auto* udata = ws->getUserData();
    int cur_user = udata->id;
    int target_user = parsed_data["user_id"];
    cout << cur_user << ' ' << target_user << endl;

    if (getUnreadMessagesCount(target_user, cur_user)) {
        json readMessages = getOnlyReadMessages(cur_user, target_user);
        json unreadMessages = getOnlyUnreadMessages(cur_user, target_user);
        markMessagesAsRead(target_user, cur_user);

        // Send read messages to the client
        json readMessagesResponse = {
                {"command", "onlyReadMessages"},
                {"user_id", target_user},
                {"messages", readMessages}
        };
        ws->send(readMessagesResponse.dump(), uWS::OpCode::TEXT);
        // Send unread messages to the client
        json unreadMessagesResponse = {
                {"command", "onlyUnreadMessages"},
                {"user_id", target_user},
                {"messages", unreadMessages}
        };
        ws->send(unreadMessagesResponse.dump(), uWS::OpCode::TEXT);
        return;
    }

    // Fetch all messages between the users
    json messages = getAllMessages(cur_user, target_user);

    // Send the messages to the client
    json response = {
            {"command", "onlyReadMessages"},
            {"user_id", target_user},
            {"messages", messages}
    };
    ws->send(response.dump(), uWS::OpCode::TEXT);
}


// Process get last message
void process_get_last_message(json parsed_data, uWS::WebSocket<false, true, UserData> *ws) {
    // Get user data from the WebSocket connection
    auto* udata = ws->getUserData();
    int user_from = udata->id;
    int user_to = parsed_data["user_id"];

    // Fetch the last message between the users
    json lastMessage = getLastMessage(user_from, user_to);
    if (!lastMessage.empty()) {
        // Send the last message to the client
        json response = {
                {"command", "last_message"},
                {"user_from", lastMessage["user_from"]},
                {"user_to", lastMessage["user_to"]},
                {"message", lastMessage["message"]}
        };
        ws->send(response.dump(), uWS::OpCode::TEXT);
    } else {
        // Send an empty response if no messages exist
        json response = {
                {"command", "last_message"},
                {"user_from", user_from},
                {"user_to", user_to},
                {"message", ""}
        };
        ws->send(response.dump(), uWS::OpCode::TEXT);
    }
}


// Process get unread messages count
void process_get_unreadMessagesCount(json parsed_data, uWS::WebSocket<false, true, UserData> *ws) {
    // Get user data from the WebSocket connection
    auto* udata = ws->getUserData();
    int user_from = parsed_data["user_id"];
    int user_to = udata->id;

    // Fetch the count of unread messages
    int messagesCount = getUnreadMessagesCount(user_from, user_to);

    // Send the count to the client
    json response = {
            {"command", "unreadMessagesCount"},
            {"user_id", user_from},
            {"messagesCount", messagesCount}
    };
    ws->send(response.dump(), uWS::OpCode::TEXT);
}