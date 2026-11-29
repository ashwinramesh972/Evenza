import { Box, Card, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

import Logo from "../../../components/Logo";
import { brand } from "../../../theme";

/*
 * Grey canvas. Left: an orange panel with a white event ticket (notches + tear line).
 * Right: the form in a white card. The panel hides on small screens.
 */

const NOTCH = 14;

function Ticket() {
  return (
    <Box aria-hidden="true" sx={{ width: 340, bgcolor: "#fff", color: "#111318", borderRadius: "22px", transform: "rotate(-3deg)",
      boxShadow: "0 30px 60px -24px rgba(80,30,0,.45)" }}>
      <Box sx={{ p: 3.5, pb: 2.5 }}>
        <Typography sx={{ color: "#6E727D", fontSize: 13 }}>Sat, 14 Dec · 6:30 pm</Typography>
        <Typography sx={{ mt: 1, mb: 0.5, fontSize: 30, fontWeight: 600, lineHeight: 1.05, letterSpacing: "-0.02em" }}>
          Fort Kochi Jazz Night
        </Typography>
        <Typography sx={{ color: "#6E727D" }}>Kashi Art Café, Kochi</Typography>
      </Box>
      <Box sx={{ position: "relative", height: NOTCH * 2, mx: `-${NOTCH}px`,
        "&::before, &::after": { content: '""', position: "absolute", top: 0, width: NOTCH * 2, height: NOTCH * 2, borderRadius: "50%", bgcolor: brand.orange600 },
        "&::before": { left: 0 }, "&::after": { right: 0 } }}>
        <Box sx={{ position: "absolute", top: "50%", left: NOTCH * 2 + 6, right: NOTCH * 2 + 6, borderTop: "2px dashed #E3E5EA" }} />
      </Box>
      <Box sx={{ p: 3.5, pt: 2, display: "flex", justifyContent: "space-between", alignItems: "end" }}>
        <Box>
          <Typography sx={{ fontSize: 12, color: "#6E727D" }}>Admits</Typography>
          <Typography sx={{ fontSize: 18, fontWeight: 600 }}>1 guest</Typography>
        </Box>
        <Box sx={{ textAlign: "right" }}>
          <Typography sx={{ fontSize: 12, color: "#6E727D" }}>Ticket</Typography>
          <Typography sx={{ fontSize: 18, fontWeight: 500, fontFamily: '"Geist Mono", monospace' }}>K7Q-2XM</Typography>
        </Box>
      </Box>
    </Box>
  );
}

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default", display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
      gap: 1.5, p: 1.5 }}>
      <Box sx={{ display: { xs: "none", md: "flex" }, flexDirection: "column", justifyContent: "space-between", bgcolor: brand.orange600,
        color: "#fff", borderRadius: "24px", p: 5, overflow: "hidden" }}>
        <RouterLink to="/" aria-label="Evenza home" style={{ textDecoration: "none" }}>
          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
            <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="9" fill="#fff" />
              <path d="M9 9h14v4a3 3 0 0 0 0 6v4H9v-4a3 3 0 0 0 0-6z" fill={brand.orange600} />
            </svg>
            <Typography sx={{ color: "#fff", fontWeight: 600, fontSize: 19 }}>Evenza</Typography>
          </Box>
        </RouterLink>
        <Box sx={{ display: "grid", placeItems: "center", py: 6 }}><Ticket /></Box>
        <Typography sx={{ maxWidth: 400, color: "rgba(255,255,255,.9)", fontSize: 17, lineHeight: 1.5 }}>
          Host meetups, concerts and classes. Sell tickets, run the waitlist, and chat with the people who come.
        </Typography>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Card sx={{ width: "100%", maxWidth: 460, p: { xs: 3, sm: 5 }, borderRadius: "24px" }}>
          <Box sx={{ display: { md: "none" }, mb: 3 }}><Logo /></Box>
          <Typography variant="h1" component="h1" sx={{ color: "ev.ink", mb: 0.75, fontSize: 28 }}>{title}</Typography>
          {subtitle && <Typography color="text.secondary" sx={{ mb: 3.5, fontSize: 15 }}>{subtitle}</Typography>}
          {children}
        </Card>
      </Box>
    </Box>
  );
}
