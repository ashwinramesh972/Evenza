import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import QrCode2 from "@mui/icons-material/QrCode2";
import { Box, Card, IconButton, Pagination, Skeleton, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import { brand } from "../../../theme";
import { formatPrice, formatWhen } from "../../events/data/eventOptions";
import { HoldCountdown, TicketStatusPill } from "../components/TicketBits";
import TicketQrDialog from "../components/TicketQrDialog";
import { ACTIVE_TICKETS, myTickets } from "../services/ticketsService";

function TicketRow({ ticket, onShow }) {
  const { event } = ticket;
  const date = new Date(event.startsAt);
  return (
    <Card component={RouterLink} to={`/events/${event.id}`}
      sx={{ p: 2, display: "flex", gap: 2, alignItems: "center", textDecoration: "none", "&:hover": { bgcolor: "ev.sunken" } }}>
      <Box sx={{ textAlign: "center", minWidth: 48, py: 0.75, borderRadius: "12px", bgcolor: "ev.orangeTint" }}>
        <Typography variant="caption" sx={{ color: brand.orange700, display: "block", textTransform: "uppercase" }}>
          {date.toLocaleDateString(undefined, { month: "short" })}
        </Typography>
        <Typography sx={{ fontSize: 20, fontWeight: 600, color: "ev.ink", lineHeight: 1 }}>{date.getDate()}</Typography>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 500, color: "ev.ink" }} noWrap>{event.title}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {formatWhen(event.startsAt)} · {event.venue}, {event.city} · {formatPrice(event)}
        </Typography>
        {ticket.status === "pending_payment" && ticket.heldUntil && <HoldCountdown until={ticket.heldUntil} />}
        {ticket.refundDue && <Typography variant="body2" color="text.secondary">Event cancelled — full refund on its way</Typography>}
      </Box>
      <TicketStatusPill status={ticket.status} position={ticket.waitlistPosition} />
      {ticket.qrToken && !ticket.checkedInAt && (
        <IconButton aria-label={`Show ticket for ${event.title}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onShow(ticket); }}>
          <QrCode2 />
        </IconButton>
      )}
    </Card>
  );
}

export default function MyTicketsPage() {
  const [when, setWhen] = useState("upcoming");
  const [page, setPage] = useState(1);
  const [shown, setShown] = useState(null);
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["my-tickets", { when, page }],
    queryFn: () => myTickets({ when, page, perPage: 20, status: when === "upcoming" ? ACTIVE_TICKETS : undefined }),
    placeholderData: keepPreviousData,
  });
  const tickets = query.data?.tickets ?? [];
  const pages = query.data?.pagination.total_pages ?? 1;

  return (
    <>
      <PageHeader title="My tickets" subtitle="Events you're going to, waiting for, or have been to." />
      <ToggleButtonGroup exclusive size="small" value={when} onChange={(_e, v) => { if (v) { setWhen(v); setPage(1); } }}
        sx={{ mb: 2 }} aria-label="Which tickets">
        <ToggleButton value="upcoming">Upcoming</ToggleButton>
        <ToggleButton value="past">Past</ToggleButton>
        <ToggleButton value="all">All</ToggleButton>
      </ToggleButtonGroup>

      <Box sx={{ display: "grid", gap: 1.5 }}>
        {query.isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} variant="rounded" height={84} sx={{ borderRadius: "20px" }} />)}
        {tickets.map((t) => <TicketRow key={t.id} ticket={t} onShow={setShown} />)}
      </Box>
      {!query.isLoading && tickets.length === 0 && (
        <Card><EmptyState icon={<ConfirmationNumberOutlined />} title={when === "past" ? "No past events yet" : "No tickets yet"}>
          Find something to go to on the Browse events page.
        </EmptyState></Card>
      )}
      <TicketQrDialog open={!!shown} onClose={() => setShown(null)} ticket={shown} event={shown?.event} holder={user?.fullName} />
      {pages > 1 && <Pagination sx={{ mt: 3, display: "flex", justifyContent: "center" }} count={pages} page={page} onChange={(_e, p) => setPage(p)} />}
    </>
  );
}
