import axios from "axios";

/*
 * One axios instance for the whole app.
 *
 * - The access token lives only in memory (not localStorage), so injected scripts
 *   can't read it from storage. On a page reload we get a new one from /auth/refresh,
 *   which uses the httpOnly refresh cookie.
 * - When a request fails with 401, we refresh once and replay it. Requests that fail
 *   while a refresh is already running wait for that same refresh instead of starting
 *   their own (several parallel 401s -> one refresh call).
 * - If refreshing fails, onSessionExpired() is called so the app can log the user out.
 */

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true, // send the refresh cookie
  headers: { "Content-Type": "application/json" },
});

let accessToken = null;
let refreshPromise = null;
let sessionExpiredHandler = () => {};

export const setAccessToken = (token) => {
  accessToken = token;
};
export const getAccessToken = () => accessToken;
export const onSessionExpired = (handler) => {
  sessionExpiredHandler = handler;
};

// these never trigger a refresh-and-retry
const NO_RETRY = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"];

export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = api
      .post("/auth/refresh")
      .then((res) => {
        setAccessToken(res.data.data.access_token);
        return res.data.data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const skip = !original || original._retried || NO_RETRY.some((p) => original.url?.startsWith(p));

    if (status !== 401 || skip) return Promise.reject(error);

    original._retried = true;
    try {
      await refreshAccessToken();
    } catch (refreshError) {
      setAccessToken(null);
      sessionExpiredHandler();
      return Promise.reject(refreshError);
    }
    original.headers.Authorization = `Bearer ${accessToken}`;
    return api(original);
  },
);

// Small helpers that unwrap the backend envelope: { status, message, data, code }
export const get = (url, config) => api.get(url, config).then((r) => r.data);
export const post = (url, body, config) => api.post(url, body, config).then((r) => r.data);
export const put = (url, body, config) => api.put(url, body, config).then((r) => r.data);
export const patch = (url, body, config) => api.patch(url, body, config).then((r) => r.data);
export const del = (url, config) => api.delete(url, config).then((r) => r.data);

/** Human-readable message from any API error. */
export function errorMessage(error, fallback = "Something went wrong. Try again.") {
  if (!error?.response) return "Can't reach the server. Check your connection.";
  return error.response.data?.message || fallback;
}

/** Field errors from a 422 response, as { field: "first message" }. */
export function fieldErrors(error) {
  const data = error?.response?.status === 422 ? error.response.data?.data : null;
  if (!data || typeof data !== "object") return {};
  return Object.fromEntries(
    Object.entries(data).map(([field, messages]) => [
      field,
      Array.isArray(messages) ? messages[0] : String(messages),
    ]),
  );
}
