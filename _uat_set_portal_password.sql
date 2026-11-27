UPDATE client_portal_users
SET password_hash = '$2b$10$ete0WGIjB6bFuidgT/7i3.BKUXl/kfIDP7cZX6NUXnbrFmsqEnsdK',
    password_changed_at = now()
WHERE email = 'joshua.hensley@aldridge.com'
RETURNING uid, email, active, length(password_hash);
