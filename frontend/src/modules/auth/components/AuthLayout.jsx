import { Box, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

import Logo from "../../../components/Logo";
import { colors } from "../../../theme";

/*
 * Split screen. The left panel is the one bold element in the app: an event
 * ticket with a perforated tear line. Hidden on small screens.
 */

// tear line: notches cut into both edges + a dashed line between them
const NOTCH = 14;
const tearLine = {
  position: "relative",
  height: NOTCH * 2,
  mx: `-${NOTCH}px`,
  "&::before, &::after": {
    content: '""',
    position: "absolute",
    top: 0,
    width: NOTCH * 2,
    height: NOTCH * 2,
    borderRadius: "50%",
    bgcolor: colors.indigo,
  },
  "&::before": { left: 0 },
  "&::after": { right: 0 },
};
const dashes = {
  position: "absolute",
  top: "50%",
  left: NOTCH * 2 + 6,
  right: NOTCH * 2 + 6,
  borderTop: `2px dashed ${colors.line}`,
};

function Ticket() {
  return (
    <Box
      sx={{
        width: 340,
        bgcolor: colors.paper,
        color: colors.ink,
        borderRadius: 4,
        transform: "rotate(-3deg)",
        boxShadow: "0 30px 60px -20px rgba(0,0,0,.45)",
      }}
      aria-hidden="true"
    >
      <Box sx={{ p: 3.5, pb: 2.5 }}>
        <Typography sx={{ color: colors.muted, fontSize: 14 }}>Sat, 14 Dec · 6:30 pm</Typography>
        <Typography variant="h3" sx={{ mt: 1, mb: 0.5, color: colors.indigo, lineHeight: 1 }}>
          Fort Kochi Jazz Night
        </Typography>
        <Typography sx={{ color: colors.muted }}>Kashi Art Café, Kochi</Typography>
      </Box>

      <Box sx={tearLine}>
        <Box sx={dashes} />
      </Box>

      <Box sx={{ p: 3.5, pt: 2, display: "flex", justifyContent: "space-between", alignItems: "end" }}>
        <Box>
          <Typography sx={{ fontSize: 13, color: colors.muted }}>Admits</Typography>
          <Typography variant="h5">1 guest</Typography>
        </Box>
        <Box sx={{ textAlign: "right" }}>
          <Typography sx={{ fontSize: 13, color: colors.muted }}>Seat</Typography>
          <Typography variant="h5">Waitlist #3</Typography>
        </Box>
      </Box>
    </Box>
  );
}

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <Box sx={{ minHeight: "100vh", display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "space-between",
          bgcolor: colors.indigo,
          color: "#fff",
          p: 6,
          overflow: "hidden",
        }}
      >
        <RouterLink to="/" aria-label="Evenza home"><Logo light /></RouterLink>
        <Box sx={{ display: "grid", placeItems: "center", py: 6 }}>
          <Ticket />
        </Box>
        <Typography sx={{ maxWidth: 380, color: "rgba(255,255,255,.78)", fontSize: 18, lineHeight: 1.5 }}>
          Host meetups, concerts and classes. Sell tickets, run the waitlist, and chat with the people who come.
        </Typography>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", p: { xs: 3, sm: 6 } }}>
        <Box sx={{ width: "100%", maxWidth: 420 }}>
          <Box sx={{ display: { md: "none" }, mb: 4 }}><Logo /></Box>
          <Typography variant="h2" component="h1" sx={{ mb: 1 }}>{title}</Typography>
          {subtitle && <Typography color="text.secondary" sx={{ mb: 4 }}>{subtitle}</Typography>}
          {children}
        </Box>
      </Box>
    </Box>
  );
}
