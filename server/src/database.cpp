#include "../include/globals.h"
#include "../include/passwordHash.h"


using std::string;
using std::cerr;
using std::endl;

PGconn* conn = nullptr;
/* Function which will load .env file which contains neccessary data to connect to Postgress */
bool load_env(){
    std::ifstream file("../server/src/.env");
    if (!file.is_open()) {
        cerr << "Failed to open .env file.\n";
        return 1;
    }
    string line;
    while (std::getline(file, line)) {
        // Skip comments and empty lines
        if (line.empty() || line[0] == '#') continue;

        // Split at the first '='
        auto delimiter_pos = line.find('=');
        // Check if no delimeter was found
        if (delimiter_pos == string::npos) continue;

        // Sunbstract key and its value
        string key = line.substr(0, delimiter_pos);
        string value = line.substr(delimiter_pos + 1);

        // Set environment variable (overwrite = 1)
        setenv(key.c_str(), value.c_str(), 1);
    }
    return 0;
}

std::optional<vector<uint8_t>> get_photo_by_id(int user_id) {

    const char* selectSQL = R"(
        SELECT photo FROM users WHERE id = $1
    )";
    std::string user_id_str = std::to_string(user_id);
    const char* params[1] = { user_id_str.c_str() };

    PGresult* result = PQexecParams(
        conn,
        selectSQL,
        1,
        nullptr,
        params,
        nullptr,
        nullptr,
        1 // Expect binary result
    );

    if (PQresultStatus(result) != PGRES_TUPLES_OK) {
        string err = PQerrorMessage(conn);
        PQclear(result);
        return std::nullopt;
    }
    int rows = PQntuples(result);

    if (rows == 0) {
        return std::nullopt;
    }

            // Extract binary photo data
    int length = PQgetlength(result, 0, 0);
    const char* binaryPhoto = PQgetvalue(result, 0, 0);
    std::vector<uint8_t> photo(binaryPhoto, binaryPhoto+length);
    PQclear(result);
    return photo;
}

std::optional<std::string> save_push_token(int user_id, const std::string& token) {
    PGresult* res = PQexecParams(
        db,
        "UPDATE users SET expo_push_token = $1 WHERE id = $2",
        2,
        nullptr,
        (const char*[]){ token.c_str(), std::to_string(user_id).c_str() },
        nullptr,
        nullptr,
        0
    );

    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(db);
        PQclear(res);
        return err;
    }

    PQclear(res);
    return std::nullopt;
}

std::optional<std::string> get_push_token_by_user_id(int user_id) {
    PGresult* res = PQexecParams(
        db,
        "SELECT expo_push_token FROM users WHERE id = $1",
        1, nullptr,
        (const char*[]){ std::to_string(user_id).c_str() },
        nullptr, nullptr, 0
    );

    if (PQresultStatus(res) != PGRES_TUPLES_OK || PQntuples(res) == 0) {
        PQclear(res);
        return std::nullopt;
    }

    std::string token = PQgetvalue(res, 0, 0);
    PQclear(res);
    return token;
}

std::optional<json> get_info_of_unmatched_users(int current_user_id, const std::vector<int>& seen_ids){
    std::ostringstream sql;
    sql << "SELECT bars_users.user_id FROM bars_users WHERE user_id <> $1";
    if (!seen_ids.empty()) {
        sql << " AND id NOT IN (";
        for (size_t i = 0; i < seen_ids.size(); ++i) {
            if (i) sql << ",";
            sql << seen_ids[i];
        }
        sql << ")";
    }
    sql << " ORDER BY user_id LIMIT 1";
    std::string query = sql.str();
    std::cout << "SQL STRING: " << query << endl;
    std::string uid_str = std::to_string(current_user_id);
    const char* params[1] = { uid_str.c_str() };

    PGresult* res = PQexecParams(
        conn,
        query.c_str(),
        1,            // one parameter
        nullptr,      // infer param type
        params,
        nullptr,      // default lengths
        nullptr,      // text format
        0             // text results
    );
    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::cerr << "Error querying unmatched user ID: "
                  << PQerrorMessage(conn);
        PQclear(res);
        return std::nullopt;
    }

    if (!PQntuples(res)) {
        std::cout << "HHHHM" << endl;
        // no unseen users left
        PQclear(res);
        return std::nullopt;
    }
    int found_id = std::stoi(PQgetvalue(res, 0, 0));
    std::cout << "FOUND ID: " << found_id << endl;
    PQclear(res);
    return get_user_by_id(found_id);
}


