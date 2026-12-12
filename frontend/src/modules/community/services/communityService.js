import { del, get, patch, post, put } from "../../../services/api";

export const mapPost = (p) => ({
  id: p.id,
  userId: p.user_id,
  userName: p.user_name,
  body: p.body,
  event: p.event ? { id: p.event.id, title: p.event.title, startsAt: p.event.starts_at } : null,
  createdAt: p.created_at,
  editedAt: p.edited_at,
  likes: p.likes,
  comments: p.comments,
  liked: p.liked,
});

const mapComment = (c) => ({ id: c.id, postId: c.post_id, userId: c.user_id, userName: c.user_name, body: c.body,
  createdAt: c.created_at });

export const getFeed = async ({ page = 1, perPage = 20, eventId } = {}) => {
  const params = { page, per_page: perPage };
  if (eventId) params.event_id = eventId;
  const { data } = await get("/posts", { params });
  return { posts: data.posts.map(mapPost), pagination: data.pagination };
};

export const createPost = async ({ body, eventId }) => mapPost((await post("/posts", { body, event_id: eventId || null })).data);
export const editPost = async (id, body) => mapPost((await patch(`/posts/${id}`, { body })).data);
export const deletePost = async (id) => del(`/posts/${id}`);
export const setLike = async (id, liked) => (liked ? put(`/posts/${id}/like`) : del(`/posts/${id}/like`)).then((r) => r.data);

export const getComments = async (postId) => (await get(`/posts/${postId}/comments`, { params: { per_page: 100 } })).data.comments.map(mapComment);
export const addComment = async (postId, body) => mapComment((await post(`/posts/${postId}/comments`, { body })).data);
export const deleteComment = async (id) => del(`/comments/${id}`);
