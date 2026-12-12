const API = import.meta.env.VITE_API_URL || "/api";
const DEFAULT_HOURS = 2; // same as the .ics when there's no end time
const stamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// "Add to calendar" links. Both use a 2 h length when the host set no end time, like the .ics from the API.
export function googleCalendarUrl(event) {
  const end = event.endsAt ?? new Date(new Date(event.startsAt).getTime() + DEFAULT_HOURS * 3600000).toISOString();
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${stamp(event.startsAt)}/${stamp(end)}`,
    location: `${event.venue}, ${event.city}`,
    details: `${(event.description ?? "").slice(0, 500)}\n\n${window.location.origin}/events/${event.id}`.trim(),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export const calendarFileUrl = (event) => `${API}/events/${event.id}/calendar.ics`;