std::optional<vector<uint8_t>> get_photo_of_unmatched_users(int current_user_id, const std::vector<int>& seen_ids){
    std::ostringstream sql;
    sql << "SELECT id FROM bars_users WHERE id <> $1";
    if (!seen_ids.empty()) {
        sql << " AND id NOT IN (";
        for (size_t i = 0; i < seen_ids.size(); ++i) {
            if (i) sql << ",";
            sql << seen_ids[i];
        }
        sql << ")";
    }
    sql << " ORDER BY id LIMIT 1";
    std::string query = sql.str();
    std::string uid_str = std::to_string(current_user_id);
    const char* params[1] = { uid_str.c_str() };

    PGresult* res = PQexecParams(
        conn,
        query.c_str(),
        1,            // one parameter
        nullptr,      // infer param type
        params,
        nullptr,      // default lengths
        nullptr,      // text format
        0             // text results
    );
    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::cerr << "Error querying unmatched user ID: "
                  << PQerrorMessage(conn);
        PQclear(res);
        return std::nullopt;
    }

    if (!PQntuples(res)) {
        // no unseen users left
        PQclear(res);
        return std::nullopt;
    }
    int found_id = std::stoi(PQgetvalue(res, 0, 0));
    PQclear(res);
    return get_photo_by_id(found_id);
}

std::optional<std::pair<float, float>> get_bar_location(int bar_id){
    const char* check_query = R"(
        SELECT latitude, longitude FROM bars
        WHERE id = $1
    )";
    std::string bar_id_str = std::to_string(bar_id);
    const char* params[1] = { bar_id_str.c_str() };
    PGresult* res = PQexecParams(
        conn,
        check_query,
        1,
        nullptr,
        params,
        nullptr,
        nullptr,
        0
    );
    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::string err = PQerrorMessage(conn);
        PQclear(res);
        return std::nullopt;
    }

    if (PQntuples(res) == 0) {
        PQclear(res);
        return std::nullopt;
    }
    float latitude = std::stof(PQgetvalue(res, 0, 0));
    float longitude = std::stof(PQgetvalue(res, 0, 1));

    PQclear(res);
    return std::make_pair(latitude, longitude);
}


std::optional<int> check_user_bar(int user_id)
{
    const char* check_query = R"(
        SELECT bar_id FROM bars_users
        WHERE user_id = $1 AND is_active = TRUE
        ORDER BY id DESC
        LIMIT 1
    )";

    std::string user_id_str = std::to_string(user_id);
    const char* params[1] = { user_id_str.c_str() };

    PGresult* res = PQexecParams(
        conn,
        check_query,
        1,
        nullptr,
        params,
        nullptr,
        nullptr,
        0
    );

    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::string err = PQerrorMessage(conn);
        PQclear(res);
        return std::nullopt;
    }

    if (PQntuples(res) == 0) {
        PQclear(res);
        return std::nullopt;
    }
    int found_bar_id = std::stoi(PQgetvalue(res, 0, 0));
    PQclear(res);
    return found_bar_id; 
}




std::optional<std::string> add_user_to_bar(int user_id, int bar_id, int table_id)
{
    const char* add_user = R"(
        INSERT INTO bars_users (user_id, bar_id, table_num, is_active)
        VALUES ($1, $2, $3, TRUE)
    )";

    std::string u1 = std::to_string(user_id);
    std::string u2 = std::to_string(bar_id);
    std::string u3 = std::to_string(table_id);
    const char* params[3] = {
        u1.c_str(),
        u2.c_str(),
        u3.c_str()
    };

    PGresult* res = PQexecParams(
        conn,
        add_user,
        3,          
        nullptr,    // let the backend infer param types
        params,
        nullptr,    // default lengths
        nullptr,    // all text
        0           // text results
    );

    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(conn);
        std::cout << err << endl;
        PQclear(res);
        return err; //Didn't return any error
    }

    PQclear(res);
    return std::nullopt;
}


