CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    image TEXT,
    emailVerified INTEGER,

    plan TEXT DEFAULT 'free',
    subscriptionStatus TEXT DEFAULT 'none',
    stripeCustomerId TEXT,
    expiresAt INTEGER,

    createdAt INTEGER DEFAULT (strftime('%s', 'now')),
    updatedAt INTEGER DEFAULT (strftime('%s', 'now')),
    lastLoginAt INTEGER,
    role TEXT DEFAULT 'user',
    can_search_account INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    type TEXT NOT NULL,
    provider TEXT NOT NULL,
    providerAccountId TEXT NOT NULL,
    refresh_token TEXT,
    access_token TEXT,
    expires_at INTEGER,
    token_type TEXT,
    scope TEXT,
    id_token TEXT,
    session_state TEXT,
    oauth_token_secret TEXT,
    oauth_token TEXT,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT DEFAULT 'KRW',
    status TEXT NOT NULL,
    orderId TEXT UNIQUE,
    createdAt INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (userId) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS usage_limits (
    userId TEXT PRIMARY KEY,
    usageCount INTEGER DEFAULT 0,
    maxLimit INTEGER DEFAULT 10,
    lastResetDate INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS stock_likes (
    user_id    TEXT    NOT NULL,
    ticker     TEXT    NOT NULL,
    is_us      INTEGER NOT NULL DEFAULT 0,
    stock_name TEXT,
    added_at   INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
    PRIMARY KEY (user_id, ticker),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS watchlist_reviews (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL,
    items_json TEXT NOT NULL,
    confirmed_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS build_ranks (
    country TEXT NOT NULL,
    as_of TEXT NOT NULL,
    size INTEGER NOT NULL,
    from_month TEXT NOT NULL,
    to_month TEXT NOT NULL,
    builds INTEGER NOT NULL,
    everyone REAL NOT NULL,
    marks TEXT NOT NULL,
    PRIMARY KEY (country, as_of, size, from_month, to_month)
);
