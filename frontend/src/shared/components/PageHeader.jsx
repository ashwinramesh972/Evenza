import { Box, Typography } from "@mui/material";

export default function PageHeader({ title, subtitle, action }) {
  return (
    <Box sx={{ display: "flex", alignItems: { sm: "flex-end" }, justifyContent: "space-between", gap: 2, mb: 4, flexDirection: { xs: "column", sm: "row" } }}>
      <Box>
        <Typography variant="h3" component="h1">{title}</Typography>
        {subtitle && <Typography color="text.secondary" sx={{ mt: 0.75 }}>{subtitle}</Typography>}
      </Box>
      {action}
    </Box>
  );
}
