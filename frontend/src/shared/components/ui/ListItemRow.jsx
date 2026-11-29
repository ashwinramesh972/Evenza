import { Box, Typography } from "@mui/material";

/** "Needs you" style row (ref 1): icon circle · title + meta · time / action on the right. */
export default function ListItemRow({ icon, title, meta, time, action, highlighted = false, onClick }) {
  return (
    <Box
      onClick={onClick}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        p: 1.25,
        borderRadius: "14px",
        cursor: onClick ? "pointer" : "default",
        bgcolor: highlighted ? "ev.orangeTint" : "transparent",
        "&:hover": onClick ? { bgcolor: highlighted ? "ev.orangeTint" : "ev.sunken" } : undefined,
      }}
    >
      <Box sx={{ width: 36, height: 36, borderRadius: "50%", border: 1, borderColor: "ev.border", bgcolor: "ev.surface",
        display: "grid", placeItems: "center", color: "text.secondary", flexShrink: 0, "& svg": { fontSize: 18 } }}>
        {icon}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 500, color: "ev.ink" }} noWrap>{title}</Typography>
        {meta && <Typography variant="body2" color="text.secondary" noWrap>{meta}</Typography>}
      </Box>
      {action ?? (time && <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>{time}</Typography>)}
    </Box>
  );
}