std::optional<std::string> match_users(string& u1, string& u2)
{
    std::cout << "Running match from DB" << endl;
    const char* match_users = R"(
        INSERT INTO matches (user1_id, user2_id, active)
        VALUES (
          LEAST($1::int, $2::int),
          GREATEST($1::int, $2::int),
          FALSE
        )
        ON CONFLICT (user1_id, user2_id)
          DO UPDATE SET active = TRUE;
    )";
    

    const char* params[2] = {
        u1.c_str(),
        u2.c_str()
    };

    PGresult* res = PQexecParams(
        conn,
        match_users,
        2,          
        nullptr,    // let the backend infer param types
        params,
        nullptr,    // default lengths
        nullptr,    // all text
        0           // text results
    );

    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(conn);
        std::cout << err << endl;
        PQclear(res);
        return err; //Didn't return any error
    }
    
    const char* cmdTag = PQcmdStatus(res);        // e.g. "INSERT 0 1" or "UPDATE 1"
    const char* tuples = PQcmdTuples(res);        // e.g. "1"
    std::cerr << "match_users: " << cmdTag
              << ", rows affected = " << tuples << "\n";

    long affected = std::stol(PQcmdTuples(res));
    if(!affected){
        std::string err = "No rows were affected";
        std::cout << err << endl;
        return err;
    }

    PQclear(res);
    return std::nullopt;
}



std::optional<string> update_photo(int user_id, std::vector<uint8_t> photo_data) {
    const char* paramValues[2] = {
        reinterpret_cast<const char*>(photo_data.data()),
        reinterpret_cast<const char*>(&user_id) 
    };

    std::string user_id_str = std::to_string(user_id);
    paramValues[1] = user_id_str.c_str();
    int paramLengths[2] = {
        static_cast<int>(photo_data.size()),
        static_cast<int>(user_id_str.size())
    };
    int paramFormats[2] = {1, 0};

    PGresult* result = PQexecParams(
        conn,
        "UPDATE users SET photo = $1 WHERE id = $2",
        2,
        nullptr,
        paramValues,
        paramLengths,
        paramFormats,
        0
    );
    int rowsAffected = std::stoi(PQcmdTuples(result));
    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(conn);
        PQclear(result);
        return err;
    }
    PQclear(result);
    return std::nullopt;

}

std::optional<int> register_user(string& name, string& email, string& nickname, string& sex, string& birthday,
                                 string& password_salt, string& password_hash, string& gender,
                                 string& preference, string& bio, string& error_out) {
    const char* insertSQL = R"(
        INSERT INTO users (name, email, nickname, sex, birthday, password_salt, password_hash, gender, preference, bio, reviewed, role)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, $11)
        RETURNING id
    )";

    const string role = "user";
    const char* genderParam = gender.empty() ? nullptr : gender.c_str();

    const char* params[11] = {
            name.c_str(), email.c_str(), nickname.c_str(), sex.c_str(), birthday.c_str(),
            password_salt.c_str(), password_hash.c_str(), genderParam, preference.c_str(), bio.c_str(), role.c_str()
    };

    PGresult* result = PQexecParams(conn, insertSQL, 11, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_TUPLES_OK) {
        error_out = PQerrorMessage(conn);
        PQclear(result);
        return std::nullopt;
    }

    int user_id = std::stoi(PQgetvalue(result, 0, 0));
    PQclear(result);
    return user_id;
}


std::optional<std::string> login(string& email, string& password, int& user_id, std::string& role, std::string& theme) {
    if (email.empty() || password.empty()) {
        return std::make_optional<std::string>("Email and password are required");
    }

    const char* query = "SELECT id, password_salt, password_hash, role, reviewed, theme FROM users WHERE email = $1";
    const char* params[1] = { email.c_str() };

    PGresult* result = PQexecParams(conn, query, 1, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_TUPLES_OK) {
        std::string err = PQerrorMessage(conn);
        PQclear(result);
        return std::make_optional<std::string>("Database error");
    }

    if (PQntuples(result) == 0) {
        PQclear(result);
        return std::make_optional<std::string>("Invalid email or password");
    }

    try {
        user_id = std::stoi(PQgetvalue(result, 0, 0));
        string salt_hex = PQgetvalue(result, 0, 1);
        string hash_hex = PQgetvalue(result, 0, 2);
        role = PQgetvalue(result, 0, 3);
        bool reviewed = std::string(PQgetvalue(result, 0, 4)) == "t";
        theme = PQgetvalue(result, 0, 5);

        if (!verify_password(password, salt_hex, hash_hex)) {
            PQclear(result);
            return std::make_optional<std::string>("Invalid email or password");
        }

        if (!reviewed) {
            PQclear(result);
            return std::make_optional<std::string>("Your account is awaiting review.");
        }

    } catch (const std::exception& e) {
        PQclear(result);
        return std::make_optional<std::string>("Error processing user data");
    }



    PQclear(result);
    return std::nullopt;
}


