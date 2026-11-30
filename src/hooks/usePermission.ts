"use client";

import { useAuth } from "./useAuth";
import { hasAnyPermission, type Permission } from "@/lib/utils/permissions";

/**
 * Whether the signed-in user holds the permission, or any one of a list. The permissions come from /auth/me;
 * use this (or PermissionGate) for every write control so a role only sees what it can actually do.
 */
export function usePermission(permission: Permission | string | readonly (Permission | string)[]): boolean {
  const { user } = useAuth();
  // No role-name bypass: the backend authorizes on granted permissions only (no ADMIN/SUPER_ADMIN
  // shortcut in @PreAuthorize), so the UI mirrors exactly what the user's roles grant (R28).
  return hasAnyPermission(user?.permissions, permission);
}
