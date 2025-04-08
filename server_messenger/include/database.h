#ifndef DATABASE_H
#define DATABASE_H

#include <iostream>
#include "libpq-fe.h"
#include <cstring>
#include <fstream>
#include <optional>

using std::string;
// Initialize the database
bool initDatabase();
std::optional<std::string> register_user(string& name, string& email, string& nickname, string& sex, string& birthday, string& password_salt, string& password_hash, string& gender, string& preference);

// Get the last user ID from the database
int getLastUserId(PGconn* conn);

// Print the users table
void printUsersTable(PGconn* conn);

#endif