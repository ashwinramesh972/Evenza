import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { errorMessage } from "../../../services/api";
import DataTable from "../../../shared/components/ui/DataTable";
import { formatDate } from "../../events/data/eventOptions";
import { checkIn, guestList } from "../services/ticketsService";
import { formatLeft } from "../data/ticketOptions";
import { TicketStatusPill } from "./TicketBits";

const FILTERS = {
  active: ["confirmed", "pending_payment", "waitlisted"],
  going: ["confirmed"],
  waitlist: ["waitlisted"],
  left: ["cancelled", "expired"],
};

/** Host's guest list on the event page. */
export default function GuestList({ eventId, canCheckIn = false }) {
  const queryClient = useQueryClient();
  const manual = useMutation({
    mutationFn: (ticketId) => checkIn(eventId, { ticketId }),
    onSuccess: ({ message }) => {
      toast.success(message);
      queryClient.invalidateQueries({ queryKey: ["guests", eventId] });
      queryClient.invalidateQueries({ queryKey: ["door", eventId] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const [filter, setFilter] = useState("active");
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(20);

  const query = useQuery({
    queryKey: ["guests", eventId, { filter, page, perPage }],
    queryFn: () => guestList(eventId, { status: FILTERS[filter], page: page + 1, perPage }),
    placeholderData: keepPreviousData,
  });
  const a = query.data?.availability;

  const columns = useMemo(() => [
    { id: "name", header: "Guest", size: 200, meta: { label: "Guest", hideable: false },
      cell: ({ row }) => <Typography sx={{ fontWeight: 500, color: "ev.ink", fontSize: 13.5 }} noWrap>{row.original.name}</Typography> },
    { id: "status", header: "Status", size: 170, meta: { label: "Status" },
      cell: ({ row }) => <TicketStatusPill status={row.original.status} position={row.original.waitlistPosition} /> },
    { id: "door", header: "Door", size: 130, meta: { label: "Door" },
      cell: ({ row }) => {
        const g = row.original;
        if (g.checkedInAt) {
          return <Typography variant="body2" sx={{ color: "success.main" }}>In at {new Date(g.checkedInAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</Typography>;
        }
        if (canCheckIn && g.status === "confirmed") {
          return <Button size="small" variant="outlined" disabled={manual.isPending} onClick={() => manual.mutate(g.id)}>Check in</Button>;
        }
        return "–";
      } },
    { id: "email", header: "Email", size: 220, meta: { label: "Email" }, cell: ({ row }) => row.original.email || "–" },
    { id: "joined", header: "Joined", size: 120, meta: { label: "Joined", mono: true, align: "right" },
      cell: ({ row }) => formatDate(row.original.joinedAt) },
    { id: "note", header: "Note", size: 220, meta: { label: "Note" },
      cell: ({ row }) => {
        const g = row.original;
        if (g.status === "pending_payment" && g.heldUntil) {
          const left = new Date(g.heldUntil).getTime() - Date.now();
          return left > 0 ? `Seat held ${formatLeft(left)} more` : "Hold ran out";
        }
        if (g.refundDue) return "Refund due";
        return g.cancelReason || "–";
      } },
  ], [canCheckIn, manual]);

  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      <ToggleButtonGroup exclusive size="small" value={filter} aria-label="Which guests" sx={{ justifySelf: "start" }}
        onChange={(_e, v) => { if (v) { setFilter(v); setPage(0); } }}>
        <ToggleButton value="active">Active</ToggleButton>
        <ToggleButton value="going">Going</ToggleButton>
        <ToggleButton value="waitlist">Waitlist</ToggleButton>
        <ToggleButton value="left">Left</ToggleButton>
      </ToggleButtonGroup>
      <DataTable
      tableKey="guest-list"
      eyebrow="Guests"
      title={a ? `${a.taken} of ${a.capacity} seats taken${a.waitlist ? ` · ${a.waitlist} waiting` : ""}` : "Guest list"}
      columns={columns}
      data={query.data?.guests ?? []}
      loading={query.isLoading}
      getRowId={(g) => g.id}
      pagination={{ page, perPage, total: query.data?.pagination.total_records ?? 0, onPageChange: setPage,
        onPerPageChange: (n) => { setPerPage(n); setPage(0); } }}
      empty={<Box sx={{ py: 4, textAlign: "center" }}><Typography variant="body2" color="text.secondary">Nobody here yet.</Typography></Box>}
      />
    </Box>
  );
}
