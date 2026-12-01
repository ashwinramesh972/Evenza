import { get, post } from "../../../services/api";

const mapFlag = (f) => ({
  id: f.id,
  creatorId: f.creator_id,
  creatorName: f.creator_name,
  reason: f.reason,
  cancellations: f.cancellations,
  createdAt: f.created_at,
  resolvedAt: f.resolved_at ?? null,
  resolutionNote: f.resolution_note ?? null,
});

export const hostFlags = async ({ status = "open", page = 1, perPage = 50 } = {}) => {
  const { data } = await get("/admin/host-flags", { params: { status, page, per_page: perPage } });
  return { flags: data.flags.map(mapFlag), open: data.open, pagination: data.pagination };
};

export const resolveHostFlag = async (id, note) => mapFlag((await post(`/admin/host-flags/${id}/resolve`, { note })).data);
