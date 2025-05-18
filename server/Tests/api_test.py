import pytest
import requests
import os
import copy


BASE_URL = "http://147.175.163.19:8080"

@pytest.fixture(scope="session")
def user_payload():
    """
    Static user data used for registration and login tests.
    Safe to share across all tests.
    """
    return {
        "name": "Alice",
        "email": "a10@example.com",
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
    """
    Registers, verifies, and logs in the user.
    Used as base authentication for all tests.
    Kept at session level to avoid repeated API calls.
    """
    # Register the user
    r = requests.post(f"{BASE_URL}/register", json=user_payload)
    if r.status_code not in [200, 409]:
        pytest.fail("Failed to register user")

    # Try login even if registration returns 409
    r = requests.post(f"{BASE_URL}/login", json={
        "email": user_payload["email"],
        "password": user_payload["password"]
    })
    if r.status_code == 403:
        # Extract user_id from response and verify the user
        data = r.json()
        user_id = data["user_id"]
        verify = requests.post(f"{BASE_URL}/admin/verify_user", json={"id": user_id})
        assert verify.status_code == 200, f"User verification failed: {verify.text}"

        # Try login again after verification
        r = requests.post(f"{BASE_URL}/login", json={
            "email": user_payload["email"],
            "password": user_payload["password"]
        })

    assert r.status_code == 200, f"Login after verification failed: {r.status_code} {r.text}"
    data = r.json()
    return {
        "token": data["token"],
        "user_id": data["user_id"]
    }


@pytest.fixture(scope="session")
def test_image_path():
    """
    Absolute path to a test photo for upload tests.
    File content doesn't change between tests.
    """
    return os.path.join(os.path.dirname(__file__), "test_files/test_photo.png")


@pytest.fixture
def settings_payload():
    """
    Standard payload used for settings update and verification.
    """
    return {
        "show_age": True,
        "show_table_num": False,
        "show_only_after_match": True,
        "min_age": 25,
        "max_age": 35,
        "preference": "male",
        "theme": "dark"
    }

@pytest.fixture
def update_user_payload():
    """
    Payload for updating user information.
    """
    return {
        "name": "Alice Updated",
        "nickname": "a_updated",
        "birthday": "1993-03-03",
        "bio": "Updated bio"
    }

@pytest.fixture
def bar_payload():
    """
    Bar assignment payload.
    """
    return {
        "bar_id": 1,
        "table_num": 9
    }

@pytest.fixture
def unmatched_payload(auth_data):
    """
    Payload for /get_unmatched_user_info with empty seen list.
    Depends on user ID from auth_data.
    """
    return {
        "uid": auth_data["user_id"],
        "uids_seen": [],
        "bar_id": 1
    }

@pytest.fixture
def unmatched_payload_with_seen(auth_data):
    """
    Payload for /get_unmatched_user_info with fake seen user IDs.
    """
    return {
        "uid": auth_data["user_id"],
        "uids_seen": [999999, 888888],
        "bar_id": 1
    }


# === Tests ===


class TestRegister:
    # Test that a user can successfully register with valid payload
    def test_register(self, user_payload):
        r = requests.post(f"{BASE_URL}/register", json=user_payload)
        assert r.status_code == 200, "Expected 200 OK on register"
        data = r.json()
        assert "user_id" in data, "'user_id' not found in response"
        assert "token" in data, "'token' not found in response"
        print(f"User {data['user_id']} registered successfully")

    # Test that registration fails when each required field is missing
    @pytest.mark.parametrize("missing_field", [
        "name", "email", "password", "nickname", "sex", "birthday", "preference", "bio"
    ])
    def test_register_missing_field(self, user_payload, missing_field):
        payload = copy.deepcopy(user_payload)
        del payload[missing_field]

        r = requests.post(f"{BASE_URL}/register", json=payload)
        assert r.status_code == 400, f"Expected 400 when missing field '{missing_field}'"
        print(f"Missing field '{missing_field}' correctly rejected")

    # Test that registering twice with the same email is not allowed (should return 409 Conflict)
    def test_register_duplicate_email(self, user_payload):
        # First registration
        r1 = requests.post(f"{BASE_URL}/register", json=user_payload)
        assert r1.status_code in [200, 409], "First registration should succeed or conflict if already exists"

        # Second registration with same email
        r2 = requests.post(f"{BASE_URL}/register", json=user_payload)
        assert r2.status_code == 409, "Expected 409 Conflict on duplicate email"
        print("Duplicate email correctly rejected")

    # Test that registration fails if the request body is completely empty
    def test_register_empty_body(self):
        r = requests.post(f"{BASE_URL}/register", json={})
        assert r.status_code == 400, "Expected 400 for empty request body"
        print("Empty registration request rejected")



class TestLogin:
    # Test successful login with correct email and password
    def test_login_success(self, user_payload):
        # Attempt registration (optional — backend may return 409 if already registered)
        requests.post(f"{BASE_URL}/register", json=user_payload)

        # Manually verify user before login
        verify = requests.post(f"{BASE_URL}/admin/verify_user", json={"id": 1})  # placeholder, must resolve real ID
        # But we don't know user_id yet! So instead:
        # Try login just to extract user_id
        r_pre = requests.post(f"{BASE_URL}/login", json={
            "email": user_payload["email"],
            "password": user_payload["password"]
        })

        if r_pre.status_code == 403:
            user_id = r_pre.json()["user_id"]
            verify = requests.post(f"{BASE_URL}/admin/verify_user", json={"id": user_id})
            assert verify.status_code == 200, f"User verification failed: {verify.text}"

        # Now login should succeed
        r = requests.post(f"{BASE_URL}/login", json={
            "email": user_payload["email"],
            "password": user_payload["password"]
        })
        assert r.status_code == 200, "Expected 200 OK on successful login"
        data = r.json()
        assert "user_id" in data, "'user_id' missing in response"
        assert "token" in data, "'token' missing in response"
        print(f"User {data['user_id']} logged in successfully")


    # Test login attempt with an email that does not exist in the system
    def test_login_wrong_email(self, user_payload):
        r = requests.post(f"{BASE_URL}/login", json={
            "email": "nonexistent@example.com",
            "password": user_payload["password"]
        })
        assert r.status_code == 401, "Expected 401 for wrong email"
        print("Login with wrong email correctly failed")

    # Test login attempt with an incorrect password for a valid email
    def test_login_wrong_password(self, user_payload):
        r = requests.post(f"{BASE_URL}/login", json={
            "email": user_payload["email"],
            "password": "wrongpassword"
        })
        assert r.status_code == 401, "Expected 401 for wrong password"
        print("Login with wrong password correctly failed")

    # Test login attempt without providing a JSON payload (no body)
    def test_login_no_payload(self):
        r = requests.post(f"{BASE_URL}/login")
        assert r.status_code == 400, "Expected 400 for missing payload"
        print("Login with no payload failed as expected")

    # Test login attempt with missing password field in the payload
    def test_login_missing_password(self, user_payload):
        r = requests.post(f"{BASE_URL}/login", json={"email": user_payload["email"]})
        assert r.status_code == 400, "Expected 400 for missing password"
        print("Login with missing password failed as expected")


class TestSettings:
    # Test successful update of user settings with valid data and authorization token
    def test_update_settings(self, auth_data, settings_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.put(f"{BASE_URL}/update_settings", json=settings_payload, headers=headers)
        assert r.status_code == 200, "Expected 200 on update_settings"
        print("Settings updated successfully")

    # Test that updating user settings with the same payload twice behaves consistently (idempotent operation)
    def test_update_settings_idempotent(self, auth_data, settings_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}

        # Apply settings twice
        r1 = requests.put(f"{BASE_URL}/update_settings", json=settings_payload, headers=headers)
        assert r1.status_code == 200, "First update_settings failed"

        r2 = requests.put(f"{BASE_URL}/update_settings", json=settings_payload, headers=headers)
        assert r2.status_code == 200, "Second (repeated) update_settings failed"

        print("Idempotent update_settings passed")

    # Test retrieving current user settings and validating returned values
    def test_get_settings(self, auth_data, settings_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.get(f"{BASE_URL}/get_settings", headers=headers)
        assert r.status_code == 200, "Expected 200 on get_settings"
        data = r.json()
        for key in settings_payload:
            assert data[key] == settings_payload[key], f"{key} mismatch: expected {settings_payload[key]}, got {data[key]}"
        print("Settings fetched and verified successfully")
    
    # Test update attempt with invalid data types (e.g. string instead of boolean/int)
    def test_update_settings_invalid_data(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        bad_payload = {
            "show_age": "yes",          # should be a boolean
            "min_age": "twenty",        # should be an integer
            "theme": 123                # should be a string
        }
        r = requests.put(f"{BASE_URL}/update_settings", json=bad_payload, headers=headers)
        assert r.status_code == 400, "Expected 400 for invalid update_settings"
        print("Invalid settings data was rejected")

    # Test various invalid combinations of min_age and max_age to ensure the server
    # correctly rejects out-of-range or logically incorrect values.
    # Includes:
        # - Negative min_age
        # - min_age greater than max_age
        # - Unreasonably high max_age
        # - Non-integer min_age
    @pytest.mark.parametrize(
        "min_age,max_age,expected_status",
        [
            (-1, 30, 400),       # min_age negative
            (18, 17, 400),       # min_age > max_age
            (18, 9999, 400),     # absurd max_age
            ("young", 30, 400),  # non-integer
        ]
    )
    def test_update_settings_invalid_age(self, auth_data, min_age, max_age, expected_status):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        payload = {
            "show_age": True,
            "show_table_num": False,
            "show_only_after_match": True,
            "min_age": min_age,
            "max_age": max_age,
            "preference": "male",
            "theme": "dark"
        }
        r = requests.put(f"{BASE_URL}/update_settings", json=payload, headers=headers)
        assert r.status_code == expected_status, f"Expected {expected_status} for min_age={min_age}, max_age={max_age}"

    # Test update attempt without providing an authorization token
    def test_update_settings_missing_token(self, settings_payload):
        r = requests.put(f"{BASE_URL}/update_settings", json=settings_payload)
        assert r.status_code == 401, "Expected 401 for missing token"
        print("Unauthorized update rejected without token")


class TestUser:
    # Test successful update of user information with a valid payload and token
    def test_update_user(self, auth_data, update_user_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.put(f"{BASE_URL}/update_user", json=update_user_payload, headers=headers)
        assert r.status_code == 200, "Expected 200 on update_user"
        print("User updated successfully")

    # Test that updating user information twice with the same payload works consistently (idempotent behavior)
    def test_update_user_idempotent(self, auth_data, update_user_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}

        # First update
        r1 = requests.put(f"{BASE_URL}/update_user", json=update_user_payload, headers=headers)
        assert r1.status_code == 200, "First update_user failed"

        # Second update with the same payload
        r2 = requests.put(f"{BASE_URL}/update_user", json=update_user_payload, headers=headers)
        assert r2.status_code == 200, "Second (repeated) update_user failed"

        print("Idempotent update_user passed")

    # Test retrieval of user information and verification of updated fields
    def test_get_user(self, auth_data, update_user_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        user_id = auth_data["user_id"]
        r = requests.get(f"{BASE_URL}/get_user?id={user_id}", headers=headers)
        assert r.status_code == 200, "Expected 200 on get_user"
        data = r.json()
        for key in update_user_payload:
            assert data[key] == update_user_payload[key], f"{key} mismatch: expected {update_user_payload[key]}, got {data[key]}"
        print("User data fetched and verified successfully")


    # Test edge cases for GET /get_user endpoint with different user_id values:
    # - None: simulates a missing ID parameter
    # - 9999999: simulates a user ID that does not exist in the database
    # - "abc": simulates an invalid format for the ID (non-integer), which should cause server error
    @pytest.mark.parametrize(
        "user_id,expected_status",
        [
            (None, 400),       # Missing ID in query
            (9999999, 404),    # Non-existent user
            ("abc", 500),      # Invalid ID format (will trigger server-side parsing error)
        ]
    )
    def test_get_user_edge_cases(self, auth_data, user_id, expected_status):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        
        if user_id is None:
            r = requests.get(f"{BASE_URL}/get_user", headers=headers)
        else:
            r = requests.get(f"{BASE_URL}/get_user?id={user_id}", headers=headers)
        
        assert r.status_code == expected_status, f"Expected {expected_status} for user_id={user_id}"

    # Test update of user info with an empty JSON body (should still be accepted)
    def test_update_user_empty_payload(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.put(f"{BASE_URL}/update_user", json={}, headers=headers)
        assert r.status_code == 200, "Expected 200 on empty update_user payload"
        print("Empty update_user payload handled")

    # Test access to user data using an invalid authorization token
    def test_get_user_invalid_token(self, auth_data):
        headers = {"Authorization": "Bearer invalid.token"}
        user_id = auth_data["user_id"]
        r = requests.get(f"{BASE_URL}/get_user?id={user_id}", headers=headers)
        assert r.status_code == 401, "Expected 401 for invalid token"
        print("Invalid token rejected on get_user")


class TestBar:
    # Test adding a user to a bar with valid bar_id and table_num
    def test_add_user_to_bar(self, auth_data, bar_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/add_user_to_bar", json=bar_payload, headers=headers)
        assert r.status_code == 200, "Expected 200 on add_user_to_bar"
        data = r.json()
        assert data["status"] == "success", "Expected 'success' status"
        assert int(data["bar_id"]) == bar_payload["bar_id"], "Bar ID mismatch"
        print("User added to bar successfully")

    # Test checking if the user is currently assigned to a bar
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

    # Test successful removal of a user from a bar
    def test_delete_user_from_bar(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.delete(f"{BASE_URL}/delete_user_from_bar", json={}, headers=headers)
        assert r.status_code == 200, "Expected 200 on delete_user_from_bar"
        data = r.json()
        assert data["status"] == "success", "Expected 'success' status"
        print("User removed from bar successfully")

    # Test that deleting a user from a bar twice behaves as expected:
    def test_delete_user_from_bar_idempotent(self, auth_data, bar_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}

        # Add user to bar
        requests.post(f"{BASE_URL}/add_user_to_bar", json=bar_payload, headers=headers)

        # First delete
        r1 = requests.delete(f"{BASE_URL}/delete_user_from_bar", json={}, headers=headers)
        assert r1.status_code == 200, "First delete_user_from_bar failed"

        # Second delete — should fail with 404 but not crash
        r2 = requests.delete(f"{BASE_URL}/delete_user_from_bar", json={}, headers=headers)
        assert r2.status_code == 404, "Second delete_user_from_bar should return 404"

        print("Repeated delete handled as expected")

    # Test failure when trying to add a user to a bar without required fields
    def test_add_user_to_bar_missing_fields(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/add_user_to_bar", json={}, headers=headers)
        assert r.status_code == 400, "Expected 400 for missing fields"
        print("Bar join failed due to missing fields")

    # Test behavior of deleting a user from a bar twice — second attempt should fail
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
    # Test successful photo upload with a valid image and authorization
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

    # Test retrieving the uploaded photo using the correct user ID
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

    # Test edge cases for GET /get_photo endpoint with different user_id values:
    # - None: simulates a missing ID parameter
    # - 9999999: simulates a non-existent user ID in the database
    @pytest.mark.parametrize(
        "user_id,expected_status",
        [
            (None, 400),       # Missing ID
            (9999999, 404),    # Non-existent ID
        ]
    )
    def test_get_photo_edge_cases(self, auth_data, user_id, expected_status):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        if user_id is None:
            r = requests.get(f"{BASE_URL}/get_photo", headers=headers)
        else:
            r = requests.get(f"{BASE_URL}/get_photo?id={user_id}", headers=headers)
        assert r.status_code == expected_status, f"Expected {expected_status} for user_id={user_id}"


    # Test photo upload without providing any file (should fail)
    def test_post_photo_missing_file(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        files = {}
        r = requests.post(f"{BASE_URL}/post_photo", headers=headers, files=files)
        assert r.status_code == 400, "Expected 400 for missing file"
        print("Upload rejected without file")

    # Test photo retrieval attempt without specifying a user ID
    def test_get_photo_missing_id(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.get(f"{BASE_URL}/get_photo", headers=headers)
        assert r.status_code == 400, "Expected 400 for missing id"
        print("Get photo without id failed")

    # Test photo retrieval with a user ID that does not exist in the database
    def test_get_photo_invalid_id(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.get(f"{BASE_URL}/get_photo?id=9999999", headers=headers)
        assert r.status_code == 404, "Expected 404 for nonexistent photo"
        print("Get photo with nonexistent ID failed as expected")


class TestGetUnmatchedUser:
    # Test successful retrieval of an unmatched user with valid token and empty seen list
    def test_get_unmatched_user(self, auth_data, unmatched_payload):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/get_unmatched_user_info", json=unmatched_payload, headers=headers)
        assert r.status_code == 200, f"Expected 200 OK, got {r.status_code}"
        data = r.json()
        assert "id" in data or "user_id" in data, "Missing user data in response"
        print("Successfully fetched unmatched user")

    # Test successful retrieval with a list of already seen user IDs
    def test_get_unmatched_user_with_seen(self, auth_data, unmatched_payload_with_seen):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/get_unmatched_user_info", json=unmatched_payload_with_seen, headers=headers)
        assert r.status_code == 200, f"Expected 200 OK, got {r.status_code}"
        print("Request with seen IDs completed")

    # Test access to the endpoint without providing a token (unauthorized)
    def test_get_unmatched_user_no_token(self, unmatched_payload):
        r = requests.post(f"{BASE_URL}/get_unmatched_user_info", json=unmatched_payload)
        assert r.status_code == 401, "Expected 401 Unauthorized for missing token"
        print("Unauthorized access blocked")

    # Test sending invalid types in the payload (e.g. string instead of int)
    def test_get_unmatched_user_invalid_payload(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        bad_payload = {
            "uid": "not_int",                   # Should be an int
            "uids_seen": "should_be_list",      # Should be a list of ints
            "bar_id": "one"                     # Should be an int
        }
        r = requests.post(f"{BASE_URL}/get_unmatched_user_info", json=bad_payload, headers=headers)
        assert r.status_code == 400, "Expected 400 Bad Request for invalid payload types"
        print("Invalid payload format correctly rejected")

    # Test sending an empty payload to the endpoint (missing required fields)
    def test_get_unmatched_user_missing_fields(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}
        r = requests.post(f"{BASE_URL}/get_unmatched_user_info", json={}, headers=headers)
        assert r.status_code == 400, "Expected 400 Bad Request for missing fields"
        print("Missing fields correctly rejected")


class TestUnregister:
    # Test that a user can successfully unregister and that a second attempt fails with 404.
    def test_unregister_once_and_twice(self, auth_data):
        headers = {"Authorization": f"Bearer {auth_data['token']}"}

        # First deletion attempt
        r1 = requests.delete(f"{BASE_URL}/unregister", json={}, headers=headers)
        assert r1.status_code == 200, f"Expected 200 on first unregister, got {r1.status_code}"
        print("User unregistered successfully")

        # Second deletion attempt
        r2 = requests.delete(f"{BASE_URL}/unregister", json={}, headers=headers)
        assert r2.status_code == 404, f"Expected 404 on second unregister, got {r2.status_code}"
        print("Second unregister attempt correctly failed")


    # Test that deleting account with missing token returns 401
    def test_unregister_no_token(self):
        r = requests.delete(f"{BASE_URL}/unregister", json={})
        assert r.status_code == 401, "Expected 401 Unauthorized when no token provided"
        print("Unregister blocked without token")

    # Test that invalid token returns 401 Unauthorized
    def test_unregister_invalid_token(self):
        headers = {"Authorization": "Bearer invalid.token"}
        r = requests.delete(f"{BASE_URL}/unregister", json={}, headers=headers)
        assert r.status_code == 401, "Expected 401 for invalid token"
        print("Invalid token correctly rejected for unregister")
