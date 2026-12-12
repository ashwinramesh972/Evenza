import ForumOutlined from "@mui/icons-material/ForumOutlined";
import { Autocomplete, Box, Button, Card, Pagination, Skeleton, TextField } from "@mui/material";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { errorMessage, fieldErrors } from "../../../services/api";
import EmptyState from "../../../shared/components/EmptyState";
import PageHeader from "../../../shared/components/PageHeader";
import { browseEvents } from "../../events/services/eventsService";
import PostCard from "../components/PostCard";
import { createPost, getFeed } from "../services/communityService";

function Composer() {
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [event, setEvent] = useState(null);
  const [search, setSearch] = useState("");
  const events = useQuery({ queryKey: ["tag-events", search], queryFn: () => browseEvents({ search, perPage: 8 }),
    staleTime: 60000 });
  const submit = useMutation({
    mutationFn: () => createPost({ body: body.trim(), eventId: event?.id }),
    onSuccess: () => { setBody(""); setEvent(null); queryClient.invalidateQueries({ queryKey: ["feed"] }); toast.success("Posted"); },
    onError: (err) => toast.error(fieldErrors(err).body || errorMessage(err)),
  });

  return (
    <Card component="form" onSubmit={(e) => { e.preventDefault(); submit.mutate(); }} sx={{ p: 2.5, display: "grid", gap: 1.5 }}>
      <TextField multiline minRows={2} placeholder="Share something — plans, photos from last night, questions for hosts…"
        value={body} onChange={(e) => setBody(e.target.value)} slotProps={{ htmlInput: { maxLength: 500, "aria-label": "New post" } }}
        helperText={body.length > 400 ? `${body.length}/500` : " "} />
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
        <Autocomplete size="small" sx={{ flex: 1, minWidth: 220 }} options={events.data?.events ?? []} value={event}
          onChange={(_e, v) => setEvent(v)} onInputChange={(_e, v) => setSearch(v)} getOptionLabel={(o) => o.title}
          isOptionEqualToValue={(a, b) => a.id === b.id} filterOptions={(x) => x}
          renderInput={(params) => <TextField {...params} label="About an event (optional)" />} />
        <Button type="submit" variant="contained" color="secondary" disabled={!body.trim() || submit.isPending}>Post</Button>
      </Box>
    </Card>
  );
}

export default function CommunityPage() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["feed", page], queryFn: () => getFeed({ page }), placeholderData: keepPreviousData });
  const posts = query.data?.posts ?? [];
  const pages = query.data?.pagination.total_pages ?? 1;

  return (
    <Box sx={{ maxWidth: 720 }}>
      <PageHeader title="Community" subtitle="What people are planning, asking and sharing." />
      <Box sx={{ display: "grid", gap: 2 }}>
        <Composer />
        {query.isLoading && [0, 1].map((i) => <Skeleton key={i} variant="rounded" height={140} sx={{ borderRadius: "20px" }} />)}
        {posts.map((p) => <PostCard key={`${p.id}-${p.likes}-${p.comments}-${p.editedAt}`} post={p} />)}
        {!query.isLoading && posts.length === 0 && (
          <Card><EmptyState icon={<ForumOutlined />} title="No posts yet">Be the first — say hi or ask who's going where.</EmptyState></Card>
        )}
      </Box>
      {pages > 1 && <Pagination sx={{ mt: 3, display: "flex", justifyContent: "center" }} count={pages} page={page} onChange={(_e, p) => setPage(p)} />}
    </Box>
  );
}
