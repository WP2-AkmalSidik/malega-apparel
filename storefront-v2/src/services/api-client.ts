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

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    return (
      process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1"
    ).replace(/\/$/, "");
  }
  return (
    process.env.API_INTERNAL_BASE_URL ??
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    "http://127.0.0.1:8000/api/v1"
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

  try {
    const response = await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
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
        };
        if (errPayload.message) errorMessage = errPayload.message;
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
