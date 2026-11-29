import Add from "@mui/icons-material/Add";
import EventOutlined from "@mui/icons-material/EventOutlined";
import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";

import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import DataTable from "../../../shared/components/ui/DataTable";
import { mono } from "../../../theme";
import { EventStatusPill } from "../components/EventBits";
import { formatDate, formatPrice, typeLabel } from "../data/eventOptions";
import { myEvents } from "../services/eventsService";

const FILTERS = {
  all: undefined,
  upcoming: ["draft", "pending", "approved", "rejected"],
  live: ["approved"],
  review: ["pending", "rejected"],
  past: ["completed", "cancelled"],
};
const SORT_FIELDS = { title: "title", starts: "starts_at", city: "city", capacity: "capacity", price: "price", status: "status" };

export default function MyEventsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("upcoming");
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(20);
  const [sorting, setSorting] = useState([{ id: "starts", desc: false }]);
  const sort = sorting[0];

  const query = useQuery({
    queryKey: ["my-events", { filter, page, perPage, sort }],
    queryFn: () => myEvents({ status: FILTERS[filter], page: page + 1, perPage,
      sort: sort ? SORT_FIELDS[sort.id] : undefined, order: sort?.desc ? "desc" : "asc" }),
    placeholderData: keepPreviousData,
  });

  const columns = useMemo(() => [
    { id: "title", accessorKey: "title", header: "Event", size: 260, meta: { label: "Event", hideable: false },
      cell: ({ row }) => <Typography sx={{ fontWeight: 500, color: "ev.ink", fontSize: 13.5 }} noWrap>{row.original.title}</Typography> },
    { id: "status", header: "Status", size: 140, meta: { label: "Status" }, cell: ({ row }) => <EventStatusPill status={row.original.status} /> },
    { id: "starts", header: "Date", size: 130, meta: { label: "Date", mono: true, align: "right" }, cell: ({ row }) => formatDate(row.original.startsAt) },
    { id: "type", header: "Type", size: 120, enableSorting: false, meta: { label: "Type" }, cell: ({ row }) => typeLabel(row.original.type) },
    { id: "city", accessorKey: "city", header: "City", size: 130, meta: { label: "City" } },
    { id: "capacity", accessorKey: "capacity", header: "Seats", size: 90, meta: { label: "Seats", mono: true, align: "right" } },
    { id: "price", header: "Price", size: 110, meta: { label: "Price", mono: true, align: "right" }, cell: ({ row }) => formatPrice(row.original) },
    { id: "code", header: "Code", size: 100, enableSorting: false, meta: { label: "Code", mono: true },
      cell: ({ row }) => row.original.code
        ? <Box component="span" sx={{ fontFamily: mono, color: "info.main" }}>{row.original.code}</Box>
        : <Box component="span" sx={{ color: "text.disabled" }}>–</Box> },
    { id: "checks", header: "Checks", size: 110, enableSorting: false, meta: { label: "Checks", mono: true, align: "right" },
      cell: ({ row }) => row.original.checksTotal ? `${row.original.checksPassed}/${row.original.checksTotal}` : "–" },
  ], []);

  return (
    <>
      <PageHeader title="My events" subtitle="Drafts, events in review and everything you've hosted."
        actions={<Button variant="contained" startIcon={<Add />} component={RouterLink} to="/host/events/new">New event</Button>} />
      <DataTable
        tableKey="my-events"
        eyebrow="Hosting"
        title={`${query.data?.pagination.total_records ?? 0} events`}
        columns={columns}
        data={query.data?.events ?? []}
        loading={query.isLoading}
        getRowId={(e) => e.id}
        onRowClick={(e) => navigate(`/host/events/${e.id}`)}
        sorting={sorting}
        onSortingChange={(u) => { setSorting(u); setPage(0); }}
        pagination={{ page, perPage, total: query.data?.pagination.total_records ?? 0, onPageChange: setPage,
          onPerPageChange: (n) => { setPerPage(n); setPage(0); } }}
        toolbarExtra={(
          <ToggleButtonGroup exclusive size="small" value={filter} aria-label="Filter events"
            onChange={(_e, v) => { if (v) { setFilter(v); setPage(0); } }}>
            <ToggleButton value="upcoming">Upcoming</ToggleButton>
            <ToggleButton value="live">Live</ToggleButton>
            <ToggleButton value="review">Review</ToggleButton>
            <ToggleButton value="past">Past</ToggleButton>
            <ToggleButton value="all">All</ToggleButton>
          </ToggleButtonGroup>
        )}
        empty={(
          <EmptyState compact icon={<EventOutlined />} title="No events here"
            action={<Button variant="contained" startIcon={<Add />} component={RouterLink} to="/host/events/new">Create your first event</Button>}>
            Create an event, then submit it. Trusted hosts go live straight away; new hosts get a quick check.
          </EmptyState>
        )}
      />
    </>
  );
}
