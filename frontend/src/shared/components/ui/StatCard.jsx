import { Box, Card, Skeleton, Typography } from "@mui/material";

import { brand } from "../../../theme";
import MiniBars from "./MiniBars";

/**
 * Stat card (ref 1): label + icon chip, big number, small sub-line, optional mini bars.
 * `attention` = the orange "Needs you" variant.
 */
export default function StatCard({ label, value, sub, icon, bars, attention = false, loading = false, extra }) {
  return (
    <Card
      sx={{
        p: 2.5,
        minHeight: 132,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        ...(attention && { bgcolor: "ev.orangeTint", borderColor: "ev.orangeSoft" }),
      }}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
        {icon && (
          <Box sx={{ width: 28, height: 28, borderRadius: "10px", bgcolor: attention ? "ev.orangeSoft" : "ev.sunken",
            display: "grid", placeItems: "center", color: "text.secondary", "& svg": { fontSize: 16 } }}>
            {icon}
          </Box>
        )}
      </Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, mt: 1.5 }}>
        <Box>
          {loading ? (
            <Skeleton width={56} height={40} />
          ) : (
            <Typography variant="metric" sx={{ color: attention ? brand.orange600 : "ev.ink" }}>{value}</Typography>
          )}
          {sub && <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.25 }}>{sub}</Typography>}
        </Box>
        {bars && <MiniBars values={bars} />}
        {extra}
      </Box>
    </Card>
  );
}
