#include "../include/globals.h"
#include "../include/passwordHash.h"


using std::string;
using std::cerr;
using std::endl;


/* Function which will load .env file which contains neccessary data to connect to Postgress */
bool load_env(){
    std::ifstream file("../src/.env");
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
        db,
        selectSQL,
        1,
        nullptr,
        params,
        nullptr,
        nullptr,
        1 // Expect binary result
    );

    if (PQresultStatus(result) != PGRES_TUPLES_OK) {
        string err = PQerrorMessage(db);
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

bool is_user_verified(int user_id) {
    const char* sql = "SELECT reviewed FROM users WHERE id = $1";
    std::string id_str = std::to_string(user_id);
    const char* params[1] = { id_str.c_str() };

    PGresult* res = PQexecParams(db, sql, 1, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(res) != PGRES_TUPLES_OK || PQntuples(res) == 0) {
        PQclear(res);
        throw std::runtime_error("Failed to check verification status");
    }

    std::string reviewed_str = PQgetvalue(res, 0, 0);
    PQclear(res);
    return reviewed_str == "t";
}

std::optional<json> get_user_filters(int user_id){
    json result;
    std::cout << "Getting user filters" << std::endl;
    const char* query = R"(
        SELECT 
            preference,
            max_age,
            min_age
        FROM users 
        WHERE id = $1
    )";
    string user_id_str = std::to_string(user_id);
    const char* params[1] = { user_id_str.c_str() };
    PGresult* res = PQexecParams(
        db,           
        query,        
        1,            
        nullptr,          
        params,          
        nullptr,           
        nullptr,           
        0                
    );
    if (PQresultStatus(res) != PGRES_TUPLES_OK || PQntuples(res) == 0) {
        PQclear(res);
        result["error"] = "User not found or query failed";
        return std::nullopt;
    }

    result["preference"] = PQgetvalue(res, 0, 0);
    try{
        result["max_age"] = std::stoi(PQgetvalue(res, 0, 1));
        result["min_age"] = std::stoi(PQgetvalue(res, 0, 2));
    }
    catch(std::invalid_argument& error){
        cerr << "Invalid argument in stoi" << endl;
    }
    catch(...){
        cerr << "Unknown exception while stoi" << endl;
    }
    std::cout << result.dump(2) << std::endl;
    PQclear(res);
    return result;

}

std::optional<json> get_info_of_unmatched_users(int current_user_id, const std::vector<int>& seen_ids, int bar_id, json user_filters){
    std::cout << "Getting info of user" << std::endl;
    std::ostringstream sql;
    string preference = "all";
    int max_age = 100;
    int min_age = 18;
    try {
        if (user_filters.contains("preference") && !user_filters["preference"].is_null()) {
            preference = user_filters["preference"].get<std::string>();
        }
        if (user_filters.contains("max_age") && !user_filters["max_age"].is_null()) {
            max_age = user_filters["max_age"].get<int>();
        }
        if (user_filters.contains("min_age") && !user_filters["min_age"].is_null()) {
            min_age = user_filters["min_age"].get<int>();
        }
    } catch (const std::exception& e) {
        std::cerr << "Error parsing filters: " << e.what() << std::endl;
    }
    
    sql << "SELECT bu.user_id, bu.table_num "
        << "FROM bars_users bu "
        << "JOIN users u ON bu.user_id = u.id "
        << "WHERE bu.bar_id = $2 "
        << "AND bu.user_id <> $1 "
        << "AND bu.is_active = TRUE "
        << "AND u.reviewed = TRUE "
        << "AND EXTRACT(YEAR FROM AGE(u.birthday)) BETWEEN " << min_age << " AND " << max_age << " ";
    if (preference == "men") {
        sql << "AND u.sex = 'male' ";
    } else if (preference == "women") {
        sql << "AND u.sex = 'female' ";
    }
    if (!seen_ids.empty()) {
        sql << " AND bu.user_id NOT IN (";
        for (size_t i = 0; i < seen_ids.size(); ++i) {
            if (i) sql << ",";
            sql << seen_ids[i];
        }
        sql << ")";
    }
    sql << " AND bu.is_active = TRUE ORDER BY bu.user_id LIMIT 1";
    std::string query = sql.str();
    std::cout << "SQL STRING: " << query << endl;
    std::string uid_str = std::to_string(current_user_id);
    std::string bar_id_str = std::to_string(bar_id);
    const char* params[2] = { uid_str.c_str(), bar_id_str.c_str() };

    PGresult* res = PQexecParams(
        db,
        query.c_str(),
        2,            // one parameter
        nullptr,      // infer param type
        params,
        nullptr,      // default lengths
        nullptr,      // text format
        0             // text results
    );
    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::cerr << "Error querying unmatched user ID: "
                  << PQerrorMessage(db);
        PQclear(res);
        return std::nullopt;
    }

    if (!PQntuples(res)) {
        PQclear(res);
        return std::nullopt;
    }
    try{
        int found_id = std::stoi(PQgetvalue(res, 0, 0));
        return get_user_by_id(found_id);
    }
    catch(std::invalid_argument& error){
        cerr << "Invalid argument in stoi" << endl;
        PQclear(res);
        return std::nullopt;
    }
    catch(...){
        cerr << "Unknown exception while stoi" << endl;
        PQclear(res);
        return std::nullopt;
    }
}


