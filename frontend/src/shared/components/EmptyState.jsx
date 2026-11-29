import { Box, Typography } from "@mui/material";

/** For places with nothing to show yet — says what will appear and what to do next. */
export default function EmptyState({ icon, title, children, action, compact = false }) {
  return (
    <Box sx={{ textAlign: "center", py: compact ? 3 : 5, px: 2 }}>
      {icon && (
        <Box sx={{ width: 44, height: 44, borderRadius: "50%", bgcolor: "ev.sunken", color: "text.secondary",
          display: "grid", placeItems: "center", mx: "auto", mb: 1.5, "& svg": { fontSize: 22 } }}>
          {icon}
        </Box>
      )}
      <Typography variant="h3" component="h2" sx={{ color: "ev.ink", mb: 0.5 }}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420, mx: "auto" }}>{children}</Typography>
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}
