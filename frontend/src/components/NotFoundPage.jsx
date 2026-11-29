import { Box, Button, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

import Logo from "./Logo";

export default function NotFoundPage() {
  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 3, textAlign: "center" }}>
      <Box>
        <Logo />
        <Typography variant="h2" component="h1" sx={{ mt: 4, mb: 1 }}>This page doesn't exist</Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>The link may be old, or the address has a typo.</Typography>
        <Button component={RouterLink} to="/" variant="contained">Go to your dashboard</Button>
      </Box>
    </Box>
  );
}
