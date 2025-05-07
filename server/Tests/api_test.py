import pytest
import requests
import os

BASE_URL = "http://172.20.10.8:8080"

# === Fixtures ===

@pytest.fixture(scope="session")
def user_payload():
    return {
        "name": "Alice",
        "email": "a4@example.com",
        "password": "alicepass",
        "nickname": "alice",
        "sex": "F",
        "birthday": "1992-02-02",
        "gender": "female",
        "preference": "male",
        "bio": "Hello world"
    }

@pytest.fixture(scope="session")
def auth_data(user_payload):
    r = requests.post(f"{BASE_URL}/register", json=user_payload)
    if r.status_code not in [200, 409]:
        pytest.fail("Failed to register user")

    r = requests.post(f"{BASE_URL}/login", json={
        "email": user_payload["email"],
        "password": user_payload["password"]
    })
    assert r.status_code == 200, "Login after registration should succeed"
    data = r.json()
    return {
        "token": data["token"],
        "user_id": data["user_id"]
    }

@pytest.fixture(scope="session")
def settings_payload():
    return {
        "show_age": True,
        "show_table_num": False,
        "show_only_after_match": True,
        "min_age": 25,
        "max_age": 35,
        "theme": "dark"
    }

@pytest.fixture
def update_user_payload():
    return {
        "name": "Alice Updated",
        "nickname": "a_updated",
        "birthday": "1993-03-03",
        "bio": "Updated bio"
    }

@pytest.fixture
def bar_payload():
    return {
        "bar_id": 1,
        "table_num": 9
    }

@pytest.fixture
def test_image_path():
    return os.path.join(os.path.dirname(__file__), "test_files/test_photo.png")

# === Tests ===

def test_register(user_payload):
    r = requests.post(f"{BASE_URL}/register", json=user_payload)
    assert r.status_code == 200, "Expected 200 OK on register"
    data = r.json()
    assert "user_id" in data, "'user_id' not found in response"
    assert "token" in data, "'token' not found in response"
    print(f"User {data['user_id']} registered successfully")

class TestLogin:
    def test_login_success(self, user_payload):
        r = requests.post(f"{BASE_URL}/login", json={
            "email": user_payload["email"],
            "password": user_payload["password"]
        })
        assert r.status_code == 200, "Expected 200 OK on successful login"
        data = r.json()
        assert "user_id" in data, "'user_id' missing in response"
        assert "token" in data, "'token' missing in response"
        print(f"User {data['user_id']} logged in successfully")

    def test_login_wrong_email(self, user_payload):
        r = requests.post(f"{BASE_URL}/login", json={
            "email": "nonexistent@example.com",
            "password": user_payload["password"]
        })
        assert r.status_code == 401, "Expected 404 for wrong email"
        print("Login with wrong email correctly failed")

    def test_login_wrong_password(self, user_payload):
        r = requests.post(f"{BASE_URL}/login", json={
            "email": user_payload["email"],
            "password": "wrongpassword"
        })
        assert r.status_code == 401, "Expected 404 for wrong password"
        print("Login with wrong password correctly failed")

    def test_login_no_payload(self):
        r = requests.post(f"{BASE_URL}/login")
        assert r.status_code == 400, "Expected 400 for missing payload"
        print("Login with no payload failed as expected")

    def test_login_missing_password(self, user_payload):
        r = requests.post(f"{BASE_URL}/login", json={"email": user_payload["email"]})
        assert r.status_code == 400, "Expected 400 for missing password"
        print("Login with missing password failed as expected")

