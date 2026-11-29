import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";
import HourglassEmptyOutlined from "@mui/icons-material/HourglassEmptyOutlined";
import { Box, Button } from "@mui/material";

import { useAuth } from "../../../context/useAuth";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import SectionCard from "../../../shared/components/ui/SectionCard";
import { greeting } from "../../../shared/utils/greeting";

export default function JoinerHome() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader greeting title={greeting(user.fullName)} subtitle="No events lined up yet. Your tickets and waitlist spots will show here." />
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "7fr 5fr" } }}>
        <SectionCard title="Next up" subtitle="Your upcoming events">
          <EmptyState icon={<ConfirmationNumberOutlined />} title="No tickets yet"
            action={<Button variant="contained" disabled startIcon={<ExploreOutlined />}>Browse events</Button>}>
            Join a free event or buy a ticket and it appears here with the date, place and your ticket code.
            Browsing opens in the next update.
          </EmptyState>
        </SectionCard>
        <SectionCard title="Waitlist" subtitle="Events you're queued for">
          <EmptyState compact icon={<HourglassEmptyOutlined />} title="Not on any waitlist">
            When an event is full you can join its waitlist. You'll move up automatically when someone leaves.
          </EmptyState>
        </SectionCard>
      </Box>
    </>
  );
}
