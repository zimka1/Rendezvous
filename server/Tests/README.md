# API Test Documentation

## Overview

This repository contains automated tests for various REST APIs developed for managing user interactions, including registration, login, user settings, bar interactions, photo management, unmatched user retrieval, and account deletion.

### Contributors

* **Aliaksei Zimnitski** (Slovak University of Technology)
* **Timofei Kuzin** (Slovak University of Technology)

## Covered APIs

### 1. User Registration API (`/register`)

* **Features**: Valid registration, field validation, email uniqueness.
* **Tests**: Successful registration, missing fields (400), duplicate email (409), empty request body (400).

### 2. User Login API (`/login`)

* **Features**: User authentication, credential validation.
* **Tests**: Successful login (200), incorrect email/password (401), missing payload or fields (400).

### 3. User Settings API (`/update_settings`, `/get_settings`)

* **Features**: Update/retrieve settings, data validation.
* **Tests**: Successful updates (200), invalid data types (400), logical validation failures (400), unauthorized access (401).

### 4. User Information API (`/update_user`, `/get_user`)

* **Features**: Update and retrieval of user details.
* **Tests**: Successful updates/retrieval (200), handling invalid user IDs (400, 404, 500), unauthorized access (401).

### 5. Bar API (`/add_user_to_bar`, `/check_user_bars`, `/delete_user_from_bar`)

* **Features**: User bar assignment and management.
* **Tests**: Successful operations (200), repeated deletion handling (200, 404), incomplete data rejection (400).

### 6. Photo API (`/post_photo`, `/get_photo`)

* **Features**: Upload/retrieve user photos.
* **Tests**: Successful upload/retrieval (200), handling invalid/missing data (400, 404).

### 7. Unmatched User API (`/get_unmatched_user_info`)

* **Features**: Retrieve unmatched user profiles.
* **Tests**: Successful retrieval (200), handling previously seen IDs (200), unauthorized access (401), invalid payload data (400).

### 8. Unregister API (`/unregister`)

* **Features**: Account deletion.
* **Tests**: Successful deletion (200), handling repeated deletion (404), unauthorized access (401).

## Execute tests examples:

1. Execute all tests:

```bash
pytest server/tests/api_test.py
```

2. Execute only one class of tests:
```bash
pytest server/tests/api_test.py::TestLogin
```

3. Execute only one test in class:
```bash
pytest server/tests/api_test.py::TestLogin::test_login_success
```

## Test Environment

* Python with pytest
* Requests library
