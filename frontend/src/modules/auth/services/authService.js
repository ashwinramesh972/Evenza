import { get, patch, post, put, refreshAccessToken, setAccessToken } from "../../../services/api";

// Maps the auth-service user into the shape the UI uses.
export const mapUser = (u) => ({
  id: u.id,
  email: u.email,
  fullName: u.full_name,
  roles: u.roles || [],
  isBanned: u.is_banned,
  banReason: u.ban_reason,
  lastLoginAt: u.last_login_at,
  createdAt: u.created_at,
});

// A hint, not a secret: "this browser had a session", so a logged-out visit doesn't fire a refresh
// that can only answer 401. The refresh cookie itself is httpOnly and is what actually decides.
const HINT = "evenza.session";
const hint = {
  set: () => { try { localStorage.setItem(HINT, "1"); } catch { /* storage blocked */ } },
  clear: () => { try { localStorage.removeItem(HINT); } catch { /* storage blocked */ } },
  has: () => { try { return localStorage.getItem(HINT) === "1"; } catch { return true; } },
};

const startSession = (data) => {
  setAccessToken(data.access_token);
  hint.set();
  return mapUser(data.user);
};

export const login = async ({ email, password }) =>
  startSession((await post("/auth/login", { email, password })).data);

export const register = async ({ fullName, email, password, role }) =>
  startSession(
    (await post("/auth/register", { full_name: fullName, email, password, role })).data,
  );

/** Restores a session after a page reload using the refresh cookie. */
export const restoreSession = async () => {
  if (!hint.has()) throw new Error("no session");
  try {
    return mapUser((await refreshAccessToken()).user);
  } catch (err) {
    hint.clear();
    throw err;
  }
};

export const logout = async () => {
  try {
    await post("/auth/logout");
  } finally {
    setAccessToken(null);
    hint.clear();
  }
};

export const logoutEverywhere = async () => {
  await post("/auth/logout-all");
  setAccessToken(null);
  hint.clear();
};

export const forgotPassword = (email) => post("/auth/password/forgot", { email });

export const resetPassword = ({ token, password }) =>
  post("/auth/password/reset", { token, password });

export const changePassword = ({ currentPassword, newPassword }) =>
  post("/auth/change-password", { current_password: currentPassword, new_password: newPassword });

export const getMe = async () => mapUser((await get("/auth/users/me")).data);

export const updateMe = async ({ fullName }) =>
  mapUser((await patch("/auth/users/me", { full_name: fullName })).data);

// --- admin ---

export const listUsers = async ({ page = 1, perPage = 20, search = "", banned, sort, order } = {}) => {
  const params = { page, per_page: perPage, search };
  if (sort) Object.assign(params, { sort, order: order || "desc" });
  if (banned !== undefined) params.banned = String(banned);
  const res = await get("/auth/users", { params });
  return { users: res.data.users.map(mapUser), pagination: res.data.pagination };
};

export const banUser = async (id, reason) =>
  mapUser((await post(`/auth/users/${id}/ban`, { reason: reason || null })).data);

export const unbanUser = async (id) => mapUser((await post(`/auth/users/${id}/unban`)).data);

export const setUserRoles = async (id, roles) =>
  mapUser((await put(`/auth/users/${id}/roles`, { roles })).data);

// --- ban appeals (no login: banned users can't log in, so email + password prove who it is) ---
const mapAppeal = (a) => a && ({
  id: a.id, status: a.status, message: a.message, adminNote: a.admin_note ?? null,
  createdAt: a.created_at, decidedAt: a.decided_at ?? null,
});
export const appealStatus = async ({ email, password }) => {
  const { data } = await post("/auth/appeals/status", { email, password });
  return { banReason: data.ban_reason, appeal: mapAppeal(data.appeal) };
};
export const submitAppeal = async ({ email, password, message }) =>
  mapAppeal((await post("/auth/appeals", { email, password, message })).data);
