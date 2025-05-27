#pragma once

#include "../include/user.h"
#include <nlohmann/json.hpp>
#include <uwebsockets/App.h>

using json = nlohmann::json;

// Function declarations
json getUserList(uWS::WebSocket<false, true, UserData> *ws);
void saveMessage(json parsed_data, uWS::WebSocket<false, true, UserData> *ws);
void markMessagesAsRead(int user_from, int user_to);
json getAllMessages(int user_from, int user_to);
json getOnlyReadMessages(int user_from, int user_to);
json getOnlyUnreadMessages(int user_from, int user_to);
int getUnreadMessagesCount(int user_from, int user_to);
json getUserInfo(int user_id);
json getLastMessage(int user_from, int user_to);
bool checkMessagesExist(int user1, int user2);
std::vector<json> get_messages_before(int user_id, int target_user_id, int before_id, int limit);