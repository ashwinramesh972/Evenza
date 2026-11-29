import { Box, Typography } from "@mui/material";

import { colors } from "../../theme";

/** For screens with nothing to show yet — says what's missing and what to do next. */
export default function EmptyState({ icon, title, children, action }) {
  return (
    <Box sx={{ border: `1px dashed ${colors.line}`, borderRadius: 3, p: { xs: 3, sm: 5 }, textAlign: "center", bgcolor: "#fff" }}>
      {icon && <Box sx={{ color: colors.indigo, mb: 1.5, "& svg": { fontSize: 40 } }}>{icon}</Box>}
      <Typography variant="h5" component="h2" sx={{ mb: 1 }}>{title}</Typography>
      <Typography color="text.secondary" sx={{ maxWidth: 460, mx: "auto" }}>{children}</Typography>
      {action && <Box sx={{ mt: 3 }}>{action}</Box>}
    </Box>
  );
}
