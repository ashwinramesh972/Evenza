import ChatBubbleOutline from "@mui/icons-material/ChatBubbleOutline";
import Favorite from "@mui/icons-material/Favorite";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import { Avatar, Box, Button, Card, IconButton, Link, Menu, MenuItem, TextField, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link as RouterLink } from "react-router-dom";

import { useAuth } from "../../../context/useAuth";
import { errorMessage } from "../../../services/api";
import { hasRole, ROLES } from "../../../shared/utils/roles";
import { brand } from "../../../theme";
import { timeAgo } from "../../notifications/data/timeAgo";
import { addComment, deleteComment, deletePost, editPost, getComments, setLike } from "../services/communityService";

const initials = (name = "") => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

function Comments({ post }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const query = useQuery({ queryKey: ["comments", post.id], queryFn: () => getComments(post.id) });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["comments", post.id] });
    queryClient.invalidateQueries({ queryKey: ["feed"] });
  };
  const add = useMutation({ mutationFn: () => addComment(post.id, body.trim()), onSuccess: () => { setBody(""); refresh(); },
    onError: (err) => toast.error(errorMessage(err)) });
  const remove = useMutation({ mutationFn: deleteComment, onSuccess: refresh, onError: (err) => toast.error(errorMessage(err)) });
  const canDelete = (c) => user && (c.userId === String(user.id) || post.userId === String(user.id) || hasRole(user, ROLES.ADMIN));

  return (
    <Box sx={{ borderTop: 1, borderColor: "ev.border", mt: 1.5, pt: 1.5, display: "grid", gap: 1.25 }}>
      {(query.data ?? []).map((c) => (
        <Box key={c.id} sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
          <Box sx={{ flex: 1, bgcolor: "ev.sunken", borderRadius: "12px", px: 1.5, py: 1 }}>
            <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: "ev.ink" }}>
              {c.userName} <Typography component="span" variant="caption" color="text.secondary">· {timeAgo(c.createdAt)}</Typography>
            </Typography>
            <Typography variant="body2" sx={{ color: "ev.text" }}>{c.body}</Typography>
          </Box>
          {canDelete(c) && <Button size="small" color="inherit" onClick={() => remove.mutate(c.id)}>Delete</Button>}
        </Box>
      ))}
      {user && (
        <Box component="form" onSubmit={(e) => { e.preventDefault(); if (body.trim()) add.mutate(); }} sx={{ display: "flex", gap: 1 }}>
          <TextField size="small" fullWidth placeholder="Write a comment…" value={body} onChange={(e) => setBody(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 250, "aria-label": "Write a comment" } }} />
          <Button type="submit" variant="outlined" disabled={!body.trim() || add.isPending}>Send</Button>
        </Box>
      )}
    </Box>
  );
}

export default function PostCard({ post }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [menu, setMenu] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const [showComments, setShowComments] = useState(false);
  // the feed's numbers, unless this card has a newer answer from its own like / unlike
  const [likeOverride, setLikeOverride] = useState(null);
  const like = likeOverride ?? { liked: post.liked, likes: post.likes };
  const mine = user && post.userId === String(user.id);

  const toggle = useMutation({
    mutationFn: (next) => setLike(post.id, next),
    onMutate: (next) => setLikeOverride({ liked: next, likes: like.likes + (next ? 1 : -1) }), // instant, then the server's number
    onSuccess: (d) => setLikeOverride({ liked: d.liked, likes: d.likes }),
    onError: (err) => { setLikeOverride(null); toast.error(errorMessage(err)); },
  });
  const save = useMutation({ mutationFn: () => editPost(post.id, draft.trim()),
    onSuccess: () => { setEditing(false); queryClient.invalidateQueries({ queryKey: ["feed"] }); },
    onError: (err) => toast.error(errorMessage(err)) });
  const remove = useMutation({ mutationFn: () => deletePost(post.id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["feed"] }); toast.success("Post deleted"); },
    onError: (err) => toast.error(errorMessage(err)) });

  return (
    <Card sx={{ p: 2.5 }}>
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
        <Avatar sx={{ width: 36, height: 36, bgcolor: brand.orange600, color: "#fff", fontSize: 13, fontWeight: 600 }}>{initials(post.userName)}</Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 500, color: "ev.ink", fontSize: 13.5 }}>{post.userName}</Typography>
          <Typography variant="caption" color="text.secondary">
            {timeAgo(post.createdAt)}{post.editedAt ? " · edited" : ""}
            {post.event && <> · about <Link component={RouterLink} to={`/events/${post.event.id}`}>{post.event.title}</Link></>}
          </Typography>
        </Box>
        {(mine || (user && hasRole(user, ROLES.ADMIN))) && (
          <IconButton size="small" aria-label="Post options" onClick={(e) => setMenu(e.currentTarget)}><MoreHoriz /></IconButton>
        )}
        <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
          {mine && <MenuItem onClick={() => { setMenu(null); setEditing(true); }}>Edit</MenuItem>}
          <MenuItem sx={{ color: "error.main" }} onClick={() => { setMenu(null); remove.mutate(); }}>Delete</MenuItem>
        </Menu>
      </Box>

      {editing ? (
        <Box sx={{ mt: 1.5, display: "grid", gap: 1 }}>
          <TextField multiline minRows={2} value={draft} onChange={(e) => setDraft(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500, "aria-label": "Edit post" } }} />
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button variant="contained" size="small" disabled={!draft.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
            <Button size="small" onClick={() => { setEditing(false); setDraft(post.body); }}>Cancel</Button>
          </Box>
        </Box>
      ) : (
        <Typography sx={{ mt: 1.5, color: "ev.text", whiteSpace: "pre-line", fontSize: 14.5 }}>{post.body}</Typography>
      )}

      <Box sx={{ display: "flex", gap: 1, mt: 1.5, ml: -1 }}>
        <Button size="small" color="inherit" disabled={!user || toggle.isPending} onClick={() => toggle.mutate(!like.liked)}
          startIcon={like.liked ? <Favorite sx={{ color: brand.orange600 }} /> : <FavoriteBorder />}
          aria-pressed={like.liked} aria-label={like.liked ? "Unlike" : "Like"}>
          {like.likes}
        </Button>
        <Button size="small" color="inherit" startIcon={<ChatBubbleOutline />} onClick={() => setShowComments((v) => !v)}
          aria-expanded={showComments}>
          {post.comments} {post.comments === 1 ? "comment" : "comments"}
        </Button>
      </Box>
      {showComments && <Comments post={post} />}
    </Card>
  );
}
