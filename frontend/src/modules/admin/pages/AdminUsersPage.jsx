import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  InputAdornment,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useSearchParams } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import { errorMessage } from "../../../services/api";
import PageHeader from "../../../shared/components/PageHeader";
import { ROLE_LABELS } from "../../../shared/utils/roles";
import { banUser, listUsers, unbanUser } from "../../auth/services/authService";

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Never";

function useDebounced(value, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

function BanDialog({ user, onClose }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const ban = useMutation({
    mutationFn: () => banUser(user.id, reason.trim()),
    onSuccess: () => {
      toast.success(`${user.fullName} is banned`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Ban {user.fullName}?</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          They'll be logged out everywhere and can't log in until you unban them. They see the reason when they try.
        </DialogContentText>
        <TextField label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 255 } }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button color="error" variant="contained" onClick={() => ban.mutate()} disabled={ban.isPending}>
          Ban user
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(20);
  const [banTarget, setBanTarget] = useState(null);
  const debouncedSearch = useDebounced(search);
  const filter = params.get("banned") === "true" ? "banned" : "all";

  const query = useQuery({
    queryKey: ["users", { search: debouncedSearch, page, perPage, filter }],
    queryFn: () => listUsers({
      search: debouncedSearch,
      page: page + 1,
      perPage,
      banned: filter === "banned" ? true : undefined,
    }),
    placeholderData: keepPreviousData,
  });

  const unban = useMutation({
    mutationFn: (u) => unbanUser(u.id),
    onSuccess: (u) => {
      toast.success(`${u.fullName} is unbanned`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const users = query.data?.users ?? [];
  const total = query.data?.pagination.total_records ?? 0;

  return (
    <>
      <PageHeader title="Users" subtitle="Everyone with an Evenza account." />

      <Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap" }}>
        <TextField
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          sx={{ maxWidth: 360 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> },
            htmlInput: { "aria-label": "Search users" } }}
        />
        <ToggleButtonGroup exclusive size="small" value={filter} aria-label="Filter users"
          onChange={(_e, v) => { if (v) { setParams(v === "banned" ? { banned: "true" } : {}); setPage(0); } }}>
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="banned">Banned</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {query.isError && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(query.error)}</Alert>}

      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Account type</TableCell>
              <TableCell>Last login</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right"><Box component="span" sx={{ position: "absolute", left: -9999 }}>Actions</Box></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id} hover>
                <TableCell>
                  <Typography fontWeight={600}>{u.fullName}</Typography>
                  <Typography variant="body2" color="text.secondary">{u.email}</Typography>
                </TableCell>
                <TableCell>{u.roles.map((r) => ROLE_LABELS[r] || r).join(", ")}</TableCell>
                <TableCell>{formatDate(u.lastLoginAt)}</TableCell>
                <TableCell>
                  {u.isBanned ? (
                    <Chip size="small" color="error" variant="outlined" label="Banned" title={u.banReason || ""} />
                  ) : (
                    <Chip size="small" color="success" variant="outlined" label="Active" />
                  )}
                </TableCell>
                <TableCell align="right">
                  {u.id !== me.id && (u.isBanned ? (
                    <Button size="small" onClick={() => unban.mutate(u)} disabled={unban.isPending}>Unban</Button>
                  ) : (
                    <Button size="small" color="error" onClick={() => setBanTarget(u)}>Ban</Button>
                  ))}
                </TableCell>
              </TableRow>
            ))}
            {!query.isLoading && users.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} sx={{ py: 6, textAlign: "center", color: "text.secondary" }}>
                  {search ? `No one matches "${search}".` : "No users here."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={total}
          page={page}
          rowsPerPage={perPage}
          rowsPerPageOptions={[10, 20, 50]}
          onPageChange={(_e, p) => setPage(p)}
          onRowsPerPageChange={(e) => { setPerPage(Number(e.target.value)); setPage(0); }}
        />
      </TableContainer>

      {banTarget && <BanDialog user={banTarget} onClose={() => setBanTarget(null)} />}
    </>
  );
}
