import requests

BASE_URL = "http://147.175.163.106:8080"

user_data = [
    {
        "name": "testik",
        "email": "t",
        "password": "t",
        "nickname": "test1",
        "sex": "male",
        "birthday": "1992-02-02",
        "preference": "women",
        "bio": "Hello from test 1"
    },
    {
        "name": "testus",
        "email": "tt",
        "password": "t",
        "nickname": "test2",
        "sex": "female",
        "birthday": "1989-05-15",
        "preference": "men",
        "bio": "Hello from test 2"
    },
    {
        "name": "waiter",
        "email": "w",
        "password": "w",
        "nickname": "waiterrr",
        "sex": "male",
        "birthday": "1995-07-23",
        "preference": "women",
        "bio": "Hello from waiter"
    },
    {
        "name": "testa",
        "email": "a",
        "password": "a",
        "nickname": "test3",
        "sex": "female",
        "birthday": "1987-10-11",
        "preference": "men",
        "bio": "Hello from test 3"
    },
    {
        "name": "testb",
        "email": "b",
        "password": "b",
        "nickname": "test4",
        "sex": "male",
        "birthday": "1990-06-22",
        "preference": "women",
        "bio": "Hello from test 4"
    },
    {
        "name": "testc",
        "email": "c",
        "password": "c",
        "nickname": "test5",
        "sex": "female",
        "birthday": "1992-08-15",
        "preference": "men",
        "bio": "Hello from test 5"
    }
]

def test_register(user_payload):
    r = requests.post(f"{BASE_URL}/register", json=user_payload)
    if r.status_code == 200:
        data = r.json()
        user_id = data.get("user_id")
        token = data.get("token")
        if user_id and token:
            print(f"User {user_id} registered successfully with token {token}")
        else:
            print("Error: 'user_id' or 'token' not found in the response")
    else:
        print(f"Failed to register user {user_payload['name']}. Status code: {r.status_code}")

def load_test_data():
    for user in user_data:
        print(f"Registering user: {user['name']}...")
        test_register(user)

if __name__ == "__main__":
    load_test_data()
