import { get, patch } from "../../../services/api";
import { mapEvent } from "../../events/services/eventsService";

const mapProfile = (p) => ({
  userId: p.user_id,
  displayName: p.display_name,
  bio: p.bio ?? "",
  city: p.city ?? "",
  memberSince: p.member_since ?? null,
});

export const getMyProfile = async () => mapProfile((await get("/me/profile")).data);
export const updateMyProfile = async ({ bio, city }) => mapProfile((await patch("/me/profile", { bio, city })).data);

export const getPublicProfile = async (userId) => {
  const { data } = await get(`/users/${userId}/profile`);
  return {
    ...mapProfile(data),
    eventsHosted: data.events_hosted,
    rating: data.rating,
    upcoming: data.upcoming.map(mapEvent),
    past: data.past.map(mapEvent),
  };
};
