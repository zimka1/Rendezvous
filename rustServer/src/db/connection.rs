use dotenvy;
use once_cell::sync::OnceCell;
use std::env;
use tokio_postgres::{Client, NoTls};

pub static DB: OnceCell<Client> = OnceCell::new();

pub async fn init_db() -> Result<(), tokio_postgres::Error> {
    // Загрузка переменных окружения
    dotenvy::dotenv().ok();

    let dbname = env::var("DB_NAME").expect("DB_NAME must be set");
    let user = env::var("DB_USER").expect("DB_USER must be set");
    let password = env::var("DB_PASS").expect("DB_PASS must be set");
    let host = env::var("DB_HOST").expect("DB_HOST must be set");
    let port = env::var("DB_PORT").expect("DB_PORT must be set");

    let conn_str = format!(
        "host={} port={} user={} password={} dbname={}",
        host, port, user, password, dbname
    );

    // Подключение к PostgreSQL
    let (client, connection) = tokio_postgres::connect(&conn_str, NoTls).await?;

    // Запуск соединения в фоне
    tokio::spawn(async move {
        if let Err(e) = connection.await {
            eprintln!("Postgres connection error: {}", e);
        }
    });

    println!("Connected to PostgreSQL!");

    // Сохраняем клиент глобально
    DB.set(client).expect("Failed to set DB client");

    Ok(())
}

pub fn get_db_client() -> &'static Client {
    DB.get().expect("Database not initialized")
}
