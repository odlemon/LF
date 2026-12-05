"use client";

import type { ApiError } from "@/lib/apiError";

import React, { useEffect, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ClientAuthProvider } from "@/context/ClientAuthContext";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Button } from "@/components/ui/Button";
import { HiLockClosed, HiXCircle } from "react-icons/hi";
import { Skeleton } from "@/components/ui/Skeleton";

const CARD_CLASS =
  "w-full max-w-md bg-surface rounded-[2rem] shadow-[0_12px_40px_rgba(0,0,0,0.03)] border border-border p-8 flex flex-col items-center text-center gap-6";

function PortalLoginHandler() {
  const { login } = useClientAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  // An invitation token is single-use. `login` is a new function on every render of the auth
  // provider, so without this guard the effect re-ran on each render and hammered the sign-in
  // endpoint until it rate-limited, after the first call had already spent the token.
  const attemptedToken = useRef<string | null>(null);

  useEffect(() => {
    if (attemptedToken.current === (token ?? "")) return;
    attemptedToken.current = token ?? "";
    async function handleAutoLogin() {
      if (!token) {
        setStatus("error");
        setErrorMessage("No invitation token found in the URL. Please verify your secure invitation link.");
        return;
      }

      try {
        await login({ inviteToken: token });
        router.push("/client-portal/dashboard");
      } catch (err) {
        const e = err as ApiError;
        setStatus("error");
        const serverMessage = e.response?.data?.message || "";
        // The invitation is single-use and valid for 72 hours; say that instead of echoing the token wording.
        setErrorMessage(
          /token/i.test(serverMessage) || !serverMessage
            ? "This invitation link has already been used or has expired (links are single-use and valid for 72 hours). Sign in with your email and password, or ask your firm to send a new invitation."
            : serverMessage,
        );
      }
    }

    handleAutoLogin();
  }, [token, login, router]);

  if (status === "loading") {
    return (
      <div className={`${CARD_CLASS} animate-fade-in`}>
        <div className="relative flex items-center justify-center">
          <div className="w-16 h-16 rounded-full border-4 border-ink/10 border-t-ink animate-spin" />
          <HiLockClosed className="w-6 h-6 text-ink/60 absolute" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-ink mb-1.5">Verifying Invitation</h1>
          <p className="text-sm text-ink/60">
            Establishing a secure connection and validating your portal token...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${CARD_CLASS} animate-fade-in-up`}>
      {/*
        No dark: variant here on purpose -- like every other pre-auth page (/login,
        /client-login), this route isn't wrapped in ThemeProvider, so a `.dark` class is
        never applied to it regardless of the visitor's preference. Adding dark: classes
        here would be dead code implying a capability this page structurally doesn't have.
      */}
      <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
        <HiXCircle className="w-8 h-8 text-red-500" />
      </div>
      <div>
        <h1 className="text-xl font-bold text-ink mb-1.5">Verification Failed</h1>
        <p className="text-xs text-ink/60 leading-relaxed">
          {errorMessage}
        </p>
      </div>
      <Button
        variant="secondary"
        onClick={() => router.push("/client-login")}
        className="w-full font-semibold py-2.5"
      >
        Go to Client Sign In
      </Button>
    </div>
  );
}

export default function PortalLoginPage() {
  return (
    <ClientAuthProvider>
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
        <Suspense
          fallback={
            <div className={CARD_CLASS}>
              <div role="status" aria-busy="true" className="flex w-full flex-col items-center gap-4">
                <span className="sr-only">Loading portal</span>
                <Skeleton className="h-16 w-16 rounded-full" />
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3.5 w-56" />
              </div>
            </div>
          }
        >
          <PortalLoginHandler />
        </Suspense>
      </div>
    </ClientAuthProvider>
  );
}
