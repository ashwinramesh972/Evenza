import { Box, Button, Card, CardContent, Typography } from "@mui/material";

import { useAuth } from "../../../context/useAuth";
import PageHeader from "../../../shared/components/PageHeader";
import { colors } from "../../../theme";

// These really are sequential, so they're numbered.
const STEPS = [
  { title: "Create the event", body: "Title, date, place, capacity, and whether it's free or paid." },
  { title: "Get it approved", body: "An admin checks new events before they go public. Usually same day." },
  { title: "Share and fill seats", body: "Guests join or buy tickets. When it's full, new guests go on the waitlist." },
];

export default function CreatorHome() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader
        title={`Hi, ${user.fullName.split(" ")[0]}`}
        subtitle="You haven't hosted anything yet. Here's how it works."
        action={<Button variant="contained" color="secondary" disabled>Create event</Button>}
      />
      <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 2, gridTemplateColumns: { md: "repeat(3, 1fr)" } }}>
        {STEPS.map((step, i) => (
          <Card component="li" key={step.title}>
            <CardContent sx={{ p: 3 }}>
              <Typography sx={{ fontFamily: '"Bricolage Grotesque"', fontWeight: 700, fontSize: 32, color: colors.marigold, lineHeight: 1 }}>
                {i + 1}
              </Typography>
              <Typography variant="h6" component="h2" sx={{ mt: 1.5, mb: 0.75 }}>{step.title}</Typography>
              <Typography color="text.secondary">{step.body}</Typography>
            </CardContent>
          </Card>
        ))}
      </Box>
      <Typography color="text.secondary" sx={{ mt: 3 }}>
        Creating events opens in the next update.
      </Typography>
    </>
  );
}
