#include "../include/messagedb.h"
#include "../include/globals.h"

using std::stoi;
using std::cerr;

json getUserList(uWS::WebSocket<false, true, UserData> *ws) {
    auto* udata = ws->getUserData();
    int currentUserId = udata->id;

    const char* sql = R"(
        SELECT u.id, u.name
        FROM users u
        WHERE u.id != $1 AND u.id IN (
            SELECT CASE
                     WHEN m.user1_id = $1 THEN m.user2_id
                     WHEN m.user2_id = $1 THEN m.user1_id
                   END
            FROM matches m
            WHERE (m.user1_id = $1 OR m.user2_id = $1) AND m.active = TRUE
        )
    )";

    std::string id_str = std::to_string(currentUserId);
    const char* params[1] = { id_str.c_str() };

    PGresult* res = PQexecParams(db, sql, 1, nullptr, params, nullptr, nullptr, 0);

    json userList = json::array();

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        int rows = PQntuples(res);
        for (int i = 0; i < rows; i++) {
            int id = std::stoi(PQgetvalue(res, i, 0));
            const char* name = PQgetvalue(res, i, 1);
            userList.push_back({{"id", id}, {"name", name}});
        }
    } else {
        cerr << "Error executing match query: " << PQerrorMessage(db) << std::endl;
    }

    PQclear(res);
    return userList;
}



// Save a message to the database
void saveMessage(json parsed_data, uWS::WebSocket<false, true, UserData> *ws) {
    std::cout << "AHAHAHHAHA" << std::endl;
    // Get user data from the WebSocket connection
    auto* udata = ws->getUserData();

    std::cout << parsed_data["user_from"] << ' ' << parsed_data["user_to"] << ' ' << parsed_data["hasBeenRead"] << ' ' << parsed_data["timestamp"] << ' ' << parsed_data["message"] <<std::endl;

    // Extract message details from the parsed JSON data
    int user_from = parsed_data["user_from"];
    int user_to = parsed_data["user_to"];
    int hasBeenRead = parsed_data["hasBeenRead"];
    std::string timestamp = parsed_data["timestamp"];
    std::string message = parsed_data["message"];

    std::cout << "HEHEHEHEH" << std::endl;


    std::string str_from = std::to_string(user_from);
    std::string str_to = std::to_string(user_to);
    std::string str_read = std::to_string(hasBeenRead);

    std::cout << "HIHIHIHIHIHI" << std::endl;

    const char* paramValues[] = {
        str_from.c_str(),
        str_to.c_str(),
        str_read.c_str(),
        timestamp.c_str(),
        message.c_str()
    };
    std::cout << user_from << ' ' << user_to << ' ' << hasBeenRead << ' ' << timestamp << ' ' << message <<std::endl;
    // SQL query to insert a message into the 'messages' table
    const char* insertMessageSQL = "INSERT INTO messages (user_from, user_to, hasBeenRead, timestamp, message) VALUES ($1, $2, $3, $4, $5)";

    // Execute the SQL query with parameters
    PGresult* res = PQexecParams(db, insertMessageSQL, 5, nullptr, paramValues, nullptr, nullptr, 0);


    // Check if the query execution was successful
    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::cerr << "Error inserting message: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        return;
    }
    PQclear(res);

    // Prepare an acknowledgement message
    json acknowledgement {
            {"command", "sentAcknowledgement"},
            {"user_from", user_from},
            {"user_to", user_to},
            {"message", message}
    };

    // Send the acknowledgement to the sender or publish it to the recipient
    if (user_from != udata->id) {
        ws->publish("user" + std::to_string(user_from), acknowledgement.dump());
    } else {
        ws->send(acknowledgement.dump(), uWS::OpCode::TEXT);
    }
}


// Mark messages as read between two users
void markMessagesAsRead(int user_from, int user_to) {
    // SQL query to update the 'hasBeenRead' flag for messages between two users
    const char* updateMessagesSQL = "UPDATE messages SET hasBeenRead = TRUE WHERE (user_from = $1 AND user_to = $2) OR (user_from = $3 AND user_to = $4)";

    PGresult* res = PQexecParams(db, updateMessagesSQL, 4, nullptr,
                                 (const char*[]){std::to_string(user_from).c_str(), std::to_string(user_to).c_str(), std::to_string(user_to).c_str(), std::to_string(user_from).c_str()},
                                 nullptr, nullptr, 0);

    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::cerr << "Error updating messages: " << PQerrorMessage(db) << std::endl;
    }
    PQclear(res);
}


