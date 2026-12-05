export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  timeoutMs?: number;
  body?: unknown;
}

const DEFAULT_TIMEOUT_MS = 10_000;
export const AUTH_TOKEN_STORAGE_KEY = "malega_member_token_v2";

let inMemoryAuthToken: string | null = null;

export function getAuthToken(): string | null {
  if (inMemoryAuthToken) return inMemoryAuthToken;
  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
      if (stored) {
        inMemoryAuthToken = stored;
        return stored;
      }
    } catch {
      // Ignore storage access errors in private contexts
    }
  }
  return null;
}

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
  if (typeof window !== "undefined") {
    try {
      if (token) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors
    }
  }
}

export function getApiBaseUrl(): string {
  const configured = (
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.NEXT_PUBLIC_BACKEND_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:8000/api/v1"
  ).replace(/\/$/, "");

  if (typeof window !== "undefined") {
    const { hostname, protocol } = window.location;
    const isLocalTarget =
      configured.includes("127.0.0.1") || configured.includes("localhost");

    // When accessed through tunnel domain (e.g. https://store.malega.my.id),
    // avoid browser calling loopback 127.0.0.1 by switching to the Backoffice tunnel origin.
    if (
      isLocalTarget &&
      hostname !== "localhost" &&
      hostname !== "127.0.0.1" &&
      hostname.endsWith("malega.my.id")
    ) {
      return `${protocol}//malega.my.id/api/v1`;
    }
    return configured;
  }

  return (
    process.env.API_INTERNAL_BASE_URL ?? configured
  ).replace(/\/$/, "");
}

export function getBackendOrigin(): string {
  const base = getApiBaseUrl();
  try {
    const u = new URL(base);
    return u.origin;
  } catch {
    return "http://127.0.0.1:8000";
  }
}

export function resolveBackendUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return "";
  if (
    pathOrUrl.startsWith("http://") ||
    pathOrUrl.startsWith("https://") ||
    pathOrUrl.startsWith("data:")
  ) {
    return pathOrUrl;
  }
  if (pathOrUrl.startsWith("/images/")) {
    return pathOrUrl;
  }
  const clean = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${getBackendOrigin()}${clean}`;
}

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, body, headers, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let url: string;
  if (path.startsWith("http")) {
    url = path;
  } else {
    const base = getApiBaseUrl();
    // Avoid double /api/v1 when base already ends with /api/v1 and path starts with /api/v1
    const normalizedPath =
      base.endsWith("/api/v1") && path.startsWith("/api/v1")
        ? path.slice("/api/v1".length) || "/"
        : path;
    url = `${base}${normalizedPath}`;
  }

  const token = getAuthToken();

  try {
    const response = await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      let errorMessage = `Request failed with status ${response.status}`;
      let errorCode = "HTTP_ERROR";
      try {
        const errPayload = (await response.json()) as {
          message?: string;
          code?: string;
          errors?: Record<string, string[]>;
        };
        if (errPayload.errors) {
          const firstFieldErrors = Object.values(errPayload.errors)[0];
          if (Array.isArray(firstFieldErrors) && firstFieldErrors[0]) {
            errorMessage = firstFieldErrors[0];
          } else if (errPayload.message) {
            errorMessage = errPayload.message;
          }
        } else if (errPayload.message) {
          errorMessage = errPayload.message;
        }
        if (errPayload.code) errorCode = errPayload.code;
      } catch {
        // Ignore non-JSON error responses
      }
      throw new ApiError(errorMessage, response.status, errorCode);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("Request timed out", 408, "TIMEOUT");
    }
    throw new ApiError(
      err instanceof Error ? err.message : "Network error",
      0,
      "NETWORK_ERROR",
    );
  } finally {
    clearTimeout(timer);
  }
}
