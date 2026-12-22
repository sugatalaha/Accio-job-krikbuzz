INSERT INTO matches (id, title, team_a, team_b)
VALUES ('demo', 'Krikbuzz Live: Mumbai vs Chennai', 'Mumbai', 'Chennai')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, email, password_hash, name, role)
VALUES
    (
        '00000000-0000-0000-0000-000000000001',
        'admin@krikbuzz.local',
        '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
        'Admin',
        'admin'
    )
ON CONFLICT (email) DO NOTHING;
