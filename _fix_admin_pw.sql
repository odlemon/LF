UPDATE users
SET password = '$2b$10$uwXYLfYutrDKUKHD5KzCEuLTnY.lclEbor1JxZr39vVOVZ4fziVFO',
    status = 'ACTIVE',
    password_changed_at = now()
WHERE email = 'admin@lysp.ai'
RETURNING uid, email, status, length(password);
