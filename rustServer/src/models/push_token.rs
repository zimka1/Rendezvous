use serde::Deserialize;

#[derive(Deserialize)]
pub struct SavePushTokenRequest {
    pub push_token: String,
}
