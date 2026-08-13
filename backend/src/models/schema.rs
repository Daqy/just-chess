// @generated automatically by Diesel CLI.

diesel::table! {
    games (id) {
        id -> Int8,
        belongs_to -> Int8,
        #[max_length = 30]
        state -> Varchar,
        #[max_length = 30]
        result -> Nullable<Varchar>,
        white_team -> Nullable<Int8>,
        black_team -> Nullable<Int8>,
        length_of_game -> Int8,
        increments -> Int8,
        created -> Timestamptz,
    }
}

diesel::table! {
    users (id) {
        id -> Int8,
        #[max_length = 30]
        username -> Varchar,
        email -> Text,
        password_hash -> Text,
        rating -> Int8,
        created -> Timestamptz,
    }
}

diesel::allow_tables_to_appear_in_same_query!(games, users,);
