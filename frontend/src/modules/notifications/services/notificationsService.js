import { get, post } from "../../../services/api";

const mapNote = (n) => ({
  id: n.id,
  type: n.type,
  title: n.title,
  body: n.body ?? "",
  link: n.link ?? null,
  readAt: n.read_at ?? null,
  createdAt: n.created_at,
});

export const listNotifications = async ({ page = 1, perPage = 20 } = {}) => {
  const { data } = await get("/me/notifications", { params: { page, per_page: perPage } });
  return { notifications: data.notifications.map(mapNote), unread: data.unread, pagination: data.pagination };
};

export const unreadCount = async () => (await get("/me/notifications/unread-count")).data.unread;
export const markRead = async (id) => mapNote((await post(`/me/notifications/${id}/read`)).data);
export const markAllRead = async () => (await post("/me/notifications/read-all")).data.marked;
