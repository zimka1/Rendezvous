#ifndef PASSWORDHASH_H
#define PASSWORDHASH_H

#include <openssl/evp.h>
#include <openssl/rand.h>
#include <string>
#include <fstream>
#include <sstream>
#include <vector>

using std::string;
using std::vector;

string toHex(const string& input);
string fromHex(const string& hex);
string pbkdf2_hash(const string& password, const string& salt);
std::pair<string, string> hash_password(const string& password);
bool verify_password(const string& password, const string& salt_hex, const string& hash_hex);


#endif //PASSWORDHASH_H
