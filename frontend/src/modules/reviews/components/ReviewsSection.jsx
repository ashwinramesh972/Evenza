import { Box, Button, LinearProgress, Rating, Skeleton, TextField, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { useAuth } from "../../../context/useAuth";
import { errorMessage } from "../../../services/api";
import SectionCard from "../../../shared/components/ui/SectionCard";
import { hasRole, ROLES } from "../../../shared/utils/roles";
import { formatDate } from "../../events/data/eventOptions";
import { createReview, deleteReview, listReviews, updateReview } from "../services/reviewsService";

function Summary({ summary }) {
  const max = Math.max(...Object.values(summary.distribution), 1);
  return (
    <Box sx={{ display: "flex", gap: 3, alignItems: "center", flexWrap: "wrap", mb: 2 }}>
      <Box sx={{ textAlign: "center", minWidth: 96 }}>
        <Typography sx={{ fontSize: 36, fontWeight: 600, color: "ev.ink", lineHeight: 1 }}>{summary.average.toFixed(1)}</Typography>
        <Rating value={summary.average} precision={0.5} readOnly size="small" />
        <Typography variant="caption" color="text.secondary" display="block">
          {summary.count} {summary.count === 1 ? "review" : "reviews"}
        </Typography>
      </Box>
      <Box sx={{ flex: 1, minWidth: 200, display: "grid", gap: 0.5 }}>
        {[5, 4, 3, 2, 1].map((n) => (
          <Box key={n} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography variant="caption" sx={{ width: 10 }}>{n}</Typography>
            <LinearProgress variant="determinate" value={(summary.distribution[n] / max) * 100} aria-label={`${n} stars`}
              sx={{ flex: 1, height: 6, borderRadius: 3 }} />
            <Typography variant="caption" color="text.secondary" sx={{ width: 20, textAlign: "right" }}>{summary.distribution[n]}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

function ReviewForm({ eventId, existing, onDone }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const save = useMutation({
    mutationFn: () => (existing ? updateReview(existing.id, { rating, comment: comment.trim() })
      : createReview(eventId, { rating, comment: comment.trim() })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews", eventId] });
      toast.success(existing ? "Review updated" : "Thanks for the review");
      onDone?.();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Box component="form" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}
      sx={{ display: "grid", gap: 1.5, p: 2, borderRadius: "14px", bgcolor: "ev.sunken", mb: 2 }}>
      <Typography sx={{ fontWeight: 500, color: "ev.ink" }}>{existing ? "Edit your review" : "How was it?"}</Typography>
      <Rating value={rating} onChange={(_e, v) => setRating(v ?? 0)} size="large" aria-label="Your rating" />
      <TextField label="What did you think? (optional)" multiline minRows={2} value={comment}
        onChange={(e) => setComment(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
      <Box sx={{ display: "flex", gap: 1 }}>
        <Button type="submit" variant="contained" disabled={!rating || save.isPending}>{existing ? "Save" : "Post review"}</Button>
        {existing && <Button onClick={onDone}>Cancel</Button>}
      </Box>
    </Box>
  );
}

/** Reviews on an event page: summary, your review (or why you can't), then everyone's. */
export default function ReviewsSection({ eventId }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const query = useQuery({ queryKey: ["reviews", eventId], queryFn: () => listReviews(eventId) });
  const remove = useMutation({
    mutationFn: deleteReview,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["reviews", eventId] }); toast.success("Review deleted"); },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (query.isLoading) return <Skeleton variant="rounded" height={160} sx={{ borderRadius: "20px" }} />;
  if (query.isError) return null;
  const { summary, reviews, myReview, cannotReview } = query.data;
  const isAdmin = user && hasRole(user, ROLES.ADMIN);
  const showForm = (!myReview && !cannotReview) || editing;

  return (
    <SectionCard title="Reviews">
      {summary.count > 0 && <Summary summary={summary} />}
      {showForm && <ReviewForm eventId={eventId} existing={editing ? myReview : null} onDone={() => setEditing(false)} />}
      {!showForm && !myReview && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {summary.count === 0 ? `No reviews yet. ${cannotReview}.` : `${cannotReview}.`}
        </Typography>
      )}
      <Box sx={{ display: "grid", gap: 2 }}>
        {reviews.map((r) => {
          const mine = myReview?.id === r.id;
          return (
            <Box key={r.id} sx={{ borderTop: 1, borderColor: "ev.border", pt: 2 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                <Typography sx={{ fontWeight: 500, color: "ev.ink", fontSize: 13.5 }}>{mine ? "You" : r.userName}</Typography>
                <Rating value={r.rating} readOnly size="small" aria-label={`${r.rating} stars`} />
                <Typography variant="caption" color="text.secondary">{formatDate(r.createdAt)}</Typography>
                <Box sx={{ flex: 1 }} />
                {mine && !editing && <Button size="small" onClick={() => setEditing(true)}>Edit</Button>}
                {(mine || isAdmin) && (
                  <Button size="small" color="error" disabled={remove.isPending} onClick={() => remove.mutate(r.id)}>Delete</Button>
                )}
              </Box>
              {r.comment && <Typography variant="body2" sx={{ mt: 0.5, color: "ev.text", whiteSpace: "pre-line" }}>{r.comment}</Typography>}
            </Box>
          );
        })}
      </Box>
    </SectionCard>
  );
}
