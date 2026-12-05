"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { AuthProvider } from "@/context/AuthContext";
import { quicksand } from "@/lib/fonts";
import { ThemeProvider, platformRootClass, useTheme, PLATFORM_THEME_VARS } from "@/context/ThemeContext";
import { useAuth } from "@/hooks/useAuth";
import { Sidebar } from "@/components/layout/Sidebar";
import { Navbar } from "@/components/layout/Navbar";
import { Skeleton, SkeletonPage } from "@/components/ui/Skeleton";
import { AppToaster } from "@/components/ui/AppToaster";
import { ConnectionBanner } from "@/components/layout/ConnectionBanner";
import { PageViewTracker } from "@/components/shared/PageViewTracker";

function FirmShell({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  const [isMobileNavOpen, setIsMobileNavOpen] = React.useState(false);
  const pathname = usePathname();

  // Close the mobile nav whenever the route changes (adjusting state during render).
  const [navPathname, setNavPathname] = React.useState(pathname);
  if (pathname !== navPathname) {
    setNavPathname(pathname);
    setIsMobileNavOpen(false);
  }

  // This layout is a client component, so it cannot export Next metadata; the browser tab
  // would otherwise show only the root default for every screen in the workspace. Naming the
  // section matters here because people keep several of these tabs open at once.
  React.useEffect(() => {
    const segment = (pathname || "/").split("/").filter(Boolean)[0];
    const name = segment
      ? segment.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase())
      : "Workspace";
    document.title = `${name} | Lysp`;
  }, [pathname]);

  return (
    <div
      className={platformRootClass(theme, `${quicksand.className} flex min-h-screen antialiased`)}
      style={PLATFORM_THEME_VARS[theme]}
      data-theme={theme}
    >
      <Sidebar isMobileOpen={isMobileNavOpen} onMobileClose={() => setIsMobileNavOpen(false)} />
      <div className="flex min-h-screen flex-1 flex-col overflow-hidden bg-canvas text-ink">
        <Navbar onMenuClick={() => setIsMobileNavOpen(true)} />
        <ConnectionBanner />
        <main className="rates-scrollable min-h-0 flex-1 overflow-y-auto bg-canvas text-ink">
          {children}
        </main>
      </div>
      <AppToaster />
      <PageViewTracker />
    </div>
  );
}

function FirmAuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user, sessionUnavailable, retrySession } = useAuth();
  const { theme } = useTheme();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    // Not signed out — just unconfirmed. Sending someone to the login screen because the API
    // was briefly unreachable loses whatever they were in the middle of, for no reason.
    if (sessionUnavailable) return;
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    if (
      user?.userType === "CLIENT_USER" ||
      (user?.roles || []).includes("CLIENT_USER")
    ) {
      router.replace("/client-portal/dashboard");
    }
  }, [isAuthenticated, isLoading, router, user, sessionUnavailable]);

  if (isLoading) {
    // The workspace frame (menu column, top bar, page placeholder) appears at once, so the
    // few seconds the session check can take read as loading rather than a blank screen.
    return (
      <div
        className={platformRootClass(theme, `${quicksand.className} flex min-h-screen antialiased`)}
        style={PLATFORM_THEME_VARS[theme]}
        data-theme={theme}
      >
        <aside aria-hidden="true" className="hidden w-64 shrink-0 flex-col gap-3 border-r border-border bg-surface p-5 md:flex">
          <Skeleton className="h-8 w-28" />
          <div className="mt-6 flex flex-col gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full rounded-xl" />
            ))}
          </div>
        </aside>
        <div className="flex min-h-screen flex-1 flex-col bg-canvas text-ink">
          <div aria-hidden="true" className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface/85 px-4 sm:px-8">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
          <SkeletonPage label="Loading your workspace" />
        </div>
      </div>
    );
  }

  if (sessionUnavailable) {
    return (
      <div
        className={platformRootClass(
          theme,
          `${quicksand.className} flex h-screen w-screen flex-col items-center justify-center gap-4 px-6 text-center`
        )}
        style={PLATFORM_THEME_VARS[theme]}
      >
        <p className="text-lg font-semibold text-ink">Can&apos;t reach Lysp right now</p>
        <p className="max-w-sm text-sm leading-relaxed text-ink/60">
          You are still signed in. The workspace could not confirm your session — usually a
          restart that clears in under a minute.
        </p>
        <button
          type="button"
          onClick={retrySession}
          className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90 cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (
    user?.userType === "CLIENT_USER" ||
    (user?.roles || []).includes("CLIENT_USER")
  ) {
    return null;
  }

  return <FirmShell>{children}</FirmShell>;
}

export default function FirmLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        <FirmAuthGuard>
          {children}
        </FirmAuthGuard>
      </ThemeProvider>
    </AuthProvider>
  );
}
