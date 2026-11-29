import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import { Button } from "@mui/material";

import { useAuth } from "../../../context/useAuth";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";

const firstName = (name) => name.split(" ")[0];

export default function JoinerHome() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title={`Hi, ${firstName(user.fullName)}`} subtitle="Your upcoming events and tickets show up here." />
      <EmptyState
        icon={<ConfirmationNumberOutlined />}
        title="No tickets yet"
        action={<Button variant="contained" disabled>Browse events</Button>}
      >
        When you join a free event or buy a ticket, it appears here with the date, place and your
        spot on the waitlist. Browsing events opens in the next update.
      </EmptyState>
    </>
  );
}
