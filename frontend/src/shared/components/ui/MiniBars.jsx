import { Box } from "@mui/material";

import { brand } from "../../../theme";

/** 3–6 small rounded bars (ref 1 stat cards). The last bar is highlighted. */
export default function MiniBars({ values = [], height = 36 }) {
  const max = Math.max(...values, 1);
  return (
    <Box sx={{ display: "flex", alignItems: "flex-end", gap: "4px", height }} aria-hidden="true">
      {values.map((v, i) => (
        <Box
          key={i}
          sx={{
            width: 9,
            height: `${Math.max((v / max) * 100, 12)}%`,
            borderRadius: "4px",
            bgcolor: i === values.length - 1 ? brand.orange600 : "ev.orangeSoft",
          }}
        />
      ))}
    </Box>
  );
}
