import { Typography } from "@mui/material";
import { useEffect, useState } from "react";

import StatusPill from "../../../shared/components/ui/StatusPill";
import { formatLeft, TICKET_STATUS } from "../data/ticketOptions";

export function TicketStatusPill({ status, position }) {
  const s = TICKET_STATUS[status] ?? { label: status, variant: "outlined" };
  const label = status === "waitlisted" && position ? `${s.label} #${position}` : s.label;
  return <StatusPill variant={s.variant} tone={s.tone}>{label}</StatusPill>;
}

const remaining = (until) => Math.max(new Date(until).getTime() - Date.now(), 0);

/** "Held for 9 min" — ticks every 15 s. */
export function HoldCountdown({ until }) {
  const [left, setLeft] = useState(() => remaining(until));
  useEffect(() => {
    const t = setInterval(() => setLeft(remaining(until)), 15000);
    return () => clearInterval(t);
  }, [until]);
  return (
    <Typography variant="body2" color={left ? "text.secondary" : "error"}>
      {left ? `Seat held for ${formatLeft(left)}` : "The hold has run out"}
    </Typography>
  );
}
