import {
  AUTH_INACTIVITY_TIMEOUT_MS,
  AUTH_LAST_ACTIVITY_STORAGE_KEY,
} from "@airx/shared/lib/auth-context";

export const API_BASE_URL = "";
export const AUTH_TOKEN_STORAGE_KEY = "auth_token";
export const AUTH_SESSION_EXPIRES_AT_STORAGE_KEY = "auth_expires_at";
export const AUTH_SESSION_DURATION_MS = 24 * 60 * 60 * 1000;

const AUTH_REFRESH_TOKEN_STORAGE_KEY = "auth_refresh_token";

export type ApiClientOptions = Omit<RequestInit, "body" | "method" | "signal"> & {
  auth?: boolean;
  timeoutMs?: number;
};

const DEFAULT_REQUEST_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function getAuthToken() {
  if (typeof window === "undefined") return null;
  const expiresAt = Number(localStorage.getItem(AUTH_SESSION_EXPIRES_AT_STORAGE_KEY));
  const lastActivity = Number(localStorage.getItem(AUTH_LAST_ACTIVITY_STORAGE_KEY));

  if (expiresAt && Date.now() > expiresAt) {
    return null;
  }

  if (lastActivity && Date.now() - lastActivity > AUTH_INACTIVITY_TIMEOUT_MS) {
    return null;
  }

  return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
}

function buildHeaders(initHeaders?: HeadersInit, includeAuth = true) {
  const headers = new Headers(initHeaders);
  headers.set("Content-Type", "application/json");

  const token = includeAuth ? getAuthToken() : null;
  if (includeAuth && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return headers;
}

async function parseResponse(response: Response) {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function getErrorMessage(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, any>;
    if (typeof record.message === "string") return record.message;
    if (Array.isArray(record.message)) return record.message.join(", ");
    if (typeof record.error === "string") return record.error;
    if (Array.isArray(record.error)) return record.error.join(", ");
    if (record.error && typeof record.error.message === "string") {
      return record.error.message;
    }
    if (record.error && Array.isArray(record.error.message)) {
      return record.error.message.join(", ");
    }
  }

  return fallback;
}

// Deduplicate concurrent refresh calls so a burst of 401s only triggers one refresh
let activeRefreshPromise: Promise<string | null> | null = null;

function clearStoredAuth() {
  localStorage.removeItem("session_token");
  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  localStorage.removeItem(AUTH_REFRESH_TOKEN_STORAGE_KEY);
  localStorage.removeItem(AUTH_SESSION_EXPIRES_AT_STORAGE_KEY);
  localStorage.removeItem(AUTH_LAST_ACTIVITY_STORAGE_KEY);
  localStorage.removeItem("user_data");
}

async function tryRefreshToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const refreshToken = localStorage.getItem(AUTH_REFRESH_TOKEN_STORAGE_KEY);
  if (!refreshToken) return null;

  if (activeRefreshPromise) return activeRefreshPromise;

  activeRefreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/customer/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (!response.ok) {
        clearStoredAuth();
        return null;
      }

      const data = (await response.json()) as any;
      const envelope = data?.success ? data?.data : data;
      const newToken: string | undefined = envelope?.access_token ?? data?.access_token;
      const newRefreshToken: string | undefined = envelope?.refresh_token ?? data?.refresh_token;
      const expiresIn: number | undefined = envelope?.expires_in ?? data?.expires_in;

      if (!newToken) {
        clearStoredAuth();
        return null;
      }

      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, newToken);
      if (newRefreshToken) {
        localStorage.setItem(AUTH_REFRESH_TOKEN_STORAGE_KEY, newRefreshToken);
      }
      if (expiresIn) {
        localStorage.setItem(AUTH_SESSION_EXPIRES_AT_STORAGE_KEY, String(Date.now() + expiresIn * 1000));
      } else {
        localStorage.removeItem(AUTH_SESSION_EXPIRES_AT_STORAGE_KEY);
      }
      localStorage.setItem(AUTH_LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));

      return newToken;
    } catch {
      clearStoredAuth();
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

async function request<TResponse>(
  method: string,
  path: string,
  body?: unknown,
  options: ApiClientOptions = {}
): Promise<TResponse> {
  const endpoint = path.startsWith("/") ? path : `/${path}`;
  const { auth = true, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, ...requestOptions } = options;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const requestUrl = `${API_BASE_URL}${endpoint}`;
    const response = await fetch(requestUrl, {
      ...requestOptions,
      method,
      headers: buildHeaders(requestOptions.headers, auth),
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    // On 401, attempt token refresh and retry once
    if (response.status === 401 && auth) {
      const newToken = await tryRefreshToken();
      if (newToken) {
        const retryController = new AbortController();
        const retryTimeoutId = window.setTimeout(() => retryController.abort(), timeoutMs);
        try {
          const retryResponse = await fetch(requestUrl, {
            ...requestOptions,
            method,
            headers: buildHeaders(requestOptions.headers, auth),
            body: body ? JSON.stringify(body) : undefined,
            signal: retryController.signal,
          });
          const retryPayload = await parseResponse(retryResponse);
          if (!retryResponse.ok) {
            throw new ApiError(
              getErrorMessage(retryPayload, "Request failed"),
              retryResponse.status,
              retryPayload
            );
          }
          return retryPayload as TResponse;
        } finally {
          window.clearTimeout(retryTimeoutId);
        }
      }
    }

    const payload = await parseResponse(response);

    if (!response.ok) {
      throw new ApiError(
        getErrorMessage(payload, "Request failed"),
        response.status,
        payload
      );
    }

    return payload as TResponse;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("Request timed out. Please try again.", 408);
    }
    console.error("[api.client] Network error", {
      method,
      requestUrl: `${API_BASE_URL}${endpoint}`,
      message: error instanceof Error ? error.message : String(error),
    });
    throw new ApiError("Unable to connect. Please try again.", 0, error);
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export const api = {
  get: <T>(path: string, options?: ApiClientOptions) => request<T>("GET", path, undefined, options),
  post: <T>(path: string, body: unknown, options?: ApiClientOptions) => request<T>("POST", path, body, options),
  patch: <T>(path: string, body: unknown, options?: ApiClientOptions) => request<T>("PATCH", path, body, options),
  delete: <T>(path: string, options?: ApiClientOptions) => request<T>("DELETE", path, undefined, options),
};
