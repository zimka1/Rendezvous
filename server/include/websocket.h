#pragma once

#include "../include/user.h"
#include <uwebsockets/App.h>
#include <nlohmann/json.hpp>

using json = nlohmann::json;
void process_get_pending_users(uWS::WebSocket<false, true, UserData>* ws);
void process_verify_user(json parsed, uWS::WebSocket<false, true, UserData>* ws);
void process_reject_user(json parsed, uWS::WebSocket<false, true, UserData>* ws);
void process_private_msg(json parsed_data, uWS::WebSocket<false, true, UserData> *ws);
void process_registration(json parsed_data, uWS::WebSocket<false, true, UserData> *ws);
void process_login(int user_id, uWS::WebSocket<false, true, UserData> *ws);
void process_logout(uWS::WebSocket<false, true, UserData> *ws);
void process_user_list_from_db(uWS::WebSocket<false, true, UserData> *ws);
void process_get_messages(json parsed_data, uWS::WebSocket<false, true, UserData> *ws);
void process_get_last_message(json parsed_data, uWS::WebSocket<false, true, UserData> *ws);
void process_get_unreadMessagesCount(json parsed_data, uWS::WebSocket<false, true, UserData> *ws);
void process_match_two_users(json parsed_data, uWS::WebSocket<false, true, UserData> *ws);
void process_check_verification_result(int user_id, uWS::WebSocket<false, true, UserData>* ws);
void notify_waiters_about_new_user(int new_user_id);
