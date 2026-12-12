import { get, post } from "../../../services/api";

const mapAppeal = (a) => ({
  id: a.id,
  userId: a.user_id,
  userName: a.user_name,
  userEmail: a.user_email,
  banReason: a.ban_reason ?? null,
  stillBanned: a.still_banned,
  status: a.status,
  message: a.message,
  adminNote: a.admin_note ?? null,
  createdAt: a.created_at,
  decidedAt: a.decided_at ?? null,
});

export const listAppeals = async ({ status = "open", page = 1, perPage = 20 } = {}) => {
  const { data } = await get("/auth/appeals", { params: { status, page, per_page: perPage } });
  return { appeals: data.appeals.map(mapAppeal), open: data.open, pagination: data.pagination };
};

export const decideAppeal = async (id, accept, note) =>
  mapAppeal((await post(`/auth/appeals/${id}/${accept ? "accept" : "reject"}`, { note: note || null })).data);
