import { get, post } from "../../../services/api";
import { mapEvent } from "../../events/services/eventsService";

// API (snake_case) -> UI (camelCase)
export const mapTicket = (t) => ({
  id: t.id,
  eventId: t.event_id,
  status: t.status,
  waitlistPosition: t.waitlist_position ?? null,
  heldUntil: t.held_until ?? null,
  promotedAt: t.promoted_at ?? null,
  confirmedAt: t.confirmed_at ?? null,
  cancelledAt: t.cancelled_at ?? null,
  cancelReason: t.cancel_reason ?? null,
  refundDue: !!t.refund_due,
  createdAt: t.created_at,
  event: t.event ? mapEvent(t.event) : null,
});

export const mapGuest = (g) => ({
  id: g.id,
  name: g.user_name,
  email: g.user_email,
  status: g.status,
  waitlistPosition: g.waitlist_position ?? null,
  heldUntil: g.held_until ?? null,
  joinedAt: g.created_at,
  cancelReason: g.cancel_reason ?? null,
  refundDue: !!g.refund_due,
});

export const getAvailability = async (eventId) => {
  const { data } = await get(`/events/${eventId}/availability`);
  return { availability: data.availability, myTicket: data.my_ticket ? mapTicket(data.my_ticket) : null };
};

export const joinEvent = async (eventId) => {
  const res = await post(`/events/${eventId}/join`);
  return { ticket: mapTicket(res.data), message: res.message };
};

export const leaveEvent = async (eventId, reason) => mapTicket((await post(`/events/${eventId}/leave`, { reason: reason || null })).data);

// dev stand-in for checkout until payment-service is connected (step 5)
export const payTicket = async (ticketId) => {
  const res = await post(`/tickets/${ticketId}/pay`);
  return { ticket: mapTicket(res.data), message: res.message };
};

export const myTickets = async ({ when = "upcoming", page = 1, perPage = 20 } = {}) => {
  const { data } = await get("/me/tickets", { params: { when, page, per_page: perPage } });
  return { tickets: data.tickets.map(mapTicket), pagination: data.pagination };
};

export const guestList = async (eventId, { status, page = 1, perPage = 50 } = {}) => {
  const params = { page, per_page: perPage };
  if (status?.length) params.status = status.join(",");
  const { data } = await get(`/events/${eventId}/participants`, { params });
  return { guests: data.guests.map(mapGuest), availability: data.availability, pagination: data.pagination };
};
