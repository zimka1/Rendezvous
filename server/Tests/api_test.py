import requests
import json
import asyncio
import websockets

BASE_URL = "http://147.175.160.33:8080"
WS_URL = "ws://147.175.160.33:8080"

def test_register_and_verify():
    # === Регистрация ===
    payload = {
        "name": "Alice",
        "email": "alice4@example.com",
        "password": "alicepass",
        "nickname": "alice",
        "sex": "F",
        "birthday": "1992-02-02",
        "gender": "female",
        "preference": "male",
        "bio": "Hello world"
    }

    r = requests.post(f"{BASE_URL}/register", json=payload)
    assert r.status_code == 200
    data = r.json()
    user_id = data["user_id"]
    token = data["token"]

    # === Логин ===
    r = requests.post(f"{BASE_URL}/login", json={
        "email": payload["email"],
        "password": payload["password"]
    })
    assert r.status_code == 200
    login_data = r.json()
    assert login_data["user_id"] == user_id

    # === Добавление в бар ===
    headers = {"Authorization": f"Bearer {token}"}
    verify_payload = {
        "uid": user_id,
        "bar_id": 1,
        "table_num": 3
    }

    r = requests.post(f"{BASE_URL}/add_user_to_bar", json=verify_payload, headers=headers)
    assert r.status_code == 200

    # === Верификация через WebSocket ===
    asyncio.run(ws_verify_user(user_id))

async def ws_verify_user(user_id):
    async with websockets.connect(WS_URL) as ws:
        await ws.recv()

        payload = {
            "command": "verify_user",
            "user_id": user_id
        }
        await ws.send(json.dumps(payload))