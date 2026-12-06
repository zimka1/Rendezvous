cmake_minimum_required(VERSION 3.10)
project(rendezvous-cpp-server)

set(CMAKE_CXX_STANDARD 20)

set(CMAKE_TOOLCHAIN_FILE "$ENV{HOME}/vcpkg/scripts/buildsystems/vcpkg.cmake")
include_directories("$ENV{HOME}/vcpkg/installed/arm64-osx/include")
link_directories("$ENV{HOME}/vcpkg/installed/arm64-osx/lib")

find_package(PostgreSQL REQUIRED)
find_path(CPP_HTTPLIB_INCLUDE_DIR httplib.h
    PATHS "$ENV{HOME}/vcpkg/installed/arm64-osx/include"
    REQUIRED)

set(OPENSSL_ROOT_DIR /opt/homebrew/opt/openssl@3)
find_package(OpenSSL REQUIRED)

include_directories(${OPENSSL_INCLUDE_DIR})
link_directories(${OPENSSL_LIBRARIES})

find_package(CURL REQUIRED)

# Добавьте исполняемый файл
add_executable(rendezvous-cpp-server
        src/main.cpp
        src/globals.cpp
        src/database.cpp
        src/websocket.cpp
        src/messagedb.cpp
        src/passwordHash.cpp
        src/passwordHash.cpp
)

target_include_directories(rendezvous-cpp-server PRIVATE
        $ENV{HOME}/vcpkg/installed/arm64-osx/include/httplib.h
)

# Свяжите с libpq (PostgreSQL)
target_link_libraries(rendezvous-cpp-server PRIVATE CURL::libcurl PostgreSQL::PostgreSQL uv z usockets OpenSSL::SSL
        OpenSSL::Crypto)