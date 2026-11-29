import { Box } from "@mui/material";

import { brand } from "../../../theme";

/*
 * Status pills (ref 2). Always text + a dot/ring, never colour alone.
 *   variant: soft | outlined | solid | attention
 *   tone (soft only): blue | success | warning | danger | neutral
 */
const SOFT = {
  blue: { bg: "ev.blueTint", fg: brand.blue600 },
  success: { bg: "ev.successTint", fg: brand.success },
  warning: { bg: "ev.warningTint", fg: "#B7790F" },
  danger: { bg: "ev.dangerTint", fg: brand.danger },
  neutral: { bg: "ev.sunken", fg: "ev.muted" },
};

export default function StatusPill({ children, variant = "soft", tone = "neutral" }) {
  let styles;
  let dot;
  if (variant === "outlined") {
    styles = { bgcolor: "ev.surface", color: "ev.text", border: 1, borderColor: "ev.borderStrong" };
    dot = { border: "1.5px solid", borderColor: "ev.muted", bgcolor: "transparent" };
  } else if (variant === "solid") {
    styles = { bgcolor: "ev.ink", color: "ev.surface" };
    dot = { bgcolor: "ev.surface" };
  } else if (variant === "attention") {
    styles = { bgcolor: "ev.orangeSoft", color: brand.orange700 };
    dot = { bgcolor: brand.orange600 };
  } else {
    const t = SOFT[tone] || SOFT.neutral;
    styles = { bgcolor: t.bg, color: t.fg };
    dot = { bgcolor: t.fg };
  }

  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, height: 22, px: 1, borderRadius: 999,
      fontSize: 12, fontWeight: 500, whiteSpace: "nowrap", lineHeight: 1, ...styles }}>
      <Box component="span" aria-hidden="true" sx={{ width: 6, height: 6, borderRadius: "50%", flexShrink: 0, ...dot }} />
      {children}
    </Box>
  );
}
