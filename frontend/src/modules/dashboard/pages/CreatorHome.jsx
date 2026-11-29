import Add from "@mui/icons-material/Add";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import NotificationsNoneOutlined from "@mui/icons-material/NotificationsNoneOutlined";
import TaskAltOutlined from "@mui/icons-material/TaskAltOutlined";
import { Box, Button, Typography } from "@mui/material";

import { useAuth } from "../../../context/useAuth";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import SectionCard from "../../../shared/components/ui/SectionCard";
import StatCard from "../../../shared/components/ui/StatCard";
import { greeting } from "../../../shared/utils/greeting";
import { brand } from "../../../theme";

// These really are sequential, so they're numbered.
const STEPS = [
  { title: "Create the event", body: "Title, date, place, capacity, and whether it's free or paid." },
  { title: "Get it approved", body: "Trusted hosts are approved instantly. New hosts get a quick manual check." },
  { title: "Share and fill seats", body: "Guests join or buy tickets. When it's full, new guests go on the waitlist." },
];

export default function CreatorHome() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader
        greeting
        title={greeting(user.fullName)}
        subtitle="You haven't hosted anything yet. Here's how it works."
        actions={<Button variant="contained" startIcon={<Add />} disabled>New event</Button>}
      />
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { sm: "repeat(3, 1fr)" }, mb: 2 }}>
        <StatCard label="Upcoming events" value="0" sub="nothing scheduled" icon={<CalendarMonthOutlined />} />
        <StatCard label="Tickets sold (30 days)" value="0" sub="sales show up here" icon={<ConfirmationNumberOutlined />} />
        <StatCard label="Needs you" value="0" sub="all clear" icon={<NotificationsNoneOutlined />} attention />
      </Box>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "7fr 5fr" } }}>
        <SectionCard title="How hosting works" subtitle="Creating events opens in the next update">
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
        <SectionCard title="Needs you" subtitle="Approvals, seat holds and messages">
          <EmptyState compact icon={<TaskAltOutlined />} title="Nothing waiting">
            Things that need your attention, like a guest's seat hold about to expire, will show up here.
          </EmptyState>
        </SectionCard>
      </Box>
    </>
  );
}
