import BlockOutlined from "@mui/icons-material/BlockOutlined";
import GroupOutlined from "@mui/icons-material/GroupOutlined";
import PersonAddAltOutlined from "@mui/icons-material/PersonAddAltOutlined";
import { Box, Link, Skeleton } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import PageHeader from "../../../shared/components/PageHeader";
import Gauge from "../../../shared/components/ui/Gauge";
import HighlightCard from "../../../shared/components/ui/HighlightCard";
import SectionCard, { CardAction } from "../../../shared/components/ui/SectionCard";
import StatCard from "../../../shared/components/ui/StatCard";
import TrendChart from "../../../shared/components/ui/TrendChart";
import { greeting } from "../../../shared/utils/greeting";
import { countByDay, DAY_MS } from "../../../shared/utils/stats";
import { GAUGE_COLORS } from "../../../theme";
import { listAppeals } from "../../admin/services/appealsService";
import { listUsers } from "../../auth/services/authService";

export default function AdminHome() {
  const { user } = useAuth();
  // small platform for now: one page of up to 100 users is enough for these numbers
  const usersQuery = useQuery({ queryKey: ["users", "overview"], queryFn: () => listUsers({ perPage: 100 }) });
  const appealsQuery = useQuery({ queryKey: ["appeals", "open-count"], queryFn: () => listAppeals({ status: "open", perPage: 1 }) });
  const openAppeals = appealsQuery.data?.open ?? 0;
  const users = useMemo(() => usersQuery.data?.users ?? [], [usersQuery.data]);
  const [now] = useState(() => Date.now());
  const total = usersQuery.data?.pagination.total_records ?? 0;

  const stats = useMemo(() => {
    const banned = users.filter((u) => u.isBanned).length;
    const hosts = users.filter((u) => u.roles.includes("creator")).length;
    const joiners = users.filter((u) => u.roles.includes("joiner")).length;
    const weekAgo = now - 7 * DAY_MS;
    const active = users.filter((u) => u.lastLoginAt && new Date(u.lastLoginAt) > weekAgo).length;
    const series = countByDay(users, 14, new Date(now));
    const newThisWeek = series.slice(-7).reduce((s, d) => s + d.value, 0);
    return { banned, hosts, joiners, active, series, newThisWeek, activePct: users.length ? Math.round((active / users.length) * 100) : 0 };
  }, [users, now]);

  const loading = usersQuery.isLoading;

  return (
    <>
      <PageHeader greeting title={greeting(user.fullName)}
        subtitle={loading ? "Loading the latest numbers…" : `${total} people on Evenza. ${stats.newThisWeek} joined this week.`} />

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "repeat(3, 1fr)" }, mb: 2 }}>
        <StatCard label="Registered users" value={total} sub={`${stats.hosts} hosts · ${stats.joiners} attendees`} icon={<GroupOutlined />}
          bars={stats.series.slice(-5).map((d) => d.value + 1)} loading={loading} />
        <StatCard label="New this week" value={stats.newThisWeek} sub="sign-ups in the last 7 days" icon={<PersonAddAltOutlined />} loading={loading} />
        <StatCard label="Banned" value={stats.banned} icon={<BlockOutlined />} attention={openAppeals > 0} loading={loading}
          sub={openAppeals ? <Link component={RouterLink} to="/admin/appeals">{openAppeals} {openAppeals === 1 ? "appeal" : "appeals"} waiting</Link>
            : stats.banned ? "no appeals waiting" : "nobody banned"} />
      </Box>

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "repeat(3, 1fr)" } }}>
        <SectionCard title="Accounts" action={<CardAction to="/admin/users">View all</CardAction>}>
          {loading ? <Skeleton variant="circular" width={180} height={180} sx={{ mx: "auto" }} /> : (
            <Gauge value={total} label="accounts" parts={[
              { label: "Attendees", value: stats.joiners, color: GAUGE_COLORS.good },
              { label: "Hosts", value: stats.hosts, color: GAUGE_COLORS.mid },
              { label: "Banned", value: stats.banned, color: GAUGE_COLORS.bad },
            ]} />
          )}
        </SectionCard>
        <SectionCard title="Sign-ups" subtitle="Last 14 days">
          {loading ? <Skeleton height={140} /> : <TrendChart data={stats.series} unit="sign-ups" height={170} />}
        </SectionCard>
        <HighlightCard title="Active this week" value={loading ? "–" : stats.activePct} suffix="%"
          delta={`${stats.active} of ${users.length} logged in during the last 7 days`}>
          {!loading && <TrendChart data={stats.series} unit="sign-ups" inverted height={110} />}
        </HighlightCard>
      </Box>
    </>
  );
}
