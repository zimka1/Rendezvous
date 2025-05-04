#include "../include/globals.h"


PGconn* db = nullptr; // PostgreSQL database connection
std::unordered_map<int, uWS::WebSocket<false, true, UserData>*> connectedUsers; // Map to track connected users