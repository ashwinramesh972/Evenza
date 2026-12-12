import NotificationsNoneOutlined from "@mui/icons-material/NotificationsNoneOutlined";
import { Badge, Box, Button, ButtonBase, IconButton, Popover, Skeleton, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { brand } from "../../../theme";
import { timeAgo } from "../data/timeAgo";
import { listNotifications, markAllRead, markRead, unreadCount } from "../services/notificationsService";

/** The bell: unread count (checked every 30 s until realtime arrives in step 6) and a list in a popover. */
export default function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [anchor, setAnchor] = useState(null);

  const count = useQuery({ queryKey: ["notifications", "count"], queryFn: unreadCount, refetchInterval: 30000 });
  const list = useQuery({ queryKey: ["notifications", "list"], queryFn: () => listNotifications(), enabled: !!anchor });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const readOne = useMutation({ mutationFn: markRead, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: markAllRead, onSuccess: refresh });

  const open = (note) => {
    if (!note.readAt) readOne.mutate(note.id);
    setAnchor(null);
    if (note.link) navigate(note.link);
  };
  const unread = count.data ?? 0;
  const notes = list.data?.notifications ?? [];

  return (
    <>
      <IconButton aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={(e) => setAnchor(e.currentTarget)}
        size="small">
        <Badge badgeContent={unread} max={9} color="secondary" overlap="circular">
          <NotificationsNoneOutlined fontSize="small" />
        </Badge>
      </IconButton>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { width: 360, maxWidth: "calc(100vw - 24px)", borderRadius: "16px" } } }}>
        <Box sx={{ display: "flex", alignItems: "center", px: 2, pt: 1.5, pb: 1 }}>
          <Typography sx={{ fontWeight: 600, color: "ev.ink", flex: 1 }}>Notifications</Typography>
          {unread > 0 && <Button size="small" onClick={() => readAll.mutate()}>Mark all read</Button>}
        </Box>
        <Box sx={{ maxHeight: 420, overflowY: "auto", pb: 1 }} role="list">
          {list.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={56} sx={{ mx: 1.5, my: 0.75 }} />)}
          {!list.isLoading && notes.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 3, textAlign: "center" }}>
              Nothing yet. Updates about your tickets and events show up here.
            </Typography>
          )}
          {notes.map((n) => (
            <ButtonBase key={n.id} role="listitem" onClick={() => open(n)}
              sx={{ display: "flex", alignItems: "flex-start", gap: 1.25, width: "100%", textAlign: "left", px: 2, py: 1.25,
                "&:hover": { bgcolor: "ev.sunken" } }}>
              <Box sx={{ width: 8, height: 8, mt: 0.75, borderRadius: "50%", flexShrink: 0,
                bgcolor: n.readAt ? "transparent" : brand.orange600 }} aria-hidden />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontSize: 13.5, fontWeight: n.readAt ? 400 : 600, color: "ev.ink" }}>{n.title}</Typography>
                {n.body && <Typography variant="body2" color="text.secondary">{n.body}</Typography>}
                <Typography variant="caption" color="text.secondary">{timeAgo(n.createdAt)}</Typography>
              </Box>
            </ButtonBase>
          ))}
        </Box>
      </Popover>
    </>
  );
}