std::optional<std::pair<float, float>> get_bar_location(int bar_id){
    const char* check_query = R"(
        SELECT latitude, longitude FROM bars
        WHERE id = $1
    )";
    std::string bar_id_str = std::to_string(bar_id);
    const char* params[1] = { bar_id_str.c_str() };
    PGresult* res = PQexecParams(
        db,
        check_query,
        1,
        nullptr,
        params,
        nullptr,
        nullptr,
        0
    );
    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::string err = PQerrorMessage(db);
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


std::optional<std::pair<int, int>> check_user_bar(int user_id)
{
    const char* check_query = R"(
        SELECT bar_id, table_num FROM bars_users
        WHERE user_id = $1 AND is_active = TRUE
        ORDER BY id DESC
        LIMIT 1
    )";

    std::string user_id_str = std::to_string(user_id);
    const char* params[1] = { user_id_str.c_str() };

    PGresult* res = PQexecParams(
        db,
        check_query,
        1,
        nullptr,
        params,
        nullptr,
        nullptr,
        0
    );

    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::string err = PQerrorMessage(db);
        PQclear(res);
        return std::nullopt;
    }

    if (PQntuples(res) == 0) {
        PQclear(res);
        return std::nullopt;
    }
    try{
        int found_bar_id = std::stoi(PQgetvalue(res, 0, 0));
        int found_table_num = std::stoi(PQgetvalue(res, 0, 1));
        PQclear(res);
        return std::make_pair(found_bar_id, found_table_num);
    }
    catch(std::invalid_argument& error){
        PQclear(res);
        cerr << "Invalid argument in stoi" << endl;
        return std::nullopt;
    }
    catch(...){
        PQclear(res);
        cerr << "Unknown exception while stoi" << endl;
        return std::nullopt;
    }
    
}

void delete_user_from_bar(int user_id)
{
    const char* del_user = R"(
        UPDATE bars_users SET is_active = FALSE WHERE user_id = $1 AND is_active = TRUE
    )";

    std::string u1 = std::to_string(user_id);
    const char* params[1] = {
        u1.c_str()
    };

    PGresult* res = PQexecParams(
        db,
        del_user,
        1,          
        nullptr,    // let the backend infer param types
        params,
        nullptr,    // default lengths
        nullptr,    // all text
        0           // text results
    );

    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(db);
        PQclear(res);
        throw std::runtime_error("DB error: " + err);
    }
    int affected_rows = 0;
    try{
        affected_rows = std::stoi(PQcmdTuples(res));
    }
    catch(std::invalid_argument& error){
        PQclear(res);
        cerr << "Invalid argument in stoi" << endl;
        throw std::runtime_error("Stoi conversion error");
        return;
    }
    catch(...){
        PQclear(res);
        cerr << "Unknown exception while stoi" << endl;
        throw std::runtime_error("Stoi conversion error");
        return;
    }
    PQclear(res);
    if (affected_rows == 0) throw std::runtime_error("No user found with the given ID");
}



