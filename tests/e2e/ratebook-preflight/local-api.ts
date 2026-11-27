import { expect, request, type APIRequestContext } from "@playwright/test";
import { requireLocalUrl } from "./local-only";

export type Credentials = { email: string; password: string };

export async function openLocalApi(origin: string) {
  return request.newContext({
    baseURL: origin,
    proxy: { server: "http://127.0.0.1:1", bypass: new URL(origin).hostname },
    timeout: 15_000,
  });
}

export function localApi(context: APIRequestContext, origin: string, token?: string) {
  return async function call<T>(
    method: "GET" | "POST" | "PUT" | "PATCH",
    path: string,
    options: Pick<NonNullable<Parameters<APIRequestContext["fetch"]>[1]>, "data" | "multipart"> = {},
    expectedStatus: number[] = [200],
  ): Promise<T> {
    const response = await context.fetch(requireLocalUrl(origin, path), {
      method,
      maxRedirects: 0,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      ...options,
    });
    const status = response.status();
    expect(expectedStatus, `${method} ${path.split("?")[0]} returned HTTP ${status}`).toContain(status);
    return (response.ok() && status !== 204 ? await response.json() : undefined) as T;
  };
}

export async function signInLocally(context: APIRequestContext, origin: string, credentials: Credentials) {
  const { token } = await localApi(context, origin)<{ token: string }>(
    "POST", "/api/v1/auth/login", { data: credentials },
  );
  expect(typeof token, "local sign-in returns a firm token").toBe("string");
  const api = localApi(context, origin, token);
  const user = await api<{ uid: string; email: string }>("GET", "/api/v1/auth/me");
  expect(user.email.toLowerCase()).toBe(credentials.email.toLowerCase());
  expect(user.uid).toBeTruthy();
  return { api, user };
}
