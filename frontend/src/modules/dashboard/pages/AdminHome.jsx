import { Box, Button, Card, CardContent, Skeleton, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink } from "react-router-dom";

import PageHeader from "../../../shared/components/PageHeader";
import { listUsers } from "../../auth/services/authService";

function Count({ label, query, to }) {
  return (
    <Card>
      <CardContent sx={{ p: 3 }}>
        <Typography color="text.secondary">{label}</Typography>
        {query.isLoading ? (
          <Skeleton width={60} height={48} />
        ) : (
          <Typography variant="h3" component="p">{query.data?.pagination.total_records ?? "–"}</Typography>
        )}
        {to && <Button component={RouterLink} to={to} sx={{ mt: 1, ml: -1 }}>View</Button>}
      </CardContent>
    </Card>
  );
}

export default function AdminHome() {
  const all = useQuery({ queryKey: ["users", "count", "all"], queryFn: () => listUsers({ perPage: 1 }) });
  const banned = useQuery({ queryKey: ["users", "count", "banned"], queryFn: () => listUsers({ perPage: 1, banned: true }) });

  return (
    <>
      <PageHeader title="Admin" subtitle="People on Evenza. Event approvals and analytics arrive in later updates." />
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "repeat(2, minmax(0, 260px))" } }}>
        <Count label="Registered users" query={all} to="/admin/users" />
        <Count label="Banned users" query={banned} to="/admin/users?banned=true" />
      </Box>
    </>
  );
}
