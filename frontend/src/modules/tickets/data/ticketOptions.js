// how each ticket status looks (StatusPill props) and reads
export const TICKET_STATUS = {
  confirmed: { label: "Going", variant: "soft", tone: "success" },
  pending_payment: { label: "Awaiting payment", variant: "attention" },
  waitlisted: { label: "Waitlist", variant: "soft", tone: "blue" },
  cancelled: { label: "Cancelled", variant: "outlined" },
  expired: { label: "Hold expired", variant: "soft", tone: "neutral" },
};

/** 540000 -> "9 min", 9000000 -> "2 h 30 min" */
export function formatLeft(ms) {
  const mins = Math.ceil(ms / 60000);
  if (mins >= 60) return mins % 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins / 60} h`;
  return `${mins} min`;
}
