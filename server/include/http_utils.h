#pragma once
#include <string>
#include <uwebsockets/App.h>

inline void respond_json_error(auto* res, const std::string& message) {
        res->writeStatus("400 Bad Request")
            ->writeHeader("Content-Type", "text/plain")
            ->end("JSON Error: " + message);
}

inline void respond_parse_error(auto* res, const std::string& message) {
    res->writeStatus("400 Bad Request")
        ->writeHeader("Content-Type", "text/plain")
        ->end("Multipart parse Error: " + message);
}


inline void respond_unauthorized(auto* res, const std::string message) {
    res->writeStatus("401 Unauthorized")
            ->writeHeader("Content-Type", "text/plain")
            ->end("Server Error: " + message);
}

inline void respond_row_not_found(auto* res, const std::string& message) {
    res->writeStatus("404 Not Found")
            ->writeHeader("Content-Type", "text/plain")
            ->end("DB Error: " + message);
}

inline void respond_db_error(auto* res, const std::string& message) {
    res->writeStatus("500 Internal Server Error")
        ->writeHeader("Content-Type", "text/plain")
        ->end("DB Error: " + message);
}

inline void respond_ok(auto* res, const std::string& content_type, const std::string& message = "OK") {
    res->writeStatus("200 OK")
        ->writeHeader("Content-Type", content_type)
        ->end(message);
}
