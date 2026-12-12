import ArrowBack from "@mui/icons-material/ArrowBack";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import QrCodeScanner from "@mui/icons-material/QrCodeScanner";
import { Alert, Box, Button, Card, Skeleton, Typography } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import QrScanner from "qr-scanner";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";

import { errorMessage } from "../../../services/api";
import PageHeader from "../../../shared/components/PageHeader";
import SectionCard from "../../../shared/components/ui/SectionCard";
import StatCard from "../../../shared/components/ui/StatCard";
import { getEvent } from "../../events/services/eventsService";
import { checkIn, doorSummary } from "../services/ticketsService";

const RESULT_STYLE = {
  checked_in: { severity: "success", icon: <CheckCircleOutline fontSize="inherit" /> },
  already_checked_in: { severity: "warning", icon: <HistoryOutlined fontSize="inherit" /> },
  error: { severity: "error", icon: <ErrorOutline fontSize="inherit" /> },
};
const timeOf = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/** Scan the camera continuously; the same code is ignored for a few seconds so one ticket isn't sent twice. */
function Scanner({ onCode }) {
  const video = useRef(null);
  const [state, setState] = useState("idle"); // idle | starting | on | error
  const [problem, setProblem] = useState("");
  const scanner = useRef(null);

  useEffect(() => () => scanner.current?.destroy(), []);

  const start = async () => {
    setState("starting");
    try {
      scanner.current ??= new QrScanner(video.current, (r) => onCode(r.data),
        { returnDetailedScanResult: true, highlightScanRegion: true, highlightCodeOutline: true, maxScansPerSecond: 5 });
      await scanner.current.start();
      setState("on");
    } catch (err) {
      setState("error");
      setProblem(window.isSecureContext
        ? `Couldn't open the camera (${String(err?.message ?? err)}). Allow camera access and try again.`
        : "Phones only allow the camera on https or localhost. Open this page over https, or check guests in from the guest list.");
    }
  };

  return (
    <Box sx={{ position: "relative", borderRadius: "16px", overflow: "hidden", bgcolor: "#0f1115", aspectRatio: "4 / 3" }}>
      <Box component="video" ref={video} muted playsInline sx={{ width: "100%", height: "100%", objectFit: "cover",
        display: state === "on" ? "block" : "none" }} />
      {state !== "on" && (
        <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", p: 3, textAlign: "center", color: "#fff" }}>
          <Box sx={{ display: "grid", gap: 2, justifyItems: "center", maxWidth: 360 }}>
            <QrCodeScanner sx={{ fontSize: 48, opacity: 0.8 }} />
            {state === "error" && <Typography variant="body2" sx={{ color: "#f3f4f6" }}>{problem}</Typography>}
            <Button variant="contained" color="secondary" onClick={start} disabled={state === "starting"}>
              {state === "error" ? "Try again" : state === "starting" ? "Opening camera…" : "Start scanning"}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}

export default function CheckInPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [result, setResult] = useState(null);
  const busy = useRef(false);
  const lastCode = useRef({ code: null, at: 0 });

  const event = useQuery({ queryKey: ["event", id], queryFn: () => getEvent(id) });
  const door = useQuery({ queryKey: ["door", id], queryFn: () => doorSummary(id), refetchInterval: 15000 });

  const onCode = useCallback(async (code) => {
    const now = Date.now();
    if (busy.current || (code === lastCode.current.code && now - lastCode.current.at < 4000)) return;
    busy.current = true;
    lastCode.current = { code, at: now };
    try {
      const res = await checkIn(id, { token: code });
      setResult({ kind: res.result, title: res.message,
        detail: res.result === "already_checked_in" ? `Came in at ${timeOf(res.guest.checkedInAt)}` : "Checked in" });
      if (navigator.vibrate) navigator.vibrate(res.result === "checked_in" ? 80 : [60, 60, 60]);
      queryClient.invalidateQueries({ queryKey: ["door", id] });
      queryClient.invalidateQueries({ queryKey: ["guests", id] });
    } catch (err) {
      setResult({ kind: "error", title: errorMessage(err), detail: "Don't let them in on this ticket" });
      if (navigator.vibrate) navigator.vibrate([200, 80, 200]);
    } finally {
      busy.current = false;
    }
  }, [id, queryClient]);

  const s = door.data?.summary;
  const style = result && RESULT_STYLE[result.kind];

  return (
    <>
      <Button component={RouterLink} to={`/host/events/${id}`} startIcon={<ArrowBack />} sx={{ mb: 1, ml: -1 }}>Back to event</Button>
      <PageHeader title="Check-in" subtitle={event.data ? event.data.title : " "} />
      {door.isError && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(door.error)}</Alert>}

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { lg: "minmax(0, 1fr) 340px" }, alignItems: "start" }}>
        <Box sx={{ display: "grid", gap: 2 }}>
          <Scanner onCode={onCode} />
          {result ? (
            <Alert severity={style.severity} icon={style.icon} sx={{ fontSize: 18, alignItems: "center", py: 1.5 }} role="status">
              <Typography sx={{ fontWeight: 600, fontSize: 18 }}>{result.title}</Typography>
              <Typography variant="body2">{result.detail}</Typography>
            </Alert>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Point the camera at a guest's ticket QR code. Check-in opens 3 hours before the start.
            </Typography>
          )}
        </Box>

        <Box sx={{ display: "grid", gap: 2 }}>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "1fr 1fr" }}>
            {s ? (
              <>
                <StatCard label="Checked in" value={`${s.checkedIn} / ${s.confirmed}`} />
                <StatCard label={s.noShows != null ? "No-shows" : "Not here yet"} value={s.noShows ?? s.notArrived} />
              </>
            ) : [0, 1].map((i) => <Skeleton key={i} variant="rounded" height={96} sx={{ borderRadius: "20px" }} />)}
          </Box>
          <SectionCard title="Just arrived">
            {door.data?.recent.length ? (
              <Box sx={{ display: "grid", gap: 1 }}>
                {door.data.recent.map((g) => (
                  <Box key={g.id} sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                    <Typography sx={{ color: "ev.ink", fontSize: 13.5 }} noWrap>{g.name}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontFamily: "var(--ev-mono, monospace)" }}>
                      {timeOf(g.checkedInAt)}
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : <Typography variant="body2" color="text.secondary">No one yet.</Typography>}
          </SectionCard>
          <Card sx={{ p: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Phone dead or code won't scan? Check them in by name from the{" "}
              <RouterLink to={`/host/events/${id}`}>guest list</RouterLink>.
            </Typography>
          </Card>
        </Box>
      </Box>
    </>
  );
}
