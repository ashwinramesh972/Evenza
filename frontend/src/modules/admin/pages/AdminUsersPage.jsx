import MoreHoriz from "@mui/icons-material/MoreHoriz";
import PersonSearchOutlined from "@mui/icons-material/PersonSearchOutlined";
import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useSearchParams } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import { errorMessage } from "../../../services/api";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import DataTable from "../../../shared/components/ui/DataTable";
import StatusPill from "../../../shared/components/ui/StatusPill";
import { ROLE_LABELS } from "../../../shared/utils/roles";
import { banUser, listUsers, unbanUser } from "../../auth/services/authService";

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "–";

// table column id -> auth-service sort field
const SORT_FIELDS = { name: "full_name", email: "email", lastLogin: "last_login_at", joined: "created_at" };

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
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button color="error" variant="contained" onClick={() => ban.mutate()} disabled={ban.isPending}>Ban user</Button>
      </DialogActions>
    </Dialog>
  );
}

function RowActions({ user, onBan, onUnban }) {
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <IconButton size="small" aria-label={`Actions for ${user.fullName}`} onClick={(e) => { e.stopPropagation(); setAnchor(e.currentTarget); }}>
        <MoreHoriz fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {user.isBanned ? (
          <MenuItem onClick={() => { setAnchor(null); onUnban(user); }}>Unban</MenuItem>
        ) : (
          <MenuItem sx={{ color: "error.main" }} onClick={() => { setAnchor(null); onBan(user); }}>Ban…</MenuItem>
        )}
      </Menu>
    </>
  );
}

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(20);
  const [sorting, setSorting] = useState([{ id: "joined", desc: true }]);
  const [banTarget, setBanTarget] = useState(null);
  const debouncedSearch = useDebounced(search);
  const filter = params.get("banned") === "true" ? "banned" : "all";
  const sort = sorting[0];

  const query = useQuery({
    queryKey: ["users", { search: debouncedSearch, page, perPage, filter, sort }],
    queryFn: () => listUsers({
      search: debouncedSearch,
      page: page + 1,
      perPage,
      banned: filter === "banned" ? true : undefined,
      sort: sort ? SORT_FIELDS[sort.id] : undefined,
      order: sort?.desc ? "desc" : "asc",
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

  const columns = useMemo(() => [
    {
      id: "name", accessorKey: "fullName", header: "Name", size: 220, meta: { label: "Name", hideable: false },
      cell: ({ row }) => <Typography sx={{ fontWeight: 500, color: "ev.ink", fontSize: 13.5 }} noWrap>{row.original.fullName}</Typography>,
    },
    { id: "email", accessorKey: "email", header: "Email", size: 240, meta: { label: "Email" } },
    {
      id: "roles", header: "Account type", size: 140, enableSorting: false, meta: { label: "Account type" },
      cell: ({ row }) => row.original.roles.map((r) => ROLE_LABELS[r] || r).join(", "),
    },
    {
      id: "status", header: "Status", size: 120, enableSorting: false, meta: { label: "Status" },
      cell: ({ row }) => row.original.isBanned
        ? <StatusPill variant="solid">Banned</StatusPill>
        : <StatusPill tone="success">Active</StatusPill>,
    },
    { id: "lastLogin", header: "Last login", size: 140, meta: { label: "Last login", mono: true, align: "right" },
      cell: ({ row }) => formatDate(row.original.lastLoginAt) },
    { id: "joined", header: "Joined", size: 130, meta: { label: "Joined", mono: true, align: "right" },
      cell: ({ row }) => formatDate(row.original.createdAt) },
    {
      id: "banReason", header: "Ban reason", size: 200, enableSorting: false, meta: { label: "Ban reason" },
      cell: ({ row }) => row.original.banReason || <Box component="span" sx={{ color: "text.disabled" }}>–</Box>,
    },
    {
      id: "actions", header: "", size: 64, enableSorting: false, enableResizing: false, meta: { label: "Actions", align: "right" },
      cell: ({ row }) => row.original.id !== me.id && (
        <RowActions user={row.original} onBan={setBanTarget} onUnban={(u) => unban.mutate(u)} />
      ),
    },
  ], [me.id, unban]);

  return (
    <>
      <PageHeader title="Users" subtitle="Everyone with an Evenza account." />

      {query.isError && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(query.error)}</Alert>}

      <DataTable
        tableKey="admin-users"
        eyebrow="Manage · Users"
        title={`${query.data?.pagination.total_records ?? 0} accounts`}
        columns={columns}
        data={query.data?.users ?? []}
        loading={query.isLoading}
        getRowId={(u) => u.id}
        sorting={sorting}
        onSortingChange={(updater) => { setSorting(updater); setPage(0); }}
        pagination={{
          page,
          perPage,
          total: query.data?.pagination.total_records ?? 0,
          onPageChange: setPage,
          onPerPageChange: (n) => { setPerPage(n); setPage(0); },
        }}
        toolbarExtra={(
          <>
            <TextField
              size="small"
              placeholder="Search name or email"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              sx={{ width: { xs: "100%", sm: 240 } }}
              slotProps={{
                input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> },
                htmlInput: { "aria-label": "Search users" },
              }}
            />
            <ToggleButtonGroup exclusive size="small" value={filter} aria-label="Filter users"
              onChange={(_e, v) => { if (v) { setParams(v === "banned" ? { banned: "true" } : {}); setPage(0); } }}>
              <ToggleButton value="all">All</ToggleButton>
              <ToggleButton value="banned">Banned</ToggleButton>
            </ToggleButtonGroup>
          </>
        )}
        empty={(
          <EmptyState compact icon={<PersonSearchOutlined />} title={search ? `No one matches "${search}"` : "No users here"}>
            {search ? "Check the spelling, or search by email instead." : "Banned users will appear here."}
          </EmptyState>
        )}
      />

      {banTarget && <BanDialog user={banTarget} onClose={() => setBanTarget(null)} />}
    </>
  );
}
