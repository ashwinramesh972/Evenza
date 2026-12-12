import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Skeleton, TextField, Typography } from "@mui/material";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { errorMessage, fieldErrors } from "../../../services/api";
import { appealStatus, submitAppeal } from "../services/authService";

const STATUS_TEXT = {
  open: "Your appeal is waiting for review. We'll email you when it's decided.",
  accepted: "Your appeal was accepted — try logging in again.",
  rejected: "Your last appeal was turned down.",
};

/** Opened from the login page after a "banned" answer, with the email and password already typed. */
export default function AppealDialog({ open, onClose, email, password }) {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const status = useQuery({ queryKey: ["appeal-status", email], queryFn: () => appealStatus({ email, password }), enabled: open });
  const send = useMutation({ mutationFn: () => submitAppeal({ email, password, message: message.trim() }), onSuccess: () => setSent(true) });

  const latest = status.data?.appeal;
  const waiting = latest?.status === "open";
  const problem = send.isError && (fieldErrors(send.error).message || errorMessage(send.error));

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Appeal your ban</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2 }}>
        {status.isLoading && <Skeleton variant="rounded" height={80} />}
        {status.data?.banReason && <Typography variant="body2" color="text.secondary">Reason given: {status.data.banReason}</Typography>}
        {sent ? (
          <Alert severity="success">Appeal sent. An admin will review it and you'll get an email with the decision.</Alert>
        ) : (
          <>
            {latest && (
              <Alert severity={latest.status === "rejected" ? "warning" : "info"}>
                {STATUS_TEXT[latest.status]}{latest.adminNote ? ` Note: ${latest.adminNote}` : ""}
              </Alert>
            )}
            {!waiting && (
              <Box sx={{ display: "grid", gap: 1 }}>
                <TextField label="Why should the ban be lifted?" multiline minRows={4} value={message} autoFocus
                  onChange={(e) => setMessage(e.target.value)} slotProps={{ htmlInput: { maxLength: 2000 } }}
                  helperText={`${message.trim().length}/2000 · at least 20 characters`} />
                {problem && <Alert severity="error">{problem}</Alert>}
              </Box>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={onClose}>Close</Button>
        {!sent && !waiting && (
          <Button variant="contained" disabled={message.trim().length < 20 || send.isPending} onClick={() => send.mutate()}>
            {send.isPending ? "Sending…" : "Send appeal"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