void add_user_to_bar(int user_id, int bar_id, int table_id)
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
        db,
        add_user,
        3,          
        nullptr,    // let the backend infer param types
        params,
        nullptr,    // default lengths
        nullptr,    // all text
        0           // text results
    );

    if (PQresultStatus(res) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(db);
        PQclear(res);
        throw std::runtime_error("DB error: " + err);
    }

    PQclear(res);
}


bool match_users(string& u1, string& u2)
{
    const char* match_users = R"(
        INSERT INTO matches (user1_id, user2_id, active)
        VALUES (
          LEAST($1::int, $2::int),
          GREATEST($1::int, $2::int),
          FALSE
        )
        ON CONFLICT (user1_id, user2_id)
          DO UPDATE SET active = TRUE
        RETURNING active;
    )";
    
    const char* params[2] = {
        u1.c_str(),
        u2.c_str()
    };

    PGresult* res = PQexecParams(
        db,
        match_users,
        2,          
        nullptr,    // let the backend infer param types
        params,
        nullptr,    // default lengths
        nullptr,    // all text
        0           // text results
    );

    if (PQresultStatus(res) != PGRES_TUPLES_OK) {
        std::string err = PQerrorMessage(db);
        std::cout << err << endl;
        PQclear(res);
        throw std::runtime_error("DB failed to execute command");
    }
    bool was_updated = false;
    char* active_value = PQgetvalue(res, 0, 0);
    if (*active_value == 't'){
        was_updated = true;
    }
    PQclear(res);
    std::cout << "The function worked with was_updated = " << was_updated << std::endl;
    return was_updated;
}



std::optional<string> update_photo(int user_id, std::vector<uint8_t> photo_data) {
    const char* paramValues[2];
    paramValues[0] = reinterpret_cast<const char*>(photo_data.data());

    std::string user_id_str = std::to_string(user_id);
    paramValues[1] = user_id_str.c_str();
    int paramLengths[2] = {
        static_cast<int>(photo_data.size()),
        static_cast<int>(user_id_str.size())
    };
    int paramFormats[2] = {1, 0};

    PGresult* result = PQexecParams(
        db,
        "UPDATE users SET photo = $1 WHERE id = $2",
        2,
        nullptr,
        paramValues,
        paramLengths,
        paramFormats,
        0
    );

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(db);
        PQclear(result);
        return err;
    }
    PQclear(result);
    return std::nullopt;

}

std::optional<int> register_user(string& name, string& email, string& nickname, string& sex, string& birthday,
                                 string& password_salt, string& password_hash, string& gender,
                                 string& preference, string& bio) {
    const char* insertSQL = R"(
        INSERT INTO users (name, email, nickname, sex, birthday, password_salt, password_hash, gender, preference, bio, role)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id
    )";

    const string role = "user";
    const char* genderParam = gender.empty() ? nullptr : gender.c_str();

    const char* params[11] = {
            name.c_str(), email.c_str(), nickname.c_str(), sex.c_str(), birthday.c_str(),
            password_salt.c_str(), password_hash.c_str(), genderParam, preference.c_str(), bio.c_str(), role.c_str()
    };

    PGresult* result = PQexecParams(db, insertSQL, 11, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_TUPLES_OK) {
        string err = PQerrorMessage(db);
        if (err.find("duplicate key") != string::npos) {
            if (err.find("email") != string::npos) {
                throw std::runtime_error("Email already registered");
            }
        } else {
            throw std::runtime_error("Error"+ err); 
        }
        PQclear(result);
        return std::nullopt;  
    }
    try{
        int user_id = std::stoi(PQgetvalue(result, 0, 0));
        PQclear(result);
        return user_id;
    }
    catch(...){
        PQclear(result);
        throw std::runtime_error("Error while stoi"); 
        return std::nullopt;
    }
}


bool verify_user_by_id(int user_id, std::string& error_message) {
    const char* sql = "UPDATE users SET reviewed = TRUE WHERE id = $1";
    std::string uid_str = std::to_string(user_id);
    const char* params[1] = { uid_str.c_str() };

    PGresult* result = PQexecParams(db, sql, 1, nullptr, params, nullptr, nullptr, 0);
    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        error_message = PQerrorMessage(db);
        PQclear(result);
        return false;
    }

    int affected = 0;
    try {
        affected = std::stoi(PQcmdTuples(result));
    } catch (...) {
        PQclear(result);
        error_message = "Invalid conversion for affected row count";
        return false;
    }

    PQclear(result);
    if (affected == 0) {
        error_message = "No user found with that ID";
        return false;
    }

    return true;
}



