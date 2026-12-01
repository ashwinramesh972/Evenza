import FlagOutlined from "@mui/icons-material/FlagOutlined";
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
import { Link as RouterLink } from "react-router-dom";

import { errorMessage } from "../../../services/api";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import StatusPill from "../../../shared/components/ui/StatusPill";
import { formatDate } from "../../events/data/eventOptions";
import { hostFlags, resolveHostFlag } from "../services/hostFlagsService";

export default function HostFlagsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("open");
  const [resolving, setResolving] = useState(null);
  const [note, setNote] = useState("");

  const query = useQuery({ queryKey: ["host-flags", status], queryFn: () => hostFlags({ status }),
    placeholderData: keepPreviousData });
  const resolve = useMutation({
    mutationFn: () => resolveHostFlag(resolving.id, note.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["host-flags"] });
      setResolving(null);
      setNote("");
      toast.success("Flag resolved");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const flags = query.data?.flags ?? [];

  return (
    <>
      <PageHeader title="Flagged hosts"
        subtitle="Hosts with 3 or more cancellations in 90 days. Nothing happens to them automatically — you decide." />
      <ToggleButtonGroup exclusive size="small" value={status} onChange={(_e, v) => v && setStatus(v)} sx={{ mb: 2 }}
        aria-label="Which flags">
        <ToggleButton value="open">Open{query.data ? ` (${query.data.open})` : ""}</ToggleButton>
        <ToggleButton value="resolved">Resolved</ToggleButton>
        <ToggleButton value="all">All</ToggleButton>
      </ToggleButtonGroup>

      <Box sx={{ display: "grid", gap: 1.5 }}>
        {query.isLoading && <Skeleton variant="rounded" height={84} sx={{ borderRadius: "20px" }} />}
        {flags.map((f) => (
          <Card key={f.id} sx={{ p: 2, display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontWeight: 500, color: "ev.ink" }}>{f.creatorName}</Typography>
              <Typography variant="body2" color="text.secondary">{f.reason} · flagged {formatDate(f.createdAt)}</Typography>
              {f.resolvedAt && (
                <Typography variant="body2" color="text.secondary">Resolved {formatDate(f.resolvedAt)}: {f.resolutionNote}</Typography>
              )}
            </Box>
            <StatusPill variant={f.resolvedAt ? "outlined" : "attention"}>{f.resolvedAt ? "Resolved" : `${f.cancellations} cancellations`}</StatusPill>
            {!f.resolvedAt && (
              <>
                <Button variant="outlined" component={RouterLink} to="/admin/users">Open users</Button>
                <Button variant="contained" onClick={() => setResolving(f)}>Resolve</Button>
              </>
            )}
          </Card>
        ))}
      </Box>
      {!query.isLoading && flags.length === 0 && (
        <Card><EmptyState icon={<FlagOutlined />} title={status === "open" ? "No hosts need a look" : "Nothing here"}>
          Hosts show up here after their 3rd cancelled event in 90 days.
        </EmptyState></Card>
      )}

      <Dialog open={!!resolving} onClose={() => setResolving(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Resolve flag for {resolving?.creatorName}?</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Note what you decided. To ban the host, use the Users page — this only closes the flag.
          </DialogContentText>
          <TextField label="Note" fullWidth multiline minRows={2} value={note} autoFocus
            onChange={(e) => setNote(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={() => setResolving(null)}>Back</Button>
          <Button variant="contained" disabled={note.trim().length < 3 || resolve.isPending} onClick={() => resolve.mutate()}>
            Resolve flag
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
