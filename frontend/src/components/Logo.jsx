import { Box, Typography } from "@mui/material";

import { colors } from "../theme";

/** Ticket-shaped mark + wordmark. `light` for dark backgrounds. */
export default function Logo({ light = false, size = 28 }) {
  return (
    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill={light ? "#fff" : colors.indigo} />
        <path d="M9 9h14v4a3 3 0 0 0 0 6v4H9v-4a3 3 0 0 0 0-6z" fill={colors.marigold} />
      </svg>
      <Typography
        component="span"
        sx={{
          fontFamily: '"Bricolage Grotesque", sans-serif',
          fontWeight: 700,
          fontSize: size * 0.8,
          letterSpacing: "-0.02em",
          color: light ? "#fff" : colors.indigo,
        }}
      >
        Evenza
      </Typography>
    </Box>
  );
}
