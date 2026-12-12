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
  checkedInAt: t.checked_in_at ?? null,
  qrToken: t.qr_token ?? null,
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
  checkedInAt: g.checked_in_at ?? null,
});

const mapScanGuest = (g) => ({ id: g.id, name: g.user_name, status: g.status, checkedInAt: g.checked_in_at ?? null });

// at the door: { token } from a QR, or { ticketId } from the guest list
export const checkIn = async (eventId, { token, ticketId }) => {
  const res = await post(`/events/${eventId}/check-in`, token ? { token } : { ticket_id: ticketId });
  return { result: res.data.result, guest: mapScanGuest(res.data.guest), message: res.message };
};

export const doorSummary = async (eventId) => {
  const { data } = await get(`/events/${eventId}/door`);
  const s = data.summary;
  return {
    summary: { confirmed: s.confirmed, checkedIn: s.checked_in, notArrived: s.not_arrived, noShows: s.no_shows, started: s.started },
    recent: data.recent.map(mapScanGuest),
  };
};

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

export const ACTIVE_TICKETS = ["confirmed", "pending_payment", "waitlisted"];

export const myTickets = async ({ when = "upcoming", status, page = 1, perPage = 20 } = {}) => {
  const params = { when, page, per_page: perPage };
  if (status?.length) params.status = status.join(",");
  const { data } = await get("/me/tickets", { params });
  return { tickets: data.tickets.map(mapTicket), pagination: data.pagination };
};

export const guestList = async (eventId, { status, page = 1, perPage = 50 } = {}) => {
  const params = { page, per_page: perPage };
  if (status?.length) params.status = status.join(",");
  const { data } = await get(`/events/${eventId}/participants`, { params });
  return { guests: data.guests.map(mapGuest), availability: data.availability, pagination: data.pagination };
};
