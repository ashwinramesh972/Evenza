import { Box, Typography } from "@mui/material";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";

import { brand } from "../../../theme";

/* Line + light area (ref 3). `inverted` = white line for use inside a HighlightCard. */

function ChartTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <Box sx={{ bgcolor: "ev.surface", color: "ev.ink", border: 1, borderColor: "ev.border", borderRadius: 2, px: 1.25, py: 0.5,
      boxShadow: "0 8px 24px -8px rgba(17,19,24,.25)" }}>
      <Typography variant="caption">{label} · {payload[0].value}{unit ? ` ${unit}` : ""}</Typography>
    </Box>
  );
}

export default function TrendChart({ data, xKey = "label", yKey = "value", unit, inverted = false, height = 120 }) {
  const stroke = inverted ? "#fff" : brand.blue600;
  const fillId = inverted ? "trend-fill-inv" : "trend-fill";
  return (
    <Box sx={{ height, mx: -0.5 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity={inverted ? 0.35 : 0.14} />
              <stop offset="100%" stopColor={stroke} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis dataKey={xKey} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24}
            tick={{ fontSize: 11, fill: inverted ? "rgba(255,255,255,.8)" : "var(--mui-palette-ev-muted)" }} />
          <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ stroke: inverted ? "#fff" : "var(--mui-palette-ev-borderStrong)", strokeDasharray: "3 3" }} />
          <Area type="monotone" dataKey={yKey} stroke={stroke} strokeWidth={2} fill={`url(#${fillId})`}
            activeDot={{ r: 4, fill: inverted ? brand.orange600 : "#fff", stroke, strokeWidth: 2 }} isAnimationActive />
        </AreaChart>
      </ResponsiveContainer>
    </Box>
  );
}
