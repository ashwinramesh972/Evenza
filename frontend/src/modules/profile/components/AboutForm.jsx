import { Box, Button, Skeleton, Stack, TextField } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { errorMessage, fieldErrors } from "../../../services/api";
import { getMyProfile, updateMyProfile } from "../services/profileService";

function Form({ profile }) {
  const queryClient = useQueryClient();
  const [bio, setBio] = useState(profile.bio);
  const [city, setCity] = useState(profile.city);
  const [errors, setErrors] = useState({});

  const save = useMutation({
    mutationFn: () => updateMyProfile({ bio: bio.trim(), city: city.trim() }),
    onSuccess: (p) => { queryClient.setQueryData(["my-profile"], p); setErrors({}); toast.success("Profile saved"); },
    onError: (err) => { setErrors(fieldErrors(err)); toast.error(errorMessage(err)); },
  });
  const changed = bio.trim() !== profile.bio || city.trim() !== profile.city;

  return (
    <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Stack spacing={2.5}>
        <TextField label="Bio" multiline minRows={3} value={bio} onChange={(e) => setBio(e.target.value)}
          error={!!errors.bio} helperText={errors.bio || `${bio.length}/300 · shown on your host page`}
          slotProps={{ htmlInput: { maxLength: 300 } }} />
        <TextField label="City" value={city} onChange={(e) => setCity(e.target.value)} error={!!errors.city}
          helperText={errors.city} slotProps={{ htmlInput: { maxLength: 80 } }} />
        <Box>
          <Button type="submit" variant="contained" disabled={save.isPending || !changed}>Save</Button>
        </Box>
      </Stack>
    </Box>
  );
}

/** Bio and city — kept by the Evenza backend (name and email live in auth). */
export default function AboutForm() {
  const query = useQuery({ queryKey: ["my-profile"], queryFn: getMyProfile });
  if (query.isLoading) return <Skeleton variant="rounded" height={180} />;
  if (query.isError) return null;
  return <Form profile={query.data} />;
}
