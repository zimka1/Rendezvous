#pragma once
#include <string>
#include <uwebsockets/App.h>
#include <nlohmann/json.hpp>

inline void respond_json_error(auto* res, const std::string& message) {
    json j = {
        {"error", "JSON Error"},
        {"message", message},
        {"code", 400}
    };
    res->writeStatus("400 Bad Request")
        ->writeHeader("Content-Type", "application/json")
        ->end(j.dump());
}

inline void respond_parse_error(auto* res, const std::string& message) {
    json j = {
        {"error", "Multipart parse error"},
        {"message", message},
        {"code", 400}
    };
    res->writeStatus("400 Bad Request")
        ->writeHeader("Content-Type", "application/json")
        ->end(j.dump());
}

inline void respond_unauthorized(auto* res, const std::string& message) {
    json j = {
        {"error", "Unauthorized"},
        {"message", message},
        {"code", 401}
    };
    res->writeStatus("401 Unauthorized")
        ->writeHeader("Content-Type", "application/json")
        ->end(j.dump());
}

inline void respond_row_not_found(auto* res, const std::string& message) {
    json j = {
        {"error", "Not Found"},
        {"message", message},
        {"code", 404}
    };
    res->writeStatus("404 Not Found")
        ->writeHeader("Content-Type", "application/json")
        ->end(j.dump());
}

inline void respond_internal_server_error(auto* res, const std::string& message) {
    json j = {
        {"error", "Database Error"},
        {"message", message},
        {"code", 500}
    };
    res->writeStatus("500 Internal Server Error")
        ->writeHeader("Content-Type", "application/json")
        ->end(j.dump());
}

inline void respond_forbidden_error(auto* res, const std::string& message) {
    json j = {
        {"error", "Account not verified"},
        {"message", message},
        {"code", 403}
    };
    res->writeStatus("403 Forbidden")
        ->writeHeader("Content-Type", "application/json")
        ->end(j.dump());
}

inline void respond_conflict_error(auto* res, const std::string& message) {
    json j = {
        {"error", "Database Error"},
        {"message", message},
        {"code", 409}
    };
    res->writeStatus("409 Conflict")
        ->writeHeader("Content-Type", "application/json")
        ->end(j.dump());
}

inline void respond_ok_json_manual(auto* res, const nlohmann::json& data) {
    res->writeStatus("200 OK")
        ->writeHeader("Content-Type", "application/json")
        ->end(data.dump());
}

inline void respond_ok_json(auto* res, const std::string& message = "OK") {
    json j = {
        {"message", message},
        {"code", 200}
    };
    res->writeStatus("200 OK")
        ->writeHeader("Content-Type", "application/json")
        ->end(j.dump());
}

inline void respond_ok_photo(auto* res, const std::string& photo) {
    res->writeStatus("200 OK")
        ->writeHeader("Content-Type", "image/jpeg")
        ->end(photo);
}