std::optional<std::string> delete_user_by_id(int user_id) {
    const char* deleteSQL = R"(
        DELETE FROM users WHERE id = $1
    )";
    std::string uid_str = std::to_string(user_id);
    const char* params[1] = { uid_str.c_str() };

    PGresult* result = PQexecParams(conn, deleteSQL, 1, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(conn);
        PQclear(result);
        return err;
    }

    PQclear(result);
    return std::nullopt;
}


std::optional<json> get_user_settings(int user_id) {
    const char* query = R"(
        SELECT show_age, show_table_num, show_only_after_match, theme, min_age, max_age
        FROM users WHERE id = $1
    )";
    std::string user_id_str = std::to_string(user_id);
    const char* params[1] = { user_id_str.c_str() };

    PGresult* result = PQexecParams(conn, query, 1, nullptr, params, nullptr, nullptr, 0);
    if (PQresultStatus(result) != PGRES_TUPLES_OK || PQntuples(result) == 0) {
        PQclear(result);
        return std::nullopt;
    }

    json settings = {
            {"show_age", std::string(PQgetvalue(result, 0, 0)) == "t"},
            {"show_table_num", std::string(PQgetvalue(result, 0, 1)) == "t"},
            {"show_only_after_match", std::string(PQgetvalue(result, 0, 2)) == "t"},
            {"theme", std::string(PQgetvalue(result, 0, 3))},
            {"min_age", std::stoi(PQgetvalue(result, 0, 4))},
            {"max_age", std::stoi(PQgetvalue(result, 0, 5))}
    };

    PQclear(result);
    return settings;
}

std::optional<std::string> update_user_settings(int id, bool show_age, bool show_table_num,
                                                bool show_only_after_match,
                                                int min_age, int max_age, const string theme) {
    const char* sql = R"(
        UPDATE users SET
            show_age = $1,
            show_table_num = $2,
            show_only_after_match = $3,
            theme = $4,
            min_age = $5,
            max_age = $6
        WHERE id = $7
    )";

    std::string id_str = std::to_string(id);
    std::string min_str = std::to_string(min_age);
    std::string max_str = std::to_string(max_age);

    const char* params[7] = {
            show_age ? "true" : "false",
            show_table_num ? "true" : "false",
            show_only_after_match ? "true" : "false",
            theme.c_str(),
            min_str.c_str(),
            max_str.c_str(),
            id_str.c_str()
    };

    PGresult* result = PQexecParams(conn, sql, 7, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(conn);
        PQclear(result);
        return err;
    }

    PQclear(result);
    return std::nullopt;
}

std::optional<json> get_user_by_id(int user_id) {
    const char* query = R"(
        SELECT name, email, nickname, sex, birthday, gender, preference, bio
        FROM users WHERE id = $1
    )";
    std::string user_id_str = std::to_string(user_id);
    const char* params[1] = { user_id_str.c_str() };
    PGresult* result = PQexecParams(conn, query, 1, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_TUPLES_OK || PQntuples(result) == 0) {
        PQclear(result);
        return std::nullopt;
    }
    std::string birthday_str = PQgetvalue(result, 0, 4);
    std::tm birth_tm = {};
    std::istringstream ss(birthday_str);
    ss >> std::get_time(&birth_tm, "%Y-%m-%d");
    int age = 0;
    if (!ss.fail()) {
        std::time_t now = std::time(nullptr);
        std::tm* now_tm = std::localtime(&now);
    
        age = now_tm->tm_year - birth_tm.tm_year;
        if ((now_tm->tm_mon < birth_tm.tm_mon) ||
            (now_tm->tm_mon == birth_tm.tm_mon && now_tm->tm_mday < birth_tm.tm_mday)) {
            age--; // Birthday hasn't occurred yet this year
        }
    }
    json user = {
            {"id", user_id},
            {"name", PQgetvalue(result, 0, 0)},
            {"email", PQgetvalue(result, 0, 1)},
            {"nickname", PQgetvalue(result, 0, 2)},
            {"sex", PQgetvalue(result, 0, 3)},
            {"birthday", PQgetvalue(result, 0, 4)},
            {"gender", PQgetvalue(result, 0, 5)},
            {"preference", PQgetvalue(result, 0, 6)},
            {"bio", PQgetvalue(result, 0, 7)},
            {"age", age}
    };

    PQclear(result);
    return user;
}


