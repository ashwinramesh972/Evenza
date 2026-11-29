import ArrowOutward from "@mui/icons-material/ArrowOutward";
import ChevronRight from "@mui/icons-material/ChevronRight";
import { Box, Button, Card, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

/** Pill action for card headers: "View all ↗" (to another page) or "View details ›". */
export function CardAction({ to, onClick, children, external = true }) {
  return (
    <Button
      size="small"
      component={to ? RouterLink : "button"}
      to={to}
      onClick={onClick}
      endIcon={external ? <ArrowOutward sx={{ fontSize: "14px !important" }} /> : <ChevronRight />}
      sx={{ bgcolor: "ev.sunken", color: "ev.text", "&:hover": { bgcolor: "ev.border" } }}
    >
      {children}
    </Button>
  );
}

/** A dashboard card: title (+ subtitle) on the left, one action on the right, content below. */
export default function SectionCard({ title, subtitle, action, children, sx, contentSx }) {
  return (
    <Card sx={{ p: { xs: 2, sm: 2.5 }, display: "flex", flexDirection: "column", ...sx }}>
      {(title || action) && (
        <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, mb: 2 }}>
          <Box sx={{ minWidth: 0 }}>
            {title && <Typography variant="h3" component="h2">{title}</Typography>}
            {subtitle && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{subtitle}</Typography>}
          </Box>
          {action}
        </Box>
      )}
      <Box sx={{ flex: 1, minHeight: 0, ...contentSx }}>{children}</Box>
    </Card>
  );
}
