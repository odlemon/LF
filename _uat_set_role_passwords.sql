UPDATE users
SET password = '$2b$10$ete0WGIjB6bFuidgT/7i3.BKUXl/kfIDP7cZX6NUXnbrFmsqEnsdK',
    password_changed_at = now()
WHERE email IN (
    'michael.hawthorne@harringtonsloane.com',
    'robert.callahan@harringtonsloane.com',
    'nathan.gallagher@harringtonsloane.com',
    'mary.quincy@harringtonsloane.com',
    'jeffrey.lindqvist@harringtonsloane.com',
    'jessica.pemberton@harringtonsloane.com',
    'joshua.ellsworth@harringtonsloane.com'
)
RETURNING uid, email, status, length(password);
