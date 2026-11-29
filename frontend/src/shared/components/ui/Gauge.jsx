import { Box, Typography } from "@mui/material";

/*
 * Three-part arc gauge (ref 3 "Authorizations").
 * parts: [{ label, value, color }] — drawn left to right across a 240° arc with small gaps.
 */
const START = 150; // degrees, measured clockwise from 3 o'clock
const SWEEP = 240;
const GAP = 6;

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arc(cx, cy, r, from, to) {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

export default function Gauge({ value, label, parts }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const usable = SWEEP - GAP * (parts.length - 1);
  const segments = parts.reduce((acc, p) => {
    const from = acc.length ? acc[acc.length - 1].to + GAP : START;
    const len = Math.max((p.value / total) * usable, p.value ? 4 : 0);
    return [...acc, { ...p, from, to: from + len }];
  }, []);

  return (
    <Box>
      <Box sx={{ position: "relative", width: "100%", maxWidth: 240, mx: "auto" }}>
        <svg viewBox="0 0 200 170" width="100%" role="img" aria-label={`${value} ${label}`}>
          <path d={arc(100, 100, 66, START, START + SWEEP)} fill="none" stroke="var(--mui-palette-ev-border)" strokeWidth="1.5" />
          {segments.map((s) => (s.to > s.from ? (
            <path key={s.label} d={arc(100, 100, 80, s.from, s.to)} fill="none" stroke={s.color} strokeWidth="14" strokeLinecap="round" />
          ) : null))}
        </svg>
        <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pt: 2 }}>
          <Box sx={{ textAlign: "center" }}>
            <Typography variant="metricXl" sx={{ color: "ev.ink" }}>{value}</Typography>
            <Typography variant="caption" color="text.secondary">{label}</Typography>
          </Box>
        </Box>
      </Box>
      <Box sx={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 2, mt: 0.5 }}>
        {parts.map((p) => (
          <Box key={p.label} sx={{ display: "flex", alignItems: "center", gap: 0.75, fontSize: 12, color: "text.secondary" }}>
            <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: p.color }} />
            {p.label} <Box component="span" sx={{ color: "ev.ink", fontWeight: 600 }}>{p.value}</Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
