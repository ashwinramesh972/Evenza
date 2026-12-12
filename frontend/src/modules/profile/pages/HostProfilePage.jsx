import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import { Alert, Avatar, Box, Card, Rating, Skeleton, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink, useParams } from "react-router-dom";

import { errorMessage } from "../../../services/api";
import SectionCard from "../../../shared/components/ui/SectionCard";
import { brand } from "../../../theme";
import { formatPrice, formatWhen } from "../../events/data/eventOptions";
import { getPublicProfile } from "../services/profileService";

const initials = (name = "") => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

function EventLine({ event }) {
  return (
    <Box component={RouterLink} to={`/events/${event.id}`}
      sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: 1, textDecoration: "none", borderTop: 1, borderColor: "ev.border",
        "&:first-of-type": { borderTop: 0 }, "&:hover .t": { textDecoration: "underline" } }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography className="t" sx={{ color: "ev.ink", fontWeight: 500, fontSize: 13.5 }} noWrap>{event.title}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>{formatWhen(event.startsAt)} · {event.city}</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>{formatPrice(event)}</Typography>
    </Box>
  );
}

export default function HostProfilePage() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ["host-profile", id], queryFn: () => getPublicProfile(id) });
  if (query.isLoading) return <Skeleton variant="rounded" height={320} sx={{ borderRadius: "20px" }} />;
  if (query.isError) return <Alert severity="error">{errorMessage(query.error)}</Alert>;
  const p = query.data;

  return (
    <Box sx={{ display: "grid", gap: 2, maxWidth: 880 }}>
      <Card sx={{ p: 3, display: "flex", gap: 2.5, alignItems: "center", flexWrap: "wrap" }}>
        <Avatar sx={{ width: 64, height: 64, bgcolor: brand.orange600, color: "#fff", fontSize: 22, fontWeight: 600 }}>
          {initials(p.displayName)}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h5" component="h1" sx={{ color: "ev.ink" }}>{p.displayName}</Typography>
          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", color: "text.secondary", mt: 0.5 }}>
            {p.city && <Typography variant="body2" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <PlaceOutlined sx={{ fontSize: 16 }} />{p.city}</Typography>}
            <Typography variant="body2">{p.eventsHosted} {p.eventsHosted === 1 ? "event" : "events"} hosted</Typography>
            {p.memberSince && <Typography variant="body2">On Evenza since {new Date(p.memberSince).getFullYear()}</Typography>}
          </Box>
          {p.bio && <Typography variant="body2" sx={{ mt: 1.5, color: "ev.text", whiteSpace: "pre-line" }}>{p.bio}</Typography>}
        </Box>
        <Box sx={{ textAlign: "center" }}>
          {p.rating.count ? (
            <>
              <Typography sx={{ fontSize: 28, fontWeight: 600, color: "ev.ink", lineHeight: 1 }}>{p.rating.average.toFixed(1)}</Typography>
              <Rating value={p.rating.average} precision={0.5} readOnly size="small" />
              <Typography variant="caption" color="text.secondary" display="block">{p.rating.count} reviews</Typography>
            </>
          ) : <Typography variant="body2" color="text.secondary">No reviews yet</Typography>}
        </Box>
      </Card>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "1fr 1fr" } }}>
        <SectionCard title="Coming up">
          {p.upcoming.length ? p.upcoming.map((e) => <EventLine key={e.id} event={e} />)
            : <Typography variant="body2" color="text.secondary">Nothing scheduled right now.</Typography>}
        </SectionCard>
        <SectionCard title="Past events">
          {p.past.length ? p.past.map((e) => <EventLine key={e.id} event={e} />)
            : <Typography variant="body2" color="text.secondary">No past events yet.</Typography>}
        </SectionCard>
      </Box>
    </Box>
  );
}
