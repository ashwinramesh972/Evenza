import { del, get, patch, post, put } from "../../../services/api";

// API (snake_case) -> UI (camelCase). Pages only ever see this shape.
export const mapEvent = (e) => ({
  id: e.id,
  title: e.title,
  description: e.description,
  type: e.type,
  startsAt: e.starts_at,
  endsAt: e.ends_at,
  venue: e.venue,
  city: e.city,
  capacity: e.capacity,
  isPaid: e.is_paid,
  price: e.price != null ? Number(e.price) : null,
  currency: e.currency,
  visibility: e.visibility,
  creatorId: e.creator_id,
  creatorName: e.creator_name,
  status: e.status,
  code: e.code,
  submittedAt: e.submitted_at,
  decidedAt: e.decided_at,
  decidedBy: e.decided_by,
  rejectionReason: e.rejection_reason,
  cancelReason: e.cancel_reason ?? null,
  cancellationFee: e.cancellation_fee != null ? Number(e.cancellation_fee) : null,
  createdAt: e.created_at,
  checks: (e.checks || []).map((c) => ({
    code: c.rule_code, passed: c.passed, message: c.message, actual: c.actual, expected: c.expected, runAt: c.run_at,
  })),
  checksPassed: e.checks_passed ?? 0,
  checksTotal: e.checks_total ?? 0,
});

// UI form -> API body
const toBody = (f) => ({
  title: f.title,
  description: f.description,
  type: f.type,
  starts_at: f.startsAt ? new Date(f.startsAt).toISOString() : undefined,
  ends_at: f.endsAt ? new Date(f.endsAt).toISOString() : null,
  venue: f.venue,
  city: f.city,
  capacity: f.capacity === "" ? undefined : Number(f.capacity),
  is_paid: f.isPaid,
  price: f.isPaid && f.price !== "" ? Number(f.price).toFixed(2) : null,
  visibility: f.visibility,
});

const listParams = ({ page = 1, perPage = 20, sort, order, search, status, type, city, isPaid } = {}) => {
  const params = { page, per_page: perPage };
  if (sort) Object.assign(params, { sort, order: order || "asc" });
  if (search) params.search = search;
  if (status?.length) params.status = status.join(",");
  if (type) params.type = type;
  if (city) params.city = city;
  if (isPaid !== undefined && isPaid !== null) params.is_paid = String(isPaid);
  return params;
};

const mapPage = (res) => ({ events: res.data.events.map(mapEvent), pagination: res.data.pagination, counts: res.data.counts });

// --- public ---
export const browseEvents = async (opts) => mapPage(await get("/events", { params: listParams(opts) }));
export const getEvent = async (id) => mapEvent((await get(`/events/${id}`)).data);
export const findByCode = async (code) => mapEvent((await get(`/events/code/${encodeURIComponent(code)}`)).data);

// --- host ---
export const myEvents = async (opts) => mapPage(await get("/me/events", { params: listParams(opts) }));
export const mySummary = async () => (await get("/me/events/summary")).data;
export const createEvent = async (form) => mapEvent((await post("/events", toBody(form))).data);
export const updateEvent = async (id, form) => mapEvent((await patch(`/events/${id}`, toBody(form))).data);
export const deleteEvent = (id) => del(`/events/${id}`);
export const submitEvent = async (id) => {
  const res = await post(`/events/${id}/submit`);
  return { event: mapEvent(res.data), message: res.message };
};
const mapTerms = (t) => ({
  hoursLeft: t.hours_left,
  feePercent: t.fee_percent,
  fee: Number(t.fee),
  currency: t.currency,
  paidSeats: t.paid_seats,
  attendees: t.attendees,
  cancellations: t.cancellations,
  warning: t.warning ?? null,
  flagged: !!t.flagged,
  attendeesNotified: t.attendees_notified ?? null,
});
export const cancelPreview = async (id) => mapTerms((await get(`/events/${id}/cancel-preview`)).data);
export const cancelEvent = async (id, reason) => {
  const { data } = await post(`/events/${id}/cancel`, { reason: reason || null });
  return { event: mapEvent(data.event), terms: mapTerms(data.cancellation) };
};

// --- admin ---
export const adminEvents = async (opts) => mapPage(await get("/admin/events", { params: listParams(opts) }));
export const adminEvent = async (id) => mapEvent((await get(`/admin/events/${id}`)).data);
export const approveEvent = async (id) => mapEvent((await post(`/admin/events/${id}/approve`)).data);
export const rejectEvent = async (id, reason) => mapEvent((await post(`/admin/events/${id}/reject`, { reason })).data);
export const recheckEvent = async (id) => {
  const res = await post(`/admin/events/${id}/recheck`);
  return { event: mapEvent(res.data), message: res.message };
};
export const approvalRules = async () => {
  const res = await get("/admin/approval-rules");
  return { rules: res.data.rules, autoApprovalEnabled: res.data.auto_approval_enabled };
};
export const setAutoApproval = (enabled) => put("/admin/settings/auto-approval", { enabled });
export const updateRule = (code, body) => patch(`/admin/approval-rules/${code}`, body);