bool update_user_in_db(int id, const std::string& name, const std::string& nickname, const std::string& birthday, const std::string& bio, std::string& error_message) {
    const char* sql = R"(
        UPDATE users
        SET name = $1,
            nickname = $2,
            birthday = $3,
            bio = $4
        WHERE id = $5
    )";

    std::string id_str = std::to_string(id);

    const char* params[5] = {
            name.c_str(), nickname.c_str(), birthday.c_str(), bio.c_str(),
            id_str.c_str()
    };

    PGresult* result = PQexecParams(conn, sql, 5, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        error_message = PQerrorMessage(conn);
        PQclear(result);
        return false;
    }

    PQclear(result);
    return true;
}

bool update_user_bio_in_db(int id, const std::string& bio, std::string& error_message) {
    const char* sql = R"(
        UPDATE users
        SET bio = $1
        WHERE id = $2
    )";

    std::string id_str = std::to_string(id);

    const char* params[2] = {
            bio.c_str(),
            id_str.c_str()
    };

    PGresult* result = PQexecParams(conn, sql, 2, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        error_message = PQerrorMessage(conn);
        PQclear(result);
        return false;
    }

    PQclear(result);
    return true;
}


static bool create_db_bars(){
    const char* createBarsTable = R"(
        CREATE TABLE IF NOT EXISTS bars (
            id         SERIAL   PRIMARY KEY,
            name       TEXT     NOT NULL,
            latitude   REAL     NOT NULL,
            longitude  REAL     NOT NULL,
            address    TEXT     NOT NULL
        )
    )";

    PGresult* res = PQexec(db, createBarsTable);
    // Check if the query execution was successful
    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::cerr << "Error creating bars table: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        // Close the database connection
        PQfinish(db);
        // Exit the program with an error code
        return 1;
    }
    PQclear(res);
    return 0;
}



static bool create_db_matches(){
    const char* createTableSQL = R"(
        CREATE TABLE IF NOT EXISTS matches (
            id        SERIAL    PRIMARY KEY,
            user1_id  INTEGER   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            user2_id  INTEGER   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            active    BOOLEAN
        )
    )";

    PGresult* res = PQexec(db, createTableSQL);
    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::cerr << "Error creating matches table: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        PQfinish(db);
        return 1;
    }
    PQclear(res);

    // Try to add constraint only if it doesn't exist
    const char* constraintSQL = R"(
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'matches_user_pair_unique'
            ) THEN
                ALTER TABLE matches
                ADD CONSTRAINT matches_user_pair_unique
                UNIQUE (user1_id, user2_id);
            END IF;
        END$$;
    )";

    res = PQexec(db, constraintSQL);
    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::cerr << "Error adding unique constraint to matches table: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        PQfinish(db);
        return 1;
    }
    PQclear(res);

    return 0;
}


static bool create_db_bar_users(){
    const char* createBarsTable = R"(
        CREATE TABLE IF NOT EXISTS bars_users (
            id         SERIAL    PRIMARY KEY,
            user_id    INTEGER   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            bar_id     INTEGER   NOT NULL REFERENCES bars(id)  ON DELETE CASCADE,
            table_num  INTEGER   NOT NULL,
            is_active  BOOLEAN
        )
    )";

    PGresult* res = PQexec(db, createBarsTable);
    // Check if the query execution was successful
    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::cerr << "Error creating bars_users table: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        // Close the database connection
        PQfinish(db);
        // Exit the program with an error code
        return 1;
    }
    PQclear(res);
    return 0;
}

