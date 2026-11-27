"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Forward a Clio connection result to the integrations page. */
export function ClioManageCallbackRedirect() {
  const router = useRouter();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("clioConnection");
    if (!result) return;
    const safeResult = ["connected", "declined", "error"].includes(result) ? result : "error";
    const target = new URLSearchParams({ clioConnection: safeResult });
    const uid = params.get("connectorUid");
    if (uid && /^[A-Za-z0-9_-]{1,30}$/.test(uid)) target.set("connectorUid", uid);
    router.replace(`/settings/data-room/pms-connectors?${target.toString()}`);
  }, [router]);
  return null;
}
