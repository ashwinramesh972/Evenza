import QrCode2 from "@mui/icons-material/QrCode2";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Skeleton,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { useAuth } from "../../../context/useAuth";
import { errorMessage } from "../../../services/api";
import SectionCard from "../../../shared/components/ui/SectionCard";
import SegmentedProgress from "../../../shared/components/ui/SegmentedProgress";
import { formatPrice } from "../../events/data/eventOptions";
import { getAvailability, joinEvent, leaveEvent, payTicket } from "../services/ticketsService";
import { HoldCountdown, TicketStatusPill } from "./TicketBits";
import TicketQrDialog from "./TicketQrDialog";

function SeatsBar({ availability }) {
  const { capacity, taken } = availability;
  // one segment per seat for small events, capped at 20 so big events still read as a bar
  const segments = Math.min(Math.max(capacity, 1), 20);
  const filled = capacity ? Math.round((taken / capacity) * segments) : 0;
  return (
    <SegmentedProgress segments={Array.from({ length: segments }, (_, i) => (i < filled ? "passed" : "pending"))}
      label={`${taken} of ${capacity} seats taken`} />
  );
}

/** Join / leave / pay box on the event page. */
export default function JoinPanel({ event }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [leaving, setLeaving] = useState(false);
  const [reason, setReason] = useState("");
  const [showTicket, setShowTicket] = useState(false);
  const isHost = user && String(user.id) === String(event.creatorId);

  const query = useQuery({ queryKey: ["availability", event.id], queryFn: () => getAvailability(event.id) });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["availability", event.id] });
    queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
  };

  const join = useMutation({
    mutationFn: () => joinEvent(event.id),
    onSuccess: ({ message }) => { refresh(); toast.success(message); },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const pay = useMutation({
    mutationFn: (ticketId) => payTicket(ticketId),
    onSuccess: ({ message }) => { refresh(); toast.success(message); },
    onError: (err) => { refresh(); toast.error(errorMessage(err)); },
  });
  const leave = useMutation({
    mutationFn: () => leaveEvent(event.id, reason.trim()),
    onSuccess: () => { refresh(); setLeaving(false); setReason(""); toast.success("You've left the event"); },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (query.isLoading) return <Skeleton variant="rounded" height={180} sx={{ borderRadius: "20px" }} />;
  if (query.isError) return null;

  const { availability, myTicket } = query.data;
  const started = new Date(event.startsAt) <= new Date();
  // the door stays open while it's on, so the ticket is still shown after the start
  const endsAt = event.endsAt ? new Date(event.endsAt) : new Date(new Date(event.startsAt).getTime() + 12 * 3600000);
  const ended = event.status === "completed" || endsAt <= new Date();
  const live = event.status === "approved" && !started;
  const full = availability.left === 0;

  let body;
  if (isHost) {
    body = <Typography variant="body2" color="text.secondary">You're hosting this event.</Typography>;
  } else if (myTicket?.status === "confirmed" && ended) {
    body = (
      <Typography variant="body2" color="text.secondary">
        {myTicket.checkedInAt ? "You went — thanks for coming. Leave a review below." : "This event has ended."}
      </Typography>
    );
  } else if (myTicket?.status === "confirmed") {
    body = (
      <Box sx={{ display: "grid", gap: 1.5 }}>
        <Typography variant="body2" color="text.secondary">
          {myTicket.checkedInAt ? "You're checked in. Enjoy!" : "You're going. We'll remind you the day before and an hour before."}
        </Typography>
        {!myTicket.checkedInAt && (
          <Button variant="contained" startIcon={<QrCode2 />} onClick={() => setShowTicket(true)}>Show ticket</Button>
        )}
      </Box>
    );
  } else if (myTicket?.status === "pending_payment") {
    body = (
      <Box sx={{ display: "grid", gap: 1 }}>
        <HoldCountdown until={myTicket.heldUntil} />
        <Button variant="contained" color="secondary" size="large" disabled={pay.isPending} onClick={() => pay.mutate(myTicket.id)}>
          {pay.isPending ? "Paying…" : `Pay ${formatPrice(event)}`}
        </Button>
        <Typography variant="caption" color="text.secondary">
          Test mode: paying confirms the seat straight away. Card checkout arrives with payments.
        </Typography>
      </Box>
    );
  } else if (myTicket?.status === "waitlisted") {
    body = (
      <Typography variant="body2" color="text.secondary">
        You're #{myTicket.waitlistPosition} in line. If a seat opens up we'll move you in and email you
        {event.isPaid ? " — you'll then have up to 24 hours to pay." : "."}
      </Typography>
    );
  } else if (live) {
    body = (
      <Button variant="contained" color="secondary" size="large" fullWidth disabled={join.isPending} onClick={() => join.mutate()}>
        {join.isPending ? "Joining…" : full ? "Join the waitlist" : event.isPaid ? `Get a ticket · ${formatPrice(event)}` : "Join event"}
      </Button>
    );
  } else {
    body = <Typography variant="body2" color="text.secondary">{started ? "This event has started." : "Joining is closed."}</Typography>;
  }

  return (
    <SectionCard title={myTicket ? <TicketStatusPill status={myTicket.status} position={myTicket.waitlistPosition} /> : "Your spot"}
      subtitle={full ? `Full${availability.waitlist ? ` · ${availability.waitlist} on the waitlist` : ""}`
        : `${availability.left} ${availability.left === 1 ? "seat" : "seats"} left`}>
      <Box sx={{ display: "grid", gap: 2 }}>
        <SeatsBar availability={availability} />
        {body}
        {myTicket && live && (
          <Button variant="text" color="inherit" onClick={() => setLeaving(true)} sx={{ justifySelf: "start", ml: -1 }}>
            {myTicket.status === "waitlisted" ? "Leave the waitlist" : "Give up my seat"}
          </Button>
        )}
      </Box>

      <TicketQrDialog open={showTicket} onClose={() => setShowTicket(false)} ticket={myTicket} event={event} holder={user?.fullName} />

      <Dialog open={leaving} onClose={() => setLeaving(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{myTicket?.status === "waitlisted" ? "Leave the waitlist?" : "Give up your seat?"}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {myTicket?.status === "waitlisted" ? "You'll lose your place in line."
              : "Your seat goes to the next person on the waitlist. You can join again later if seats are still open."}
          </DialogContentText>
          <TextField label="Reason (optional)" fullWidth multiline minRows={2} value={reason}
            onChange={(e) => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 300 } }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={() => setLeaving(false)}>Keep it</Button>
          <Button variant="contained" color="error" disabled={leave.isPending} onClick={() => leave.mutate()}>
            {myTicket?.status === "waitlisted" ? "Leave waitlist" : "Give up seat"}
          </Button>
        </DialogActions>
      </Dialog>
    </SectionCard>
  );
}
