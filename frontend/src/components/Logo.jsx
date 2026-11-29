import { Box, Typography } from "@mui/material";

import { brand } from "../theme";

/** Orange rounded square with a ticket cut-out + wordmark. `light` = white text for dark/orange backgrounds. */
export default function Logo({ light = false, size = 28 }) {
  return (
    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill={brand.orange600} />
        <path d="M9 9h14v4a3 3 0 0 0 0 6v4H9v-4a3 3 0 0 0 0-6z" fill="#fff" />
      </svg>
      <Typography component="span" sx={{ fontWeight: 600, fontSize: size * 0.62, letterSpacing: "-0.01em",
        color: light ? "#fff" : "ev.ink" }}>
        Evenza
      </Typography>
    </Box>
  );
}
