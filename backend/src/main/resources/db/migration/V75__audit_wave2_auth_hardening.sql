-- Wave 2 (M1-P2-08): Enforce case-insensitive uniqueness on users.username and users.email at the database layer.
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_lower_username ON users (LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_lower_email ON users (LOWER(email));
