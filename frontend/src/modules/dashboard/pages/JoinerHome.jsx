import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";
import HourglassEmptyOutlined from "@mui/icons-material/HourglassEmptyOutlined";
import { Box, Button, Skeleton, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import SectionCard, { CardAction } from "../../../shared/components/ui/SectionCard";
import { greeting } from "../../../shared/utils/greeting";
import { formatWhen } from "../../events/data/eventOptions";
import { HoldCountdown, TicketStatusPill } from "../../tickets/components/TicketBits";
import { ACTIVE_TICKETS, myTickets } from "../../tickets/services/ticketsService";

function TicketLine({ ticket }) {
  const { event } = ticket;
  return (
    <Box component={RouterLink} to={`/events/${event.id}`}
      sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1.25, textDecoration: "none", borderTop: 1, borderColor: "ev.border",
        "&:first-of-type": { borderTop: 0 }, "&:hover .t": { textDecoration: "underline" } }}>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography className="t" sx={{ color: "ev.ink", fontWeight: 500, fontSize: 13.5 }} noWrap>{event.title}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>{formatWhen(event.startsAt)} · {event.venue}, {event.city}</Typography>
        {ticket.status === "pending_payment" && ticket.heldUntil && <HoldCountdown until={ticket.heldUntil} />}
      </Box>
      <TicketStatusPill status={ticket.status} position={ticket.waitlistPosition} />
    </Box>
  );
}

export default function JoinerHome() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["my-tickets", { when: "upcoming", home: true }],
    queryFn: () => myTickets({ when: "upcoming", status: ACTIVE_TICKETS, perPage: 50 }),
  });
  const tickets = query.data?.tickets ?? [];
  const going = tickets.filter((t) => t.status !== "waitlisted");
  const waiting = tickets.filter((t) => t.status === "waitlisted");

  const summary = query.isLoading ? "\u00a0"
    : going.length || waiting.length
      ? [going.length && `${going.length} upcoming ${going.length === 1 ? "event" : "events"}`,
        waiting.length && `${waiting.length} on a waitlist`].filter(Boolean).join(" · ")
      : "No events lined up yet. Find something to go to.";

  return (
    <>
      <PageHeader greeting title={greeting(user.fullName)} subtitle={summary} />
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "7fr 5fr" }, alignItems: "start" }}>
        <SectionCard title="Next up" subtitle="Your upcoming events"
          action={going.length > 0 && <CardAction to="/tickets">All tickets</CardAction>}>
          {query.isLoading && <Skeleton variant="rounded" height={120} />}
          {!query.isLoading && going.length === 0 && (
            <EmptyState icon={<ConfirmationNumberOutlined />} title="No tickets yet"
              action={<Button variant="contained" component={RouterLink} to="/events" startIcon={<ExploreOutlined />}>Browse events</Button>}>
              Join a free event or buy a ticket and it shows up here with the date, place and your QR ticket.
            </EmptyState>
          )}
          {going.slice(0, 5).map((t) => <TicketLine key={t.id} ticket={t} />)}
        </SectionCard>
        <SectionCard title="Waitlist" subtitle="Events you're queued for">
          {!query.isLoading && waiting.length === 0 && (
            <EmptyState compact icon={<HourglassEmptyOutlined />} title="Not on any waitlist">
              When an event is full you can join its waitlist. You'll move up automatically when someone leaves.
            </EmptyState>
          )}
          {waiting.map((t) => <TicketLine key={t.id} ticket={t} />)}
        </SectionCard>
      </Box>
    </>
  );
}
