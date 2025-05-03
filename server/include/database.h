#pragma once

#include <iostream>
#include "libpq-fe.h"
#include <cstring>
#include <fstream>
#include <optional>
#include <nlohmann/json.hpp>
#include <vector>
#include <chrono>
#include <iomanip>
#include <sstream>
#include <ctime>

using json = nlohmann::json;
using std::string;
// Initialize the database
bool load_env();

bool initDatabase();

std::optional<std::string> get_push_token_by_user_id(int user_id);
std::optional<std::string> save_push_token(int user_id, const std::string& token);
std::optional<json> get_user_by_id(int user_id);
bool update_user_in_db(int id, const std::string& name, const std::string& nickname, const std::string& birthday, const std::string& bio, std::string& error_message);
bool update_user_bio_in_db(int id, const std::string& bio, std::string& error_message);
std::optional<json> get_user_settings(int user_id);
std::optional<std::string> update_user_settings(int id, bool show_age, bool show_table_num,
                                                bool show_only_after_match,
                                                int min_age, int max_age, string theme);
std::optional<int> register_user(string& name, string& email, string& nickname, string& sex, string& birthday,
                                 string& password_salt, string& password_hash, string& gender,
                                 string& preference, string& bio, string& error_out);
std::optional<std::string> login(string& email, string& password, int& user_id, std::string& role, std::string& theme);
std::optional<std::string> delete_user_by_id(int user_id);
std::optional<string> update_photo(int user_id, std::vector<uint8_t> photo_data);
std::optional<std::vector<uint8_t>> get_photo_by_id(int user_id);
std::optional<string> add_user_to_bar(int user_id, int bar_id, int table_id);
std::optional<std::string> save_message_in_db(int user_from, int user_to, int hasBeenRead, string& message);
std::optional<std::vector<uint8_t>> get_photo_of_unmatched_users(int current_user_id, const std::vector<int>& seen_ids);
std::optional<std::string> add_user_to_bar(int user_id, int bar_id, int table_id);
std::optional<std::string> match_users(string& u1, string& u2);
std::optional<json> get_info_of_unmatched_users(int current_user_id, const std::vector<int>& seen_ids);
std::optional<int> check_user_bar(int user_id);
std::optional<std::pair<float, float>> get_bar_location(int bar_id);
void markMessagesAsRead(int user_from, int user_to);

// Get the last user ID from the database
int getLastUserId(PGconn* conn);

