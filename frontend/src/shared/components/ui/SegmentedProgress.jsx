import { Box, Typography } from "@mui/material";

import { brand } from "../../../theme";

/**
 * Segmented bar (ref 3 "2 of 5 gates"). `segments` is a list of "passed" | "failed" | "pending".
 * Label defaults to "<passed> of <total> <noun>".
 */
export default function SegmentedProgress({ segments, noun = "checks", label }) {
  const passed = segments.filter((s) => s === "passed").length;
  const text = label ?? `${passed} of ${segments.length} ${noun}`;
  const color = { passed: brand.blue600, failed: brand.danger, pending: "ev.border" };

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <Box sx={{ display: "flex", gap: "4px", flex: 1 }} role="img" aria-label={text}>
        {segments.map((s, i) => (
          <Box key={i} sx={{ flex: 1, height: 4, borderRadius: 999, bgcolor: color[s] }} />
        ))}
      </Box>
      <Typography variant="caption" sx={{ color: "ev.text", whiteSpace: "nowrap" }}>{text}</Typography>
    </Box>
  );
}
