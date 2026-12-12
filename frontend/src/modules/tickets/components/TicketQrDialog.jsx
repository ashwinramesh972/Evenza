import { Box, Button, Dialog, DialogActions, DialogContent, Typography } from "@mui/material";
import { QRCodeSVG } from "qrcode.react";

import { formatWhen } from "../../events/data/eventOptions";

/** The ticket to show at the door. White card in both themes so scanners read it easily. */
export default function TicketQrDialog({ open, onClose, ticket, event, holder }) {
  if (!ticket?.qrToken) return null;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogContent sx={{ pt: 3 }}>
        <Box sx={{ bgcolor: "#fff", color: "#0f1115", borderRadius: "16px", p: 3, textAlign: "center", border: 1, borderColor: "ev.border" }}>
          <Typography sx={{ fontWeight: 600, fontSize: 18 }}>{event.title}</Typography>
          <Typography variant="body2" sx={{ color: "#5b6170", mb: 2 }}>{formatWhen(event.startsAt)} · {event.venue}</Typography>
          <Box sx={{ display: "inline-flex", p: 1.5, bgcolor: "#fff" }}>
            <QRCodeSVG value={ticket.qrToken} size={232} level="M" marginSize={0} title={`Ticket QR code for ${event.title}`} />
          </Box>
          {holder && <Typography sx={{ fontWeight: 500, mt: 2 }}>{holder}</Typography>}
          <Typography variant="body2" sx={{ color: "#5b6170" }}>
            {ticket.checkedInAt ? "Checked in ✓" : "Show this at the door. Turn your screen brightness up."}
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={onClose} fullWidth>Done</Button>
      </DialogActions>
    </Dialog>
  );
}
