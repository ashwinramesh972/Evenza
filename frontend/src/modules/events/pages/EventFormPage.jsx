import ArrowBack from "@mui/icons-material/ArrowBack";
import ContentCopy from "@mui/icons-material/ContentCopy";
import QrCodeScanner from "@mui/icons-material/QrCodeScanner";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Skeleton,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";

import { errorMessage, fieldErrors } from "../../../services/api";
import PageHeader from "../../../shared/components/PageHeader";
import SectionCard from "../../../shared/components/ui/SectionCard";
import { mono } from "../../../theme";
import { ChecksReport, EventStatusPill } from "../components/EventBits";
import GuestList from "../../tickets/components/GuestList";
import CancelEventDialog from "../components/CancelEventDialog";
import { EVENT_TYPES, formatMoney, formatWhen, toLocalInput } from "../data/eventOptions";
import {
  cancelEvent,
  createEvent,
  deleteEvent,
  getEvent,
  submitEvent,
  updateEvent,
} from "../services/eventsService";

const EMPTY = { title: "", description: "", type: "meetup", startsAt: "", endsAt: "", venue: "", city: "", capacity: "",
  isPaid: false, price: "", visibility: "public" };

const fromEvent = (e) => ({
  title: e.title, description: e.description, type: e.type, startsAt: toLocalInput(e.startsAt), endsAt: toLocalInput(e.endsAt),
  venue: e.venue, city: e.city, capacity: String(e.capacity), isPaid: e.isPaid, price: e.price != null ? String(e.price) : "",
  visibility: e.visibility,
});

function validate(f) {
  const e = {};
  if (f.title.trim().length < 3) e.title = "Give it a title (at least 3 characters).";
  if (!f.startsAt) e.startsAt = "Pick a start date and time.";
  else if (new Date(f.startsAt) <= new Date()) e.startsAt = "Pick a time in the future.";
  if (f.endsAt && f.startsAt && new Date(f.endsAt) <= new Date(f.startsAt)) e.endsAt = "End time must be after the start.";
  if (f.venue.trim().length < 2) e.venue = "Where is it happening?";
  if (f.city.trim().length < 2) e.city = "Which city?";
  if (!f.capacity || Number(f.capacity) < 1) e.capacity = "How many people can come?";
  if (f.isPaid && !(Number(f.price) > 0)) e.price = "Set a ticket price.";
  return e;
}

// API field names -> form field names
const API_FIELDS = { starts_at: "startsAt", ends_at: "endsAt", is_paid: "isPaid" };

function EventForm({ initial, readOnly, onSave, saving }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await onSave(form);
    } catch (err) {
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) {
        setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [API_FIELDS[k] ?? k, v])));
      } else {
        toast.error(errorMessage(err));
      }
    }
  };

  const field = (name) => ({ value: form[name], onChange: set(name), error: !!errors[name], helperText: errors[name], disabled: readOnly });

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: "grid", gap: 2 }}>
      <SectionCard title="Basics">
        <Box sx={{ display: "grid", gap: 2 }}>
          <TextField label="Title" {...field("title")} slotProps={{ htmlInput: { maxLength: 150 } }} />
          <TextField label="Description" multiline minRows={4} {...field("description")}
            helperText={errors.description || "What will people do? Links and phone numbers send the event to manual review."} />
          <TextField select label="Type" {...field("type")} sx={{ maxWidth: 280 }}>
            {EVENT_TYPES.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
          </TextField>
        </Box>
      </SectionCard>

      <SectionCard title="When and where">
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "1fr 1fr" } }}>
          <TextField label="Starts" type="datetime-local" {...field("startsAt")} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Ends (optional)" type="datetime-local" {...field("endsAt")} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Venue" {...field("venue")} />
          <TextField label="City" {...field("city")} />
        </Box>
      </SectionCard>

      <SectionCard title="Tickets and access">
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "1fr 1fr" }, alignItems: "start" }}>
          <TextField label="Capacity" type="number" {...field("capacity")} slotProps={{ htmlInput: { min: 1 } }} />
          <Box>
            <FormControlLabel disabled={readOnly} label="Paid event"
              control={<Switch checked={form.isPaid} onChange={(e) => setForm((f) => ({ ...f, isPaid: e.target.checked }))} />} />
            {form.isPaid && (
              <TextField label="Ticket price" type="number" {...field("price")} sx={{ mt: 1 }}
                slotProps={{ input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> }, htmlInput: { min: 0, step: "0.01" } }} />
            )}
          </Box>
          <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
            <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }} id="visibility-label">Who can find it</Typography>
            <ToggleButtonGroup exclusive value={form.visibility} aria-labelledby="visibility-label" disabled={readOnly}
              onChange={(_e, v) => v && setForm((f) => ({ ...f, visibility: v }))}>
              <ToggleButton value="public">Public — listed for everyone</ToggleButton>
              <ToggleButton value="private">Private — by code only</ToggleButton>
            </ToggleButtonGroup>
          </Box>
        </Box>
      </SectionCard>

      {!readOnly && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
          <Button type="submit" variant="contained" size="large" disabled={saving}>{saving ? "Saving…" : "Save draft"}</Button>
        </Box>
      )}
    </Box>
  );
}

