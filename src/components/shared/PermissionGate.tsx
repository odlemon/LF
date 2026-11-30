"use client";

import React from "react";
import { usePermission } from "@/hooks/usePermission";
import type { Permission } from "@/lib/utils/permissions";

export interface PermissionGateProps {
  /** A permission, or a list of which any one grants access. */
  permission: Permission | string | readonly (Permission | string)[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/** Renders its children only for a user holding the permission (from /auth/me); otherwise the fallback. */
export function PermissionGate({
  permission,
  children,
  fallback = null,
}: PermissionGateProps) {
  const hasAccess = usePermission(permission);
  if (!hasAccess) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
