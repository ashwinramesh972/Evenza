import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import Refresh from "@mui/icons-material/Refresh";
import ScheduleOutlined from "@mui/icons-material/ScheduleOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Skeleton,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { errorMessage } from "../../../services/api";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import ListItemRow from "../../../shared/components/ui/ListItemRow";
import StatusPill from "../../../shared/components/ui/StatusPill";
import { ChecksReport, EventStatusPill } from "../../events/components/EventBits";
import { formatPrice, formatWhen, typeLabel } from "../../events/data/eventOptions";
import {
  adminEvent,
  adminEvents,
  approvalRules,
  approveEvent,
  recheckEvent,
  rejectEvent,
  setAutoApproval,
} from "../../events/services/eventsService";

const relative = (iso) => {
  if (!iso) return "";
  const mins = Math.round((Date.now() - new Date(iso)) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)} min`;
  if (mins < 1440) return `${Math.round(mins / 60)} h`;
  return `${Math.round(mins / 1440)} d`;
};

function RejectDialog({ event, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const reject = useMutation({
    mutationFn: () => rejectEvent(event.id, reason.trim()),
    onSuccess: (e) => { toast.success("Event sent back to the host"); onDone(e); onClose(); },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Send back "{event.title}"?</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          The host sees your reason, can edit the event and submit it again.
        </Typography>
        <TextField label="What needs to change" multiline minRows={3} autoFocus value={reason}
          onChange={(e) => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button variant="contained" color="error" disabled={reason.trim().length < 3 || reject.isPending} onClick={() => reject.mutate()}>
          Reject
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Detail({ id, onDecided }) {
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const query = useQuery({ queryKey: ["admin-event", id], queryFn: () => adminEvent(id) });
  const e = query.data;

  const done = (updated) => {
    queryClient.setQueryData(["admin-event", id], updated);
    queryClient.invalidateQueries({ queryKey: ["admin-events"] });
    onDecided?.();
  };
  const approve = useMutation({
    mutationFn: () => approveEvent(id),
    onSuccess: (u) => { toast.success("Event approved"); done(u); },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const recheck = useMutation({
    mutationFn: () => recheckEvent(id),
    onSuccess: ({ event: u, message }) => { toast.success(message); done(u); },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (query.isLoading) return <Skeleton variant="rounded" height={420} sx={{ borderRadius: "20px" }} />;
  if (query.isError) return <Alert severity="error">{errorMessage(query.error)}</Alert>;

  const failedCount = e.checks.filter((c) => !c.passed).length;
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 1.5 }}>
        <StatusPill variant="attention">Auto-check</StatusPill>
        {failedCount > 0
          ? <StatusPill variant="soft" tone="danger">{failedCount} failed</StatusPill>
          : <StatusPill variant="soft" tone="success">All passed</StatusPill>}
        <EventStatusPill status={e.status} />
        <Typography variant="caption" color="text.secondary">Submitted {relative(e.submittedAt)} ago</Typography>
      </Box>
      <Typography variant="h2" component="h2" sx={{ color: "ev.ink" }}>{e.title}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5 }}>
        {formatWhen(e.startsAt)} · {e.city} · {formatPrice(e)} · {e.capacity} seats · {typeLabel(e.type)} · by {e.creatorName}
      </Typography>
      {e.description && (
        <Typography sx={{ mt: 2, fontSize: 15, lineHeight: 1.55, color: "ev.text", whiteSpace: "pre-line" }}>{e.description}</Typography>
      )}

      <Box sx={{ mt: 3, p: 2, borderRadius: "14px", border: 1, borderColor: "ev.border" }}>
        <Typography variant="h3" component="h3" sx={{ mb: 1.5, color: "ev.ink" }}>Checks</Typography>
        <ChecksReport checks={e.checks} />
      </Box>

      <Box sx={{ mt: 2, px: 1.5, py: 1, borderRadius: 999, bgcolor: "ev.sunken", display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <ScheduleOutlined sx={{ fontSize: 14 }} /> Checks ran {relative(e.checks[0]?.runAt)} ago
        </Typography>
        <Typography variant="caption" color="text.secondary">{e.venue}</Typography>
        {e.visibility === "private" && <Typography variant="caption" color="text.secondary">Private event</Typography>}
      </Box>

      {e.status === "pending" && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 3, flexWrap: "wrap" }}>
          <Button variant="outlined" startIcon={<Refresh />} onClick={() => recheck.mutate()} disabled={recheck.isPending}>Re-run checks</Button>
          <Button variant="outlined" color="error" onClick={() => setRejecting(true)}>Reject</Button>
          <Button variant="contained" color="secondary" onClick={() => approve.mutate()} disabled={approve.isPending}>Approve</Button>
        </Box>
      )}
      {rejecting && <RejectDialog event={e} onClose={() => setRejecting(false)} onDone={done} />}
    </Card>
  );
}

function AutoApprovalSwitch() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["approval-rules"], queryFn: approvalRules });
  const toggle = useMutation({
    mutationFn: (enabled) => setAutoApproval(enabled),
    onSuccess: (res) => { toast.success(res.message); queryClient.invalidateQueries({ queryKey: ["approval-rules"] }); },
    onError: (err) => toast.error(errorMessage(err)),
  });
  if (!query.data) return null;
  return (
    <FormControlLabel label="Auto-approve when all checks pass" sx={{ mr: 0 }}
      control={<Switch checked={query.data.autoApprovalEnabled} onChange={(ev) => toggle.mutate(ev.target.checked)} />} />
  );
}

export default function ApprovalsPage() {
  const [status, setStatus] = useState("pending");
  const [selected, setSelected] = useState(null);
  const query = useQuery({
    queryKey: ["admin-events", status],
    queryFn: () => adminEvents({ status: [status], perPage: 50, sort: "submitted_at", order: status === "pending" ? "asc" : "desc" }),
  });
  const events = query.data?.events ?? [];
  const counts = query.data?.counts ?? {};
  const current = selected && events.some((e) => e.id === selected) ? selected : events[0]?.id;

  return (
    <>
      <PageHeader title="Approvals"
        subtitle={counts.pending ? `${counts.pending} event${counts.pending === 1 ? "" : "s"} waiting for a decision.` : "Nothing waiting. New events that fail a check show up here."}
        actions={<AutoApprovalSwitch />} />

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { lg: "380px minmax(0, 1fr)" }, alignItems: "start" }}>
        <Card sx={{ p: 1.5 }}>
          <ToggleButtonGroup exclusive size="small" value={status} aria-label="Queue" sx={{ mb: 1, width: "100%" }}
            onChange={(_e, v) => { if (v) { setStatus(v); setSelected(null); } }}>
            <ToggleButton value="pending" sx={{ flex: 1 }}>Waiting {counts.pending ? `(${counts.pending})` : ""}</ToggleButton>
            <ToggleButton value="approved" sx={{ flex: 1 }}>Approved</ToggleButton>
            <ToggleButton value="rejected" sx={{ flex: 1 }}>Rejected</ToggleButton>
          </ToggleButtonGroup>
          {query.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} height={56} />)}
          {!query.isLoading && events.length === 0 && (
            <EmptyState compact icon={<EventAvailableOutlined />} title="Queue is empty">
              {status === "pending" ? "Everything submitted has been decided." : "Nothing here yet."}
            </EmptyState>
          )}
          <Box sx={{ display: "grid", gap: 0.5 }}>
            {events.map((e) => (
              <ListItemRow key={e.id} highlighted={e.id === current} onClick={() => setSelected(e.id)}
                icon={<EventAvailableOutlined />} title={e.title}
                meta={`${e.creatorName} · ${e.checksTotal ? `${e.checksPassed}/${e.checksTotal} checks` : "no checks"}`}
                time={relative(e.submittedAt)} />
            ))}
          </Box>
        </Card>
        {current ? <Detail id={current} key={current} /> : !query.isLoading && (
          <Card sx={{ p: 3 }}><Typography color="text.secondary">Pick an event from the list.</Typography></Card>
        )}
      </Box>
    </>
  );
}