void login(string& email, string& password, int& user_id, std::string& role, std::string& theme) {
    if (email.empty() || password.empty()) {
        throw std::runtime_error("Email and password are required");
    }

    const char* query = "SELECT id, password_salt, password_hash, role, reviewed, theme FROM users WHERE email = $1";
    const char* params[1] = { email.c_str() };

    PGresult* result = PQexecParams(db, query, 1, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_TUPLES_OK) {
        std::string err = PQerrorMessage(db);
        PQclear(result);
        throw std::runtime_error("Database error: " + err);
    }

    if (PQntuples(result) == 0) {
        PQclear(result);
        throw std::runtime_error("Invalid email or password");
    }
    user_id = 0;
    try{
        user_id = std::stoi(PQgetvalue(result, 0, 0));
    }
    catch(...) {
        PQclear(result);
        throw std::runtime_error("Stoi conversion error");
        return;
    }
    string salt_hex = PQgetvalue(result, 0, 1);
    string hash_hex = PQgetvalue(result, 0, 2);
    role = PQgetvalue(result, 0, 3);
    bool reviewed = std::string(PQgetvalue(result, 0, 4)) == "t";
    theme = PQgetvalue(result, 0, 5);
    
    if (!verify_password(password, salt_hex, hash_hex)) {
        PQclear(result);
        throw std::runtime_error("Invalid email or password");
        return;
    }

    if (!reviewed && role == "user") {
        PQclear(result);
        throw std::runtime_error("Your account is awaiting review.");
        return;
    }


    PQclear(result);
}


void delete_user_by_id(int user_id) {
    const char* deleteSQL = R"(
        DELETE FROM users WHERE id = $1
    )";
    std::string uid_str = std::to_string(user_id);
    const char* params[1] = { uid_str.c_str() };

    PGresult* result = PQexecParams(db, deleteSQL, 1, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        std::string err = PQerrorMessage(db);
        PQclear(result);
        throw std::runtime_error(err);
        return;
    }
    int affected_rows = 0;

    try{
        affected_rows = std::stoi(PQcmdTuples(result));
    }
    catch(std::invalid_argument& error){
        PQclear(result);
        cerr << "Invalid argument in stoi" << endl;
        throw std::runtime_error("Stoi conversion error");
        return;
    }
    catch(...){
        PQclear(result);
        cerr << "Unknown exception while stoi" << endl;
        throw std::runtime_error("Stoi conversion error");
        return;
    }

    if (affected_rows == 0) {
        throw std::runtime_error("No user found with the given ID");
        return;  
    }

    PQclear(result);
}


std::optional<json> get_user_settings(int user_id) {
    const char* query = R"(
        SELECT show_age, show_table_num, show_only_after_match, theme, min_age, max_age, preference
        FROM users WHERE id = $1
    )";
    std::string user_id_str = std::to_string(user_id);
    const char* params[1] = { user_id_str.c_str() };

    PGresult* result = PQexecParams(db, query, 1, nullptr, params, nullptr, nullptr, 0);
    if (PQresultStatus(result) != PGRES_TUPLES_OK || PQntuples(result) == 0) {
        PQclear(result);
        return std::nullopt;
    }
    int min_age = 18;
    int max_age = 100;
    try{
        min_age = std::stoi(PQgetvalue(result, 0, 4));
        max_age = std::stoi(PQgetvalue(result, 0, 5));
    }
    catch(...){
        PQclear(result);
        cerr << "Error while conversion from string to integer" << endl;
        return std::nullopt;
    }

    json settings = {
            {"show_age", std::string(PQgetvalue(result, 0, 0)) == "t"},
            {"show_table_num", std::string(PQgetvalue(result, 0, 1)) == "t"},
            {"show_only_after_match", std::string(PQgetvalue(result, 0, 2)) == "t"},
            {"theme", std::string(PQgetvalue(result, 0, 3))},
            {"min_age", min_age},
            {"max_age", max_age},
            {"preference", std::string(PQgetvalue(result, 0, 6))}
    };

    PQclear(result);
    return settings;
}

