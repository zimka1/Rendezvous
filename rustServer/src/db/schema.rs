use super::connection::get_db_client;
use tokio_postgres::Error;

pub async fn create_tables() -> Result<(), Error> {
    create_bars_table().await?;
    create_users_table().await?;
    create_messages_table().await?;
    create_bar_users_table().await?;
    create_matches_table().await?;
    Ok(())
}

async fn create_bars_table() -> Result<(), Error> {
    let client = get_db_client();
    let query = r#"
        CREATE TABLE IF NOT EXISTS bars (
            id         SERIAL   PRIMARY KEY,
            name       TEXT     NOT NULL,
            latitude   REAL     NOT NULL,
            longitude  REAL     NOT NULL,
            address    TEXT     NOT NULL
        )
    "#;
    client.execute(query, &[]).await?;
    Ok(())
}

async fn create_users_table() -> Result<(), Error> {
    let client = get_db_client();
    let query = r#"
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
    "#;
    client.execute(query, &[]).await?;
    Ok(())
}

async fn create_messages_table() -> Result<(), Error> {
    let client = get_db_client();
    let query = r#"
        CREATE TABLE IF NOT EXISTS messages (
            id SERIAL PRIMARY KEY,
            user_from INT REFERENCES users(id) ON DELETE CASCADE,
            user_to INT REFERENCES users(id) ON DELETE CASCADE,
            hasBeenRead BOOLEAN DEFAULT FALSE,
            message TEXT NOT NULL,
            timestamp TIMESTAMPTZ DEFAULT NOW()
        )
    "#;
    client.execute(query, &[]).await?;
    Ok(())
}

async fn create_bar_users_table() -> Result<(), Error> {
    let client = get_db_client();
    let query = r#"
        CREATE TABLE IF NOT EXISTS bars_users (
            id         SERIAL    PRIMARY KEY,
            user_id    INTEGER   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            bar_id     INTEGER   NOT NULL REFERENCES bars(id)  ON DELETE CASCADE,
            table_num  INTEGER   NOT NULL,
            is_active  BOOLEAN
        )
    "#;
    client.execute(query, &[]).await?;
    Ok(())
}

async fn create_matches_table() -> Result<(), Error> {
    let client = get_db_client();
    let create_table = r#"
        CREATE TABLE IF NOT EXISTS matches (
            id        SERIAL    PRIMARY KEY,
            user1_id  INTEGER   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            user2_id  INTEGER   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            active    BOOLEAN
        )
    "#;
    client.execute(create_table, &[]).await?;

    let constraint = r#"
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
    "#;
    client.execute(constraint, &[]).await?;

    Ok(())
}