// Get all messages between two users
json getAllMessages(int user_from, int user_to) { 
    // SQL query to fetch all messages between two users
    const char* getMessagesSQL = "SELECT id, user_from, user_to, timestamp, message FROM messages WHERE (user_from = $1 AND user_to = $2) OR (user_from = $3 AND user_to = $4)";

    PGresult* res = PQexecParams(db, getMessagesSQL, 4, nullptr,
                                 (const char*[]){std::to_string(user_from).c_str(), std::to_string(user_to).c_str(), std::to_string(user_to).c_str(), std::to_string(user_from).c_str()},
                                 nullptr, nullptr, 0);

    json messages = json::array();

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        int rows = PQntuples(res);
        for (int i = 0; i < rows; i++) {
            int id = std::stoi(PQgetvalue(res, i, 0));
            int from = std::stoi(PQgetvalue(res, i, 1));
            int to = std::stoi(PQgetvalue(res, i, 2));
            const char* timestamp = PQgetvalue(res, i, 3);
            const char* messageText = PQgetvalue(res, i, 4);

            // Add the message to the array
            messages.push_back({{"id", id}, {"from", from}, {"to", to}, {"timestamp", timestamp}, {"message", messageText}});
        }
    } else {
        std::cerr << "Error executing query: " << PQerrorMessage(db) << std::endl;
    }

    PQclear(res);

    return messages;
}


// Get only read messages between two users
json getOnlyReadMessages(int user_from, int user_to) {
    // SQL query to fetch only read messages between two users
    const char* getMessagesSQL = "SELECT id, user_from, user_to, timestamp, message FROM messages WHERE ((user_from = $1 AND user_to = $2) OR (user_from = $3 AND user_to = $4)) AND hasBeenRead = TRUE";

    PGresult* res = PQexecParams(db, getMessagesSQL, 4, nullptr,
                                 (const char*[]){std::to_string(user_from).c_str(), std::to_string(user_to).c_str(), std::to_string(user_to).c_str(), std::to_string(user_from).c_str()},
                                 nullptr, nullptr, 0);

    json messages = json::array();

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        int rows = PQntuples(res);
        for (int i = 0; i < rows; i++) {
            int id = std::stoi(PQgetvalue(res, i, 0));
            int user_from = std::stoi(PQgetvalue(res, i, 1));
            int user_to = std::stoi(PQgetvalue(res, i, 2));
            const char* timestamp = PQgetvalue(res, i, 3);
            const char* messageText = PQgetvalue(res, i, 4);

            // Add the message to the array
            messages.push_back({{"id", id}, {"from", user_from}, {"to", user_to}, {"timestamp", timestamp}, {"message", messageText}});
        }
    } else {
        std::cerr << "Error executing query: " << PQerrorMessage(db) << std::endl;
    }
    PQclear(res);

    return messages;
}


// Get only unread messages between two users
json getOnlyUnreadMessages(int user_from, int user_to) {
    // SQL query to fetch only unread messages between two users
    const char* getMessagesSQL = "SELECT id, user_from, user_to, timestamp, message FROM messages WHERE ((user_from = $1 AND user_to = $2) OR (user_from = $3 AND user_to = $4)) AND hasBeenRead = FALSE";

    PGresult* res = PQexecParams(db, getMessagesSQL, 4, nullptr,
                                 (const char*[]){std::to_string(user_from).c_str(), std::to_string(user_to).c_str(), std::to_string(user_to).c_str(), std::to_string(user_from).c_str()},
                                 nullptr, nullptr, 0);

    json messages = json::array();

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        int rows = PQntuples(res);
        for (int i = 0; i < rows; i++) {
            int id = std::stoi(PQgetvalue(res, i, 0));
            int user_from = std::stoi(PQgetvalue(res, i, 1));
            int user_to = std::stoi(PQgetvalue(res, i, 2));
            const char* timestamp = PQgetvalue(res, i, 3);
            const char* messageText = PQgetvalue(res, i, 4);

            // Add the message to the array
            messages.push_back({{"id", id}, {"from", user_from}, {"to", user_to}, {"timestamp", timestamp}, {"message", messageText}});
        }
    } else {
        std::cerr << "Error executing query: " << PQerrorMessage(db) << std::endl;
    }
    PQclear(res);

    return messages;
}


// Get the count of unread messages between two users
int getUnreadMessagesCount(int user_from, int user_to) {
    // SQL query to count unread messages between two users
    const char* getMessagesSQL = "SELECT COUNT(*) FROM messages WHERE (user_from = $1 AND user_to = $2) AND hasBeenRead = FALSE";

    PGresult* res = PQexecParams(db, getMessagesSQL, 2, nullptr,
                                 (const char*[]){std::to_string(user_from).c_str(), std::to_string(user_to).c_str()},
                                 nullptr, nullptr, 0);

    int unreadCount = 0; // Variable to store the count of unread messages

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        unreadCount = std::stoi(PQgetvalue(res, 0, 0)); // Extract the count from the query result
    } else {
        std::cerr << "Error executing query: " << PQerrorMessage(db) << std::endl;
    }
    PQclear(res);

    return unreadCount;
}


