import CancelRounded from "@mui/icons-material/CancelRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import { Box, Typography } from "@mui/material";

import SegmentedProgress from "../../../shared/components/ui/SegmentedProgress";
import StatusPill from "../../../shared/components/ui/StatusPill";
import { brand } from "../../../theme";
import { RULE_LABELS, STATUS } from "../data/eventOptions";

export function EventStatusPill({ status }) {
  const s = STATUS[status] ?? { label: status, variant: "outlined" };
  return <StatusPill variant={s.variant} tone={s.tone}>{s.label}</StatusPill>;
}

/** The auto-approval report: segmented bar + one row per check with its reason. */
export function ChecksReport({ checks, compact = false }) {
  if (!checks?.length) return null;
  return (
    <Box>
      <SegmentedProgress segments={checks.map((c) => (c.passed ? "passed" : "failed"))} />
      <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1.5, display: "grid", gap: 0.5 }}>
        {[...checks].sort((a, b) => Number(a.passed) - Number(b.passed)).map((c) => (
          <Box component="li" key={c.code} sx={{ display: "flex", alignItems: "flex-start", gap: 1, py: compact ? 0.5 : 0.75,
            px: 1, borderRadius: "10px", bgcolor: c.passed ? "transparent" : "ev.dangerTint" }}>
            {c.passed
              ? <CheckCircleRounded sx={{ fontSize: 18, color: brand.success, mt: "1px" }} aria-label="Passed" />
              : <CancelRounded sx={{ fontSize: 18, color: brand.danger, mt: "1px" }} aria-label="Failed" />}
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 500, color: "ev.ink" }} component="span">
                {RULE_LABELS[c.code] ?? c.code}
              </Typography>
              <Typography variant="body2" color="text.secondary" component="span"> — {c.message}</Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
