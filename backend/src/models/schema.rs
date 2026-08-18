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
        #[max_length = 30]
        turn -> Varchar,
        length_of_game -> Int8,
        increments -> Int8,
        created -> Timestamptz,
    }
}

diesel::table! {
    moves (id) {
        id -> Int8,
        belongs_to -> Int8,
        #[sql_name = "move"]
        #[max_length = 30]
        move_ -> Varchar,
        moved -> Timestamptz,
    }
}

diesel::table! {
    pieces (id) {
        id -> Int8,
        belongs_to -> Int8,
        #[max_length = 30]
        position -> Varchar,
        #[max_length = 30]
        state -> Varchar,
        #[max_length = 30]
        team -> Varchar,
        #[sql_name = "type"]
        #[max_length = 30]
        type_ -> Varchar,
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

diesel::joinable!(moves -> pieces (belongs_to));
diesel::joinable!(pieces -> games (belongs_to));

diesel::allow_tables_to_appear_in_same_query!(games, moves, pieces, users,);