static bool create_db_users(){
    // SQL query to create the 'users' table if it doesn't already exist
    const char* createUsersTable = R"(
        CREATE TABLE IF NOT EXISTS users (
            id                      SERIAL          PRIMARY KEY,
            name                    TEXT            NOT NULL,
            email                   TEXT            UNIQUE,
            nickname                TEXT            NOT NULL,
            sex                     TEXT            NOT NULL,
            birthday                DATE            NOT NULL,
            password_salt           TEXT            NOT NULL,
            password_hash           TEXT            NOT NULL,
            gender                  TEXT,
            preference              TEXT            NOT NULL,
            photo                   BYTEA,
            bio                     TEXT            NOT NULL,
            role                    VARCHAR,
            reviewed                BOOLEAN         NOT NULL DEFAULT FALSE,
            show_age                BOOLEAN         NOT NULL DEFAULT FALSE,
            show_table_num          BOOLEAN         NOT NULL DEFAULT FALSE,
            show_only_after_match   BOOLEAN         NOT NULL DEFAULT FALSE,
            min_age                 INTEGER         NOT NULL DEFAULT 18,
            max_age                 INTEGER         NOT NULL DEFAULT 70,
            online                  BOOLEAN         NOT NULL DEFAULT FALSE,
            theme                   TEXT            NOT NULL DEFAULT 'dark',
            expo_push_token         TEXT            
        )
    )";

    PGresult* res = PQexec(db, createUsersTable);
    // Check if the query execution was successful
    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::cerr << "Error creating users table: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        // Close the database connection
        PQfinish(db);
        // Exit the program with an error code
        return 1;
    }
    PQclear(res);
    return 0;
}


static bool create_db_messages(){
    // SQL query to create the 'messages' table if it doesn't already exist
    const char* createMessagesTable = R"(
        CREATE TABLE IF NOT EXISTS messages (
            id SERIAL PRIMARY KEY,              -- Unique ID for each message (auto-incremented)
            user_from INT REFERENCES users(id),  -- ID of the user who sent the message
            user_to INT REFERENCES users(id),    -- ID of the user who received the message
            hasBeenRead BOOLEAN DEFAULT FALSE,  -- Flag to indicate if the message has been read
            message TEXT NOT NULL               -- The content of the message (required)
        )
    )";

    PGresult* res = PQexec(db, createMessagesTable);
    // Check if the query execution was successful
    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::cerr << "Error creating messages table: " << PQerrorMessage(db) << std::endl;
        PQclear(res);
        // Close the database connection
        PQfinish(db);
        // Exit the program with an error code
        return 1;
    }
    PQclear(res);
    return 0;
}


// Initialize the database and create tables if they don't exist
bool initDatabase() {
    if (load_env()) return 1; // Will load .env file which contains all neccessary information for Postgress connection
    const char* dbname = getenv("DB_NAME"); 
    const char* user = getenv("DB_USER");
    const char* password = getenv("DB_PASS");
    const char* host = getenv("DB_HOST");
    const char* port = getenv("DB_PORT");

    string conninfo = string("dbname=") + dbname + 
                       " user=" + user +
                       " password=" + password +
                       " host=" + host +
                       " port=" + port;

    conn = PQconnectdb(conninfo.c_str()); // Connect to database
    if (PQstatus(conn) != CONNECTION_OK) {
        cerr << "DB connection failed: " << PQerrorMessage(conn) << endl;
        PQfinish(conn);
        return 1;
    }
    std::cout << "Connected to PostgreSQL successfully!" << std::endl;

    db = conn; // Save descriptor on the database

    if(create_db_bars()) return 1;
    if(create_db_users()) return 1;
    if(create_db_messages()) return 1;
    if(create_db_bar_users()) return 1;
    if(create_db_matches()) return 1;


    return 0;
}


// Get the last user ID from the database
int getLastUserId(PGconn* conn) {
    // SQL query to get the maximum user ID from the 'users' table
    const char* getMaxIdSQL = "SELECT MAX(id) FROM users";

    // Execute the SQL query
    PGresult* res = PQexec(conn, getMaxIdSQL);

    // Check if the query execution was successful
    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        // Print an error message if the query failed
        std::cerr << "Error executing query: " << PQerrorMessage(conn) << std::endl;

        // Clean up the result object
        PQclear(res);

        // Return -1 to indicate an error
        return -1;
    }

    // Variable to store the last user ID
    int lastId = 0;

    // Check if the query returned any rows
    if (PQntuples(res) > 0) {
        // Get the value from the first row and first column
        std::string value = PQgetvalue(res, 0, 0);

        // Check if the value is not empty
        if (!value.empty()) {
            try {
                // Convert the string value to an integer
                lastId = std::stoi(value);
            } catch (const std::invalid_argument& e) {
                // Handle the case where the value cannot be converted to an integer
                std::cerr << "Error: Invalid argument in stoi: " << e.what() << std::endl;
            } catch (const std::out_of_range& e) {
                // Handle the case where the value is out of the range of an integer
                std::cerr << "Error: Out of range in stoi: " << e.what() << std::endl;
            }
        }
    }

    // Clean up the result object
    PQclear(res);

    // Return the last user ID (or 0 if no users exist)
    return lastId;
}