export default function EventFormPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(null); // "delete" | "cancel"

  const query = useQuery({ queryKey: ["event", id], queryFn: () => getEvent(id), enabled: !isNew });
  const event = query.data;
  const editable = isNew || ["draft", "rejected"].includes(event?.status);

  const refresh = (e) => {
    queryClient.setQueryData(["event", e.id], e);
    queryClient.invalidateQueries({ queryKey: ["my-events"] });
  };

  const save = useMutation({
    mutationFn: (form) => (isNew ? createEvent(form) : updateEvent(id, form)),
    onSuccess: (e) => {
      refresh(e);
      toast.success(isNew ? "Draft saved" : "Changes saved");
      if (isNew) navigate(`/host/events/${e.id}`, { replace: true });
    },
  });
  const submit = useMutation({
    mutationFn: () => submitEvent(id),
    onSuccess: ({ event: e, message }) => { refresh(e); toast.success(message); },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const cancel = useMutation({
    mutationFn: (reason) => cancelEvent(id, reason),
    onSuccess: ({ event: e, terms }) => {
      refresh(e);
      queryClient.invalidateQueries({ queryKey: ["guests", e.id] });
      setConfirm(null);
      const n = terms.attendeesNotified;
      toast.success(n ? `Event cancelled — ${n} ${n === 1 ? "guest" : "guests"} emailed` : "Event cancelled");
      if (terms.warning) toast(terms.warning, { duration: 8000 });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: () => deleteEvent(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["my-events"] }); toast.success("Draft deleted"); navigate("/host/events"); },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (!isNew && query.isLoading) return <Skeleton variant="rounded" height={400} sx={{ borderRadius: "20px" }} />;
  if (!isNew && query.isError) return <Alert severity="error">{errorMessage(query.error)}</Alert>;

  return (
    <>
      <Button component={RouterLink} to="/host/events" startIcon={<ArrowBack />} sx={{ mb: 1, ml: -1 }}>My events</Button>
      <PageHeader
        title={isNew ? "New event" : event.title}
        subtitle={isNew ? "Save a draft first, then submit it for review." : `Starts ${formatWhen(event.startsAt)}`}
        actions={!isNew && (
          <>
            <EventStatusPill status={event.status} />
            {event.status === "draft" && <Button variant="outlined" color="error" onClick={() => setConfirm("delete")}>Delete</Button>}
            {["pending", "approved"].includes(event.status) && <Button variant="outlined" onClick={() => setConfirm("cancel")}>Cancel event</Button>}
            {["approved", "completed"].includes(event.status) && (
              <Button variant="contained" color="secondary" startIcon={<QrCodeScanner />} component={RouterLink} to={`/host/events/${event.id}/check-in`}>
                Check-in
              </Button>
            )}
            {editable && (
              <Button variant="contained" color="secondary" onClick={() => submit.mutate()} disabled={submit.isPending}>
                {submit.isPending ? "Checking…" : event.status === "rejected" ? "Resubmit" : "Submit for review"}
              </Button>
            )}
          </>
        )}
      />

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { lg: "minmax(0, 1fr) 360px" }, alignItems: "start" }}>
        <EventForm key={event?.id ?? "new"} initial={isNew ? EMPTY : fromEvent(event)} readOnly={!editable}
          onSave={(form) => save.mutateAsync(form)} saving={save.isPending} />

        {!isNew && (
          <Box sx={{ display: "grid", gap: 2 }}>
            {event.status === "cancelled" && (
              <Alert severity="info">
                Cancelled{event.cancelReason ? `: ${event.cancelReason}` : ""}.
                {event.cancellationFee ? ` Late cancellation fee: ${formatMoney(event.cancellationFee, event.currency)}.` : ""}
              </Alert>
            )}
            {event.status === "rejected" && event.rejectionReason && (
              <Alert severity="warning"><strong>Changes needed:</strong> {event.rejectionReason}</Alert>
            )}
            {event.code && (
              <SectionCard title="Private code" subtitle="Share it with the people you invite">
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Typography sx={{ fontFamily: mono, fontSize: 28, letterSpacing: "0.12em", color: "ev.ink" }}>{event.code}</Typography>
                  <Tooltip title="Copy code">
                    <IconButton aria-label="Copy code" onClick={() => { navigator.clipboard?.writeText(event.code); toast.success("Code copied"); }}>
                      <ContentCopy fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </SectionCard>
            )}
            <SectionCard title="Review checks"
              subtitle={event.checksTotal ? (event.status === "pending" ? "An admin will look at the failed checks" : "From your last submission")
                : "Run when you submit"}>
              {event.checksTotal ? <ChecksReport checks={event.checks} compact /> : (
                <Typography variant="body2" color="text.secondary">
                  When you submit, we check things like how long your account has existed, past events and the description.
                  If everything passes, the event goes live straight away.
                </Typography>
              )}
            </SectionCard>
          </Box>
        )}
      </Box>

      {!isNew && ["approved", "cancelled", "completed"].includes(event.status) && (
        <Box sx={{ mt: 2 }}><GuestList eventId={event.id} canCheckIn={event.status !== "cancelled"} /></Box>
      )}

      <Dialog open={confirm === "delete"} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete this draft?</DialogTitle>
        <DialogContent>
          <DialogContentText>The draft is removed. This can't be undone.</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={() => setConfirm(null)}>Keep it</Button>
          <Button variant="contained" color="error" disabled={remove.isPending} onClick={() => remove.mutate()}>Delete draft</Button>
        </DialogActions>
      </Dialog>
      {!isNew && (
        <CancelEventDialog eventId={id} open={confirm === "cancel"} onClose={() => setConfirm(null)}
          onConfirm={(reason) => cancel.mutate(reason)} pending={cancel.isPending} />
      )}
    </>
  );
}
