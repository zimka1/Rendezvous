use reqwest::Client;
use serde_json::json;

pub async fn send_push_notification(
    push_token: &str,
    title: &str,
    body: &str,
) -> Result<(), reqwest::Error> {
    let client = Client::new();
    let payload = json!({
        "to": push_token,
        "title": title,
        "body": body,
    });

    let res = client
        .post("https://exp.host/--/api/v2/push/send")
        .header("Content-Type", "application/json")
        .header("accept", "application/json")
        .header("expo-project-id", "5aba8bc5-63ce-4f1c-930d-47e73f9bf21e")
        .json(&payload)
        .send()
        .await?;

    if res.status().is_success() {
        Ok(())
    } else {
        eprintln!("Push notification failed with status: {}", res.status());
        Ok(())
    }
}
