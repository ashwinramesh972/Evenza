import { del, get, patch, post } from "../../../services/api";

const mapReview = (r) => ({
  id: r.id,
  userId: r.user_id,
  userName: r.user_name,
  rating: r.rating,
  comment: r.comment ?? "",
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const listReviews = async (eventId, { page = 1, perPage = 10 } = {}) => {
  const { data } = await get(`/events/${eventId}/reviews`, { params: { page, per_page: perPage } });
  return {
    summary: data.summary,
    reviews: data.reviews.map(mapReview),
    myReview: data.my_review ? mapReview(data.my_review) : null,
    cannotReview: data.cannot_review,
    pagination: data.pagination,
  };
};

export const createReview = async (eventId, { rating, comment }) =>
  mapReview((await post(`/events/${eventId}/reviews`, { rating, comment: comment || null })).data);
export const updateReview = async (id, { rating, comment }) =>
  mapReview((await patch(`/reviews/${id}`, { rating, comment: comment || null })).data);
export const deleteReview = async (id) => del(`/reviews/${id}`);
