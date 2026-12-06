# Rendezvous

Rendezvous is a dating app for people who are already at the same bar. Scan the QR code on your table and the app checks your location, then shows you profiles of other guests. If you both like each other's profiles, you can chat.

## How it started

We built Rendezvous as a school project. After a while, we thought we might be able to turn it into a startup. The idea was simple: if you're already in the same room, you can send someone a message and then go over and say hello. The startup didn't work out.

We wrote the first server in C++ and later began rewriting it in Rust. We moved account registration, profiles, settings, and messaging over. We also changed how the app loads the chat list. The client used to make separate WebSocket requests for the latest messages and unread counts. With the Rust server, one HTTP request gets the chat list with both.

We never finished the rewrite. Bar check-ins and profile discovery stayed in C++, and the Rust match handler is still a stub. To go from scanning a QR code to getting a match, you'll need the C++ server.

## Repository layout

| Directory | Contents |
| --- | --- |
| [`front/`](front/) | React Native app, built with Expo and TypeScript. It includes the QR scanner, profiles, chats, themes, and a screen for venue staff to review profiles. |
| [`rustServer/`](rustServer/) | Rust server, built with Warp and Tokio. It stores data in PostgreSQL and delivers direct messages over WebSocket. |
| [`server/`](server/) | Original C++ server and its [API test documentation](server/Tests/README.md). |

## Running locally

Use the C++ server for bar check-ins and matching, or the Rust server for the features covered by the rewrite. Both listen on port `8080`, so run one at a time.

### Database settings

Create an empty PostgreSQL database named `rendezvous`. The database user needs permission to create tables in it. Save the settings below in `server/src/.env` for C++ or `rustServer/.env` for Rust. Use your own database credentials and generate a random value for `JWT_SECRET`. If you try both servers, use a separate database for each.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=rendezvous
DB_USER=your_local_user
DB_PASS=your_local_password
JWT_SECRET=replace_with_a_random_local_secret
```

### C++ server

The current [CMake configuration](server/CMakeLists.txt) assumes Apple Silicon macOS, with vcpkg under `~/vcpkg` and OpenSSL 3 under Homebrew’s `/opt/homebrew/opt/openssl@3`. Install CMake, a C++20 compiler, PostgreSQL client libraries, and OpenSSL 3. CMake also needs libcurl and the `httplib.h` header. The vcpkg libraries and headers are expected under `~/vcpkg/installed/arm64-osx`.

```sh
~/vcpkg/vcpkg install --triplet arm64-osx uwebsockets usockets libuv zlib nlohmann-json cppcodec jwt-cpp cpp-httplib
```

From the repository root, build and run the server.

```sh
cmake -S server -B server/build
cmake --build server/build --parallel
cd server/build
./rendezvous-cpp-server
```

Run `rendezvous-cpp-server` from `server/build` so it can find `../src/.env`. The server creates the tables at startup. To try the QR flow, add a venue to the `bars` table with its coordinates and encode `bar_id=1;table_num=1` in a QR code, replacing the IDs with your venue and table numbers.

### Rust server

You'll need Cargo. Building OpenSSL also requires a C compiler, `make`, and Perl. From the repository root, run the following commands.

```sh
cd rustServer
cargo run --locked
```

The server creates the tables on first launch. The HTTP API listens on port `8080`, and the WebSocket endpoint is at `/ws`.

### Mobile app

Use the addresses below in [`front/app/config.js`](front/app/config.js) for the iOS Simulator. For the Android Emulator, replace `127.0.0.1` with `10.0.2.2`. For a phone on the same network, use the local IP address of the computer running the server.

```js
export const SERVER_IP = 'http://127.0.0.1:8080';
export const WEBSOCKET_IP = 'ws://127.0.0.1:8080/ws';
```

From the repository root, install the app's dependencies with Yarn Classic.

```sh
cd front
yarn install --frozen-lockfile
```

From `front/`, run `yarn ios` on macOS with Xcode and CocoaPods, or run `yarn android` with the Android SDK installed. To test push notifications, set up credentials for your target platform.

## Authors

Aliaksei Zimnitski and Timofei Kuzin.