// Get user information by ID
json getUserInfo(int user_id) {
    // SQL query to fetch user information by ID
    const char* getUserInfoSQL = "SELECT firstname, lastname FROM users WHERE id = $1";

    PGresult* res = PQexecParams(db, getUserInfoSQL, 1, nullptr,
                                 (const char*[]){std::to_string(user_id).c_str()},
                                 nullptr, nullptr, 0);

    json info; // JSON object to store user information

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        if (PQntuples(res) > 0) {
            const char* firstname = PQgetvalue(res, 0, 0);
            const char* lastname = PQgetvalue(res, 0, 1);
            info = {{"firstname", firstname}, {"lastname", lastname}}; // Store in JSON
        }
    } else {
        std::cerr << "Error executing query: " << PQerrorMessage(db) << std::endl;
    }
    PQclear(res);

    return info;
}


// Get the last message between two users
json getLastMessage(int user_from, int user_to) {
    // SQL query to fetch the last message between two users
    const char* getLastMessageSQL = "SELECT user_from, user_to, message FROM messages WHERE (user_from = $1 AND user_to = $2) OR (user_from = $3 AND user_to = $4) ORDER BY id DESC LIMIT 1";

    PGresult* res = PQexecParams(db, getLastMessageSQL, 4, nullptr,
                                 (const char*[]){std::to_string(user_from).c_str(), std::to_string(user_to).c_str(), std::to_string(user_to).c_str(), std::to_string(user_from).c_str()},
                                 nullptr, nullptr, 0);

    json lastMessage; // JSON object to store the last message

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        if (PQntuples(res) > 0) {
            int u_from = std::stoi(PQgetvalue(res, 0, 0));
            int u_to = std::stoi(PQgetvalue(res, 0, 1));
            const char* messageText = PQgetvalue(res, 0, 2);

            // Store the message in JSON
            lastMessage = {{"user_from", u_from}, {"user_to", u_to}, {"message", messageText}};
        }
    } else {
        std::cerr << "Error executing query: " << PQerrorMessage(db) << std::endl;
    }
    PQclear(res);

    return lastMessage;
}

bool checkMessagesExist(int user1, int user2) {
    const char* checkMessagesSQL = "SELECT COUNT(*) FROM messages WHERE (user_from = $1 AND user_to = $2)";

    PGresult* res = PQexecParams(db, checkMessagesSQL, 2, nullptr,
                                 (const char*[]){std::to_string(user1).c_str(), std::to_string(user2).c_str()},
                                 nullptr, nullptr, 0);

    int messageCount = 0;

    if (PQresultStatus(res) == PGRES_TUPLES_OK) {
        messageCount = std::stoi(PQgetvalue(res, 0, 0));
    } else {
        std::cerr << "Error executing query: " << PQerrorMessage(db) << std::endl;
    }
    PQclear(res);

    return messageCount > 0;
}

std::vector<json> get_messages_before(int user_id, int target_user_id, int before_id, int limit) {
    std::vector<json> result;

    const char* query = R"(
        SELECT id, user_from, user_to, message, hasBeenRead, timestamp
        FROM messages
        WHERE ((user_from = $1 AND user_to = $2) OR (user_from = $2 AND user_to = $1))
          AND id < $3
        ORDER BY id DESC
        LIMIT $4
    )";

    // Преобразуем параметры в строки
    std::string userStr = std::to_string(user_id);
    std::string targetUserStr = std::to_string(target_user_id);
    std::string beforeStr = std::to_string(before_id);
    std::string limitStr = std::to_string(limit);

    const char* paramValues[] = { userStr.c_str(), targetUserStr.c_str(), beforeStr.c_str(), limitStr.c_str() };

    PGresult* res = PQexecParams(
        db,
        query,
        4,                // number of params
        nullptr,          // param types (inferred)
        paramValues,
        nullptr, nullptr, 0  // don't use binary format
    );

    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::cerr << "Error executing get_messages_before: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        return result;
    }

    int rows = PQntuples(res);
    for (int i = 0; i < rows; ++i) {
        json msg;
        msg["id"] = std::stoi(PQgetvalue(res, i, 0));
        msg["from"] = std::stoi(PQgetvalue(res, i, 1));
        msg["to"] = std::stoi(PQgetvalue(res, i, 2));
        msg["message"] = PQgetvalue(res, i, 3);
        msg["hasBeenRead"] = std::string(PQgetvalue(res, i, 4)) == "t";
        msg["timestamp"] = PQgetvalue(res, i, 5);

        result.push_back(msg);
    }

    if (getUnreadMessagesCount(target_user_id, user_id)) {
        markMessagesAsRead(target_user_id, user_id);
    }


    PQclear(res);
    return result;
}
