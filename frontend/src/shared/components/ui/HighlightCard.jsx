import { Box, Card, Typography } from "@mui/material";

import { brand } from "../../../theme";

/** The one solid card per screen (ref 3 "Loops closed"). */
export default function HighlightCard({ title, value, suffix, delta, children, sx }) {
  return (
    <Card sx={{ p: 2.5, bgcolor: `${brand.orange600} !important`, borderColor: `${brand.orange600} !important`, color: "#fff",
      display: "flex", flexDirection: "column", ...sx }}>
      <Typography variant="h3" component="h2" sx={{ color: "#fff" }}>{title}</Typography>
      <Box sx={{ flex: 1, my: 1.5, minHeight: 0 }}>{children}</Box>
      <Typography variant="metricXl" sx={{ color: "#fff" }}>
        {value}
        {suffix && <Box component="span" sx={{ fontSize: "0.5em", ml: 0.5 }}>{suffix}</Box>}
      </Typography>
      {delta && <Typography variant="caption" sx={{ color: "rgba(255,255,255,.85)" }}>{delta}</Typography>}
    </Card>
  );
}
