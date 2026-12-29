-- People added in the admin panel. They become admins when they sign in with Google using this address.
-- Addresses in ADMIN_EMAILS are always admins and aren't listed here.
CREATE TABLE admins (
  email TEXT PRIMARY KEY,          -- lower case
  added_by TEXT NOT NULL,          -- user id
  added_at INTEGER NOT NULL
);
