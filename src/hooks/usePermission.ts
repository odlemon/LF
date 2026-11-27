"use client";

import { useAuth } from "./useAuth";
import { Permission } from "@/lib/utils/permissions";

export function usePermission(permission: Permission): boolean {
  const { user } = useAuth();
  if (!user) {
    return false;
  }
  // No role-name bypass: the backend authorizes on granted permissions only (no ADMIN/SUPER_ADMIN
  // shortcut in @PreAuthorize), so the UI mirrors exactly what the user's roles grant (R28).
  if (!user.permissions) {
    return false;
  }
  return user.permissions.includes(permission);
}
