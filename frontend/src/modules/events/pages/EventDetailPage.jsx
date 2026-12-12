import ArrowBack from "@mui/icons-material/ArrowBack";
import EventOutlined from "@mui/icons-material/EventOutlined";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import { Alert, Box, Button, Link, Skeleton, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink, useParams } from "react-router-dom";

import { errorMessage } from "../../../services/api";
import PageHeader from "../../../shared/components/PageHeader";
import SectionCard from "../../../shared/components/ui/SectionCard";
import StatusPill from "../../../shared/components/ui/StatusPill";
import ReviewsSection from "../../reviews/components/ReviewsSection";
import JoinPanel from "../../tickets/components/JoinPanel";
import AddToCalendar from "../components/AddToCalendar";
import { EventStatusPill } from "../components/EventBits";
import { formatPrice, formatWhen, typeLabel } from "../data/eventOptions";
import { getEvent } from "../services/eventsService";

function Fact({ icon, children }) {
  return (
    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start", color: "ev.text" }}>
      <Box sx={{ color: "ev.muted", display: "flex", mt: "1px" }}>{icon}</Box>
      <Typography variant="body2">{children}</Typography>
    </Box>
  );
}

export default function EventDetailPage() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ["event", id], queryFn: () => getEvent(id) });
  const event = query.data;

  if (query.isLoading) return <Skeleton variant="rounded" height={360} sx={{ borderRadius: "20px" }} />;
  if (query.isError) return <Alert severity="error">{errorMessage(query.error)}</Alert>;

  return (
    <>
      <Button component={RouterLink} to="/events" startIcon={<ArrowBack />} sx={{ mb: 1, ml: -1 }}>Browse events</Button>
      <PageHeader
        title={event.title}
        subtitle={<>{typeLabel(event.type)} · hosted by{" "}
          <Link component={RouterLink} to={`/hosts/${event.creatorId}`} underline="always" color="inherit">{event.creatorName}</Link></>}
        actions={(
          <>
            {event.status && event.status !== "approved" && <EventStatusPill status={event.status} />}
            <StatusPill variant={event.isPaid ? "outlined" : "soft"} tone="success">{formatPrice(event)}</StatusPill>
            {event.status === "approved" && <AddToCalendar event={event} />}
          </>
        )}
      />

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { lg: "minmax(0, 1fr) 360px" }, alignItems: "start" }}>
        <SectionCard title="About this event">
          <Box sx={{ display: "grid", gap: 1, mb: 2 }}>
            <Fact icon={<EventOutlined fontSize="small" />}>
              {formatWhen(event.startsAt)}{event.endsAt ? ` – ${formatWhen(event.endsAt)}` : ""}
            </Fact>
            <Fact icon={<PlaceOutlined fontSize="small" />}>{event.venue}, {event.city}</Fact>
          </Box>
          <Typography variant="body2" sx={{ whiteSpace: "pre-line", color: "ev.text" }}>
            {event.description || "The host hasn't added a description yet."}
          </Typography>
        </SectionCard>

        {event.status === "cancelled"
          ? <Alert severity="warning">The host cancelled this event{event.cancelReason ? `: ${event.cancelReason}` : "."}</Alert>
          : <JoinPanel event={event} />}
      </Box>
      {event.status !== "cancelled" && <Box sx={{ mt: 2, maxWidth: { lg: "calc(100% - 376px)" } }}><ReviewsSection eventId={event.id} /></Box>}
    </>
  );
}