std::optional<std::string> update_user_settings(int id, bool show_age, bool show_table_num,
                                                bool show_only_after_match,
                                                int min_age, int max_age, const string preference, const string theme) {
    const char* sql = R"(
        UPDATE users SET
            show_age = $1,
            show_table_num = $2,
            show_only_after_match = $3,
            theme = $4,
            min_age = $5,
            max_age = $6,
            preference = $7
        WHERE id = $8
    )";

    std::string id_str = std::to_string(id);
    std::string min_str = std::to_string(min_age);
    std::string max_str = std::to_string(max_age);

    const char* params[8] = {
            show_age ? "true" : "false",
            show_table_num ? "true" : "false",
            show_only_after_match ? "true" : "false",
            theme.c_str(),
            min_str.c_str(),
            max_str.c_str(),
            preference.c_str(),
            id_str.c_str()
    };

    PGresult* result = PQexecParams(db, sql, 8, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        std::cout << "FATAL" << std::endl;
        std::string err = PQerrorMessage(db);
        PQclear(result);
        return err;
    }

    PQclear(result);
    return std::nullopt;
}

std::optional<json> get_user_by_id(int user_id) {
    std::cout << "Getting user by its id" << std::endl;
    const char* query = R"(
        SELECT 
            u.name, u.email, u.nickname, u.sex, u.birthday, 
            u.gender, u.preference, u.bio, b.table_num,
            u.show_table_num, u.show_age
        FROM 
            users u
        LEFT JOIN 
            bars_users b ON u.id = b.user_id
        WHERE 
            u.id = $1
    )";
    std::string user_id_str = std::to_string(user_id);
    const char* params[1] = { user_id_str.c_str() };
    PGresult* result = PQexecParams(db, query, 1, nullptr, params, nullptr, nullptr, 0);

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
            {"bio", PQgetvalue(result, 0, 7)}
    };
    char* show_table = PQgetvalue(result, 0, 9);
    if(*show_table == 't'){
        try{
            int table_num = std::stoi(PQgetvalue(result, 0, 8));
            user["table_num"] = table_num;
        }
        catch(...){
            cerr << "Error while converting table_num" << endl;
        }
    }
    char* show_age = PQgetvalue(result, 0, 10);
    if(*show_age == 't'){
        user["age"] = age;
    }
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

    PGresult* result = PQexecParams(db, sql, 5, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        error_message = PQerrorMessage(db);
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

    PGresult* result = PQexecParams(db, sql, 2, nullptr, params, nullptr, nullptr, 0);

    if (PQresultStatus(result) != PGRES_COMMAND_OK) {
        error_message = PQerrorMessage(db);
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
            email                   TEXT            UNIQUE NOT NULL,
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
            reviewed                BOOLEAN,
            show_age                BOOLEAN         NOT NULL DEFAULT FALSE,
            show_table_num          BOOLEAN         NOT NULL DEFAULT FALSE,
            show_only_after_match   BOOLEAN         NOT NULL DEFAULT FALSE,
            min_age                 INTEGER         NOT NULL DEFAULT 18 CHECK (min_age >= 18 AND min_age <= 100),
            max_age                 INTEGER         NOT NULL DEFAULT 70 CHECK (max_age >= 18 AND max_age <= 100),
            online                  BOOLEAN         NOT NULL DEFAULT FALSE,
            theme                   TEXT            NOT NULL DEFAULT 'dark',
            expo_push_token         TEXT,
            CONSTRAINT age_range_check CHECK (min_age <= max_age)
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
            id SERIAL PRIMARY KEY,              
            user_from INT REFERENCES users(id) ON DELETE CASCADE,  
            user_to INT REFERENCES users(id) ON DELETE CASCADE,    
            hasBeenRead BOOLEAN DEFAULT FALSE,  
            message TEXT NOT NULL,
            timestamp TIMESTAMPTZ DEFAULT NOW()               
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
    PGconn* conn = nullptr;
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