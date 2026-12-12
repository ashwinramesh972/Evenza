import GavelOutlined from "@mui/icons-material/GavelOutlined";
import {
  Box,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Skeleton,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { errorMessage } from "../../../services/api";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import StatusPill from "../../../shared/components/ui/StatusPill";
import { formatDate } from "../../events/data/eventOptions";
import { decideAppeal, listAppeals } from "../services/appealsService";

const STATUS_PILL = {
  open: { variant: "attention", label: "Waiting" },
  accepted: { variant: "soft", tone: "success", label: "Unbanned" },
  rejected: { variant: "outlined", label: "Rejected" },
};

export default function AppealsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("open");
  const [deciding, setDeciding] = useState(null); // { appeal, accept }
  const [note, setNote] = useState("");

  const query = useQuery({ queryKey: ["appeals", status], queryFn: () => listAppeals({ status }), placeholderData: keepPreviousData });
  const decide = useMutation({
    mutationFn: () => decideAppeal(deciding.appeal.id, deciding.accept, note.trim()),
    onSuccess: () => {
      toast.success(deciding.accept ? `${deciding.appeal.userName} is unbanned` : "Appeal rejected");
      queryClient.invalidateQueries({ queryKey: ["appeals"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setDeciding(null);
      setNote("");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const appeals = query.data?.appeals ?? [];

  return (
    <>
      <PageHeader title="Appeals" subtitle="Banned users asking to be let back in. Accepting lifts the ban and emails them." />
      <ToggleButtonGroup exclusive size="small" value={status} onChange={(_e, v) => v && setStatus(v)} sx={{ mb: 2 }} aria-label="Which appeals">
        <ToggleButton value="open">Waiting{query.data ? ` (${query.data.open})` : ""}</ToggleButton>
        <ToggleButton value="accepted">Accepted</ToggleButton>
        <ToggleButton value="rejected">Rejected</ToggleButton>
        <ToggleButton value="all">All</ToggleButton>
      </ToggleButtonGroup>

      <Box sx={{ display: "grid", gap: 1.5 }}>
        {query.isLoading && <Skeleton variant="rounded" height={140} sx={{ borderRadius: "20px" }} />}
        {appeals.map((a) => {
          const pill = STATUS_PILL[a.status];
          return (
            <Card key={a.id} sx={{ p: 2.5, display: "grid", gap: 1.25 }}>
              <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
                <Box sx={{ flex: 1, minWidth: 200 }}>
                  <Typography sx={{ fontWeight: 500, color: "ev.ink" }}>{a.userName}</Typography>
                  <Typography variant="body2" color="text.secondary">{a.userEmail} · sent {formatDate(a.createdAt)}</Typography>
                </Box>
                <StatusPill variant={pill.variant} tone={pill.tone}>{pill.label}</StatusPill>
              </Box>
              {a.banReason && <Typography variant="body2" color="text.secondary">Banned for: {a.banReason}</Typography>}
              <Typography variant="body2" sx={{ color: "ev.text", whiteSpace: "pre-line", bgcolor: "ev.sunken", p: 1.5, borderRadius: "12px" }}>
                {a.message}
              </Typography>
              {a.adminNote && <Typography variant="body2" color="text.secondary">Note: {a.adminNote}</Typography>}
              {a.status === "open" && (
                <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
                  <Button variant="outlined" onClick={() => setDeciding({ appeal: a, accept: false })}>Reject</Button>
                  <Button variant="contained" onClick={() => setDeciding({ appeal: a, accept: true })}>Unban</Button>
                </Box>
              )}
            </Card>
          );
        })}
      </Box>
      {!query.isLoading && appeals.length === 0 && (
        <Card><EmptyState icon={<GavelOutlined />} title={status === "open" ? "No appeals waiting" : "Nothing here"}>
          Banned users can appeal from the login page.
        </EmptyState></Card>
      )}

      <Dialog open={!!deciding} onClose={() => setDeciding(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{deciding?.accept ? `Unban ${deciding?.appeal.userName}?` : "Reject this appeal?"}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {deciding?.accept ? "They can log in straight away. We'll email them." : "The ban stays. They can appeal again in 7 days."}
          </DialogContentText>
          <TextField label="Note to the user (optional)" fullWidth multiline minRows={2} value={note}
            onChange={(e) => setNote(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={() => setDeciding(null)}>Back</Button>
          <Button variant="contained" color={deciding?.accept ? "primary" : "error"} disabled={decide.isPending} onClick={() => decide.mutate()}>
            {deciding?.accept ? "Unban" : "Reject appeal"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
