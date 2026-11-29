import Add from "@mui/icons-material/Add";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import NotificationsNoneOutlined from "@mui/icons-material/NotificationsNoneOutlined";
import TaskAltOutlined from "@mui/icons-material/TaskAltOutlined";
import { Box, Button, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import SectionCard, { CardAction } from "../../../shared/components/ui/SectionCard";
import StatCard from "../../../shared/components/ui/StatCard";
import { greeting } from "../../../shared/utils/greeting";
import { mySummary } from "../../events/services/eventsService";
import { brand } from "../../../theme";

// These really are sequential, so they're numbered.
const STEPS = [
  { title: "Create the event", body: "Title, date, place, capacity, and whether it's free or paid." },
  { title: "Get it approved", body: "Trusted hosts are approved instantly. New hosts get a quick manual check." },
  { title: "Share and fill seats", body: "Guests join or buy tickets. When it's full, new guests go on the waitlist." },
];

export default function CreatorHome() {
  const { user } = useAuth();
  const summary = useQuery({ queryKey: ["my-events", "summary"], queryFn: mySummary });
  const c = summary.data ?? {};
  const hosted = Object.values(c).reduce((s, n) => s + n, 0);
  const needsYou = (c.rejected ?? 0) + (c.draft ?? 0);
  return (
    <>
      <PageHeader
        greeting
        title={greeting(user.fullName)}
        subtitle={hosted ? `${c.approved ?? 0} live, ${c.pending ?? 0} in review, ${c.draft ?? 0} drafts.` : "You haven't hosted anything yet. Here's how it works."}
        actions={<Button variant="contained" startIcon={<Add />} component={RouterLink} to="/host/events/new">New event</Button>}
      />
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "repeat(3, 1fr)" }, mb: 2 }}>
        <StatCard label="Live events" value={c.approved ?? 0} sub={`${c.completed ?? 0} completed`} icon={<CalendarMonthOutlined />} loading={summary.isLoading} />
        <StatCard label="In review" value={c.pending ?? 0} sub="checked by an admin" icon={<ConfirmationNumberOutlined />} loading={summary.isLoading} />
        <StatCard label="Needs you" value={needsYou} sub={needsYou ? `${c.rejected ?? 0} need changes · ${c.draft ?? 0} drafts` : "all clear"}
          icon={<NotificationsNoneOutlined />} attention={needsYou > 0} loading={summary.isLoading} />
      </Box>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "7fr 5fr" } }}>
        <SectionCard title="How hosting works" subtitle="From draft to a full room">
          <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1 }}>
            {STEPS.map((step, i) => (
              <Box component="li" key={step.title} sx={{ display: "flex", gap: 2, p: 1.5, borderRadius: "14px", bgcolor: "ev.sunken" }}>
                <Typography variant="metric" sx={{ color: brand.orange600, fontSize: 24, width: 20 }}>{i + 1}</Typography>
                <Box>
                  <Typography variant="h3" component="h3" sx={{ color: "ev.ink" }}>{step.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{step.body}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </SectionCard>
        <SectionCard title="Needs you" subtitle="Drafts and events that need changes" action={<CardAction to="/host/events">My events</CardAction>}>
          <EmptyState compact icon={<TaskAltOutlined />} title={needsYou ? `${needsYou} event${needsYou === 1 ? "" : "s"} to finish` : "Nothing waiting"}>
            {needsYou ? "Open My events to finish your drafts or fix what the admin asked for." : "Events that need your attention will show up here."}
          </EmptyState>
        </SectionCard>
      </Box>
    </>
  );
}
