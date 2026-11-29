import { Box, Typography } from "@mui/material";

/**
 * Page header. `greeting` uses the large display style (dashboards);
 * otherwise a normal page title. `filters` sit on a row below; `actions` on the right.
 */
export default function PageHeader({ title, subtitle, actions, filters, greeting = false }) {
  return (
    <Box sx={{ mb: 3 }}>
      <Box sx={{ display: "flex", alignItems: { md: "flex-start" }, justifyContent: "space-between", gap: 2,
        flexDirection: { xs: "column", md: "row" } }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant={greeting ? "display" : "h1"} component="h1" sx={{ color: "ev.ink", fontSize: greeting ? { xs: "2rem", md: "2.5rem" } : undefined }}>
            {title}
          </Typography>
          {subtitle && <Typography color="text.secondary" sx={{ mt: 0.75, fontSize: 15 }}>{subtitle}</Typography>}
        </Box>
        {actions && <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>{actions}</Box>}
      </Box>
      {filters && <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2 }}>{filters}</Box>}
    </Box>
  );
}
