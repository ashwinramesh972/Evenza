import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton,
  TextField,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { errorMessage } from "../../../services/api";
import { cancelPreview } from "../services/eventsService";

const money = (amount, currency) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR", maximumFractionDigits: 2 }).format(amount);

/** Confirm dialog that shows what cancelling costs before the host commits to it. */
export default function CancelEventDialog({ eventId, open, onClose, onConfirm, pending }) {
  const [reason, setReason] = useState("");
  const query = useQuery({ queryKey: ["cancel-preview", eventId], queryFn: () => cancelPreview(eventId), enabled: open,
    staleTime: 0 });
  const t = query.data;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Cancel this event?</DialogTitle>
      <DialogContent>
        {query.isLoading && <Skeleton variant="rounded" height={120} />}
        {query.isError && <Alert severity="error">{errorMessage(query.error)}</Alert>}
        {t && (
          <Box sx={{ display: "grid", gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              It's taken off the listings{t.attendees ? ` and ${t.attendees} ${t.attendees === 1 ? "person is" : "people are"} emailed` : ""}.
              Anyone who paid gets a full refund.
            </Typography>
            {t.fee > 0 ? (
              <Alert severity="warning">
                It starts in {Math.floor(t.hoursLeft)} hours, so a late cancellation fee applies:{" "}
                <strong>{t.feePercent}% of the ticket price × {t.paidSeats} paid {t.paidSeats === 1 ? "ticket" : "tickets"} = {money(t.fee, t.currency)}</strong>.
              </Alert>
            ) : t.feePercent > 0 ? (
              <Alert severity="info">It's within {t.feePercent === 100 ? 24 : t.feePercent === 75 ? 48 : 72} hours of the start, but no tickets are paid for, so there's no fee.</Alert>
            ) : null}
            {t.warning && <Alert severity={t.flagged ? "error" : "warning"}>{t.warning}</Alert>}
            <TextField label="Reason (sent to guests, optional)" fullWidth multiline minRows={2} value={reason}
              onChange={(e) => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={onClose}>Keep it</Button>
        <Button variant="contained" color="error" disabled={!t || pending} onClick={() => onConfirm(reason.trim())}>
          {pending ? "Cancelling…" : t?.fee > 0 ? `Cancel and pay ${money(t.fee, t.currency)}` : "Cancel event"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