class TestSettings:
    def test_update_settings(self, auth_data, settings_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.put(f"{BASE_URL}/update_settings", json=settings_payload, headers=headers)
        assert r.status_code == 200, "Expected 200 on update_settings"
        print("Settings updated successfully")

    def test_get_settings(self, auth_data, settings_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.get(f"{BASE_URL}/get_settings", headers=headers)
        assert r.status_code == 200, "Expected 200 on get_settings"
        data = r.json()
        for key in settings_payload:
            assert data[key] == settings_payload[key], f"{key} mismatch: expected {settings_payload[key]}, got {data[key]}"
        print("Settings fetched and verified successfully")
    
    def test_update_settings_invalid_data(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        bad_payload = {
            "show_age": "yes",
            "min_age": "twenty",
            "theme": 123
        }
        r = requests.put(f"{BASE_URL}/update_settings", json=bad_payload, headers=headers)
        assert r.status_code == 400, "Expected 400 for invalid update_settings"
        print("Invalid settings data was rejected")

    def test_update_settings_missing_token(self, settings_payload):
        r = requests.put(f"{BASE_URL}/update_settings", json=settings_payload)
        assert r.status_code == 401, "Expected 401 for missing token"
        print("Unauthorized update rejected without token")

class TestUser:
    def test_update_user(self, auth_data, update_user_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.put(f"{BASE_URL}/update_user", json=update_user_payload, headers=headers)
        assert r.status_code == 200, "Expected 200 on update_user"
        print("User updated successfully")

    def test_get_user(self, auth_data, update_user_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.get(f"{BASE_URL}/get_user", headers=headers)
        assert r.status_code == 200, "Expected 200 on get_user"
        data = r.json()
        for key in update_user_payload:
            assert data[key] == update_user_payload[key], f"{key} mismatch: expected {update_user_payload[key]}, got {data[key]}"
        print("User data fetched and verified successfully")

    def test_update_user_empty_payload(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.put(f"{BASE_URL}/update_user", json={}, headers=headers)
        assert r.status_code == 200, "Expected 200 on empty update_user payload"
        print("Empty update_user payload handled")

    def test_get_user_invalid_token(self):
        headers = {"Authorization": "Bearer invalid.token"}
        r = requests.get(f"{BASE_URL}/get_user", headers=headers)
        assert r.status_code == 401, "Expected 401 for invalid token"
        print("Invalid token rejected on get_user")

class TestBar:
    def test_add_user_to_bar(self, auth_data, bar_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/add_user_to_bar", json=bar_payload, headers=headers)
        assert r.status_code == 200, "Expected 200 on add_user_to_bar"
        data = r.json()
        assert data["status"] == "success", "Expected 'success' status"
        assert int(data["bar_id"]) == bar_payload["bar_id"], "Bar ID mismatch"
        print("User added to bar successfully")

    def test_check_user_bar(self, auth_data, bar_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/check_user_bars", json={}, headers=headers)
        if r.status_code == 200:
            data = r.json()
            assert data["status"] == "success", "Expected 'success' status"
            assert int(data["bar_id"]) == bar_payload["bar_id"], "Bar ID mismatch"
            print("User is in the bar, location:", data["latitude"], data["longitude"])
        elif r.status_code == 404:
            print("User is not in any bar")
        else:
            pytest.fail(f"Unexpected status: {r.status_code}")

    def test_delete_user_from_bar(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.delete(f"{BASE_URL}/delete_user_from_bar", json={}, headers=headers)
        assert r.status_code == 200, "Expected 200 on delete_user_from_bar"
        data = r.json()
        assert data["status"] == "success", "Expected 'success' status"
        print("User removed from bar successfully")

    def test_add_user_to_bar_missing_fields(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/add_user_to_bar", json={}, headers=headers)
        assert r.status_code == 400, "Expected 400 for missing fields"
        print("Bar join failed due to missing fields")

    def test_delete_user_from_bar_twice(self, auth_data, bar_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/add_user_to_bar", json=bar_payload, headers=headers)
        assert r.status_code == 200, "Initial add to bar failed"
        r1 = requests.delete(f"{BASE_URL}/delete_user_from_bar", json={}, headers=headers)
        assert r1.status_code == 200, "First bar removal failed"
        r2 = requests.delete(f"{BASE_URL}/delete_user_from_bar", json={}, headers=headers)
        assert r2.status_code == 404, "Second bar removal should fail"
        print("Second bar removal correctly failed")

class TestPhoto:
    def test_post_photo(self, auth_data, test_image_path):
        with open(test_image_path, "rb") as f:
            photo_data = f.read()
        files = {
            "photo": ("photo.jpg", photo_data, "image/jpeg")
        }
        headers = {
            "Authorization": f"Bearer {auth_data['token']}"
        }
        r = requests.post(f"{BASE_URL}/post_photo", headers=headers, files=files)
        assert r.status_code == 200, f"Expected 200 on photo upload, got {r.status_code}: {r.text}"
        print("Photo uploaded successfully")

    def test_get_photo(self, auth_data):
        headers = {
            "Authorization": f"Bearer {auth_data['token']}"
        }
        user_id = auth_data["user_id"]
        r = requests.get(f"{BASE_URL}/get_photo?id={user_id}", headers=headers)
        assert r.status_code == 200, "Expected 200 on get_photo"
        assert r.headers["Content-Type"] == "image/jpeg", "Expected image/jpeg content"
        assert len(r.content) > 0, "Photo content is empty"
        print("Photo fetched successfully, size:", len(r.content))

    def test_post_photo_missing_file(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        files = {}
        r = requests.post(f"{BASE_URL}/post_photo", headers=headers, files=files)
        assert r.status_code == 400, "Expected 400 for missing file"
        print("Upload rejected without file")

    def test_get_photo_missing_id(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.get(f"{BASE_URL}/get_photo", headers=headers)
        assert r.status_code == 400, "Expected 400 for missing id"
        print("Get photo without id failed")

    def test_get_photo_invalid_id(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.get(f"{BASE_URL}/get_photo?id=9999999", headers=headers)
        assert r.status_code == 404, "Expected 404 for nonexistent photo"
        print("Get photo with nonexistent ID failed as expected")
