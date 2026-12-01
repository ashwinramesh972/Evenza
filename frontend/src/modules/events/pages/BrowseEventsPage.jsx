import Search from "@mui/icons-material/Search";
import TravelExploreOutlined from "@mui/icons-material/TravelExploreOutlined";
import {
  Box,
  Button,
  Card,
  InputAdornment,
  MenuItem,
  Pagination,
  Skeleton,
  TextField,
  Typography,
} from "@mui/material";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link as RouterLink } from "react-router-dom";

import { errorMessage } from "../../../services/api";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import StatusPill from "../../../shared/components/ui/StatusPill";
import { brand } from "../../../theme";
import { EVENT_TYPES, formatPrice, formatWhen, typeLabel } from "../data/eventOptions";
import { browseEvents, findByCode } from "../services/eventsService";

function useDebounced(value, ms = 300) {
  const [d, setD] = useState(value);
  useEffect(() => { const t = setTimeout(() => setD(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return d;
}

function EventCard({ event }) {
  const date = new Date(event.startsAt);
  return (
    <Card component={RouterLink} to={`/events/${event.id}`} aria-label={event.title}
      sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 1.5, height: "100%", textDecoration: "none",
        transition: "background-color .15s", "&:hover": { bgcolor: "ev.sunken" } }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
        <Box sx={{ textAlign: "center", minWidth: 48, py: 0.75, borderRadius: "12px", bgcolor: "ev.orangeTint" }}>
          <Typography variant="caption" sx={{ color: brand.orange700, display: "block", textTransform: "uppercase" }}>
            {date.toLocaleDateString(undefined, { month: "short" })}
          </Typography>
          <Typography sx={{ fontSize: 20, fontWeight: 600, color: "ev.ink", lineHeight: 1 }}>{date.getDate()}</Typography>
        </Box>
        <StatusPill variant={event.isPaid ? "outlined" : "soft"} tone="success">{formatPrice(event)}</StatusPill>
      </Box>
      <Box sx={{ flex: 1 }}>
        <Typography variant="h3" component="h2" sx={{ color: "ev.ink" }}>{event.title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{formatWhen(event.startsAt)}</Typography>
        <Typography variant="body2" color="text.secondary">{event.venue}, {event.city}</Typography>
      </Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="caption" color="text.secondary">{typeLabel(event.type)} · {event.capacity} seats · by {event.creatorName}</Typography>
      </Box>
    </Card>
  );
}

export default function BrowseEventsPage() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [city, setCity] = useState("");
  const [page, setPage] = useState(1);
  const [code, setCode] = useState("");
  const [found, setFound] = useState(null);
  const q = useDebounced(search);
  const c = useDebounced(city);

  const query = useQuery({
    queryKey: ["browse", { q, type, c, page }],
    queryFn: () => browseEvents({ search: q, type: type || undefined, city: c || undefined, page, perPage: 12 }),
    placeholderData: keepPreviousData,
  });
  const lookup = useMutation({
    mutationFn: () => findByCode(code.trim()),
    onSuccess: setFound,
    onError: (err) => { setFound(null); toast.error(errorMessage(err)); },
  });

  const events = query.data?.events ?? [];
  const pages = query.data?.pagination.total_pages ?? 1;

  return (
    <>
      <PageHeader title="Browse events" subtitle="Upcoming public events. Open one to join or get a ticket." />

      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
        <TextField size="small" placeholder="Search events" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          sx={{ width: { xs: "100%", sm: 280 } }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> },
            htmlInput: { "aria-label": "Search events" } }} />
        <TextField size="small" select label="Type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} sx={{ width: 170 }}>
          <MenuItem value="">All types</MenuItem>
          {EVENT_TYPES.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
        </TextField>
        <TextField size="small" label="City" value={city} onChange={(e) => { setCity(e.target.value); setPage(1); }} sx={{ width: 170 }} />
        <Box sx={{ flex: 1 }} />
        <Box component="form" onSubmit={(e) => { e.preventDefault(); if (code.trim()) lookup.mutate(); }} sx={{ display: "flex", gap: 1 }}>
          <TextField size="small" placeholder="Have a code?" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
            sx={{ width: 150 }} slotProps={{ htmlInput: { maxLength: 8, "aria-label": "Private event code" } }} />
          <Button type="submit" variant="outlined" disabled={!code.trim() || lookup.isPending}>Find</Button>
        </Box>
      </Box>

      {found && (
        <Box sx={{ mb: 2, maxWidth: 420 }}>
          <Typography variant="caption" color="text.secondary">Private event for code {code}</Typography>
          <EventCard event={found} />
        </Box>
      )}

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" } }}>
        {query.isLoading && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} variant="rounded" height={190} sx={{ borderRadius: "20px" }} />)}
        {events.map((e) => <EventCard key={e.id} event={e} />)}
      </Box>
      {!query.isLoading && events.length === 0 && (
        <Card><EmptyState icon={<TravelExploreOutlined />} title="No events match">
          Try another city or type, or clear the search.
        </EmptyState></Card>
      )}
      {pages > 1 && <Pagination sx={{ mt: 3, display: "flex", justifyContent: "center" }} count={pages} page={page} onChange={(_e, p) => setPage(p)} />}
    </>
  );
}
