import AdminPanelSettingsOutlined from "@mui/icons-material/AdminPanelSettingsOutlined";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import ChatBubbleOutline from "@mui/icons-material/ChatBubbleOutline";
import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";
import FlagOutlined from "@mui/icons-material/FlagOutlined";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import GavelOutlined from "@mui/icons-material/GavelOutlined";
import GridViewOutlined from "@mui/icons-material/GridViewOutlined";
import GroupOutlined from "@mui/icons-material/GroupOutlined";
import InsightsOutlined from "@mui/icons-material/InsightsOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import Logout from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import PersonOutline from "@mui/icons-material/PersonOutline";
import Search from "@mui/icons-material/Search";
import SettingsBrightnessOutlined from "@mui/icons-material/SettingsBrightnessOutlined";
import UnfoldMore from "@mui/icons-material/UnfoldMore";
import {
  Avatar,
  Box,
  Drawer,
  IconButton,
  InputBase,
  LinearProgress,
  ListItemIcon,
  Menu,
  MenuItem,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useColorScheme, useTheme } from "@mui/material/styles";
import { Suspense, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { useAuth } from "../context/useAuth";
import { hasRole, ROLE_LABELS, ROLES } from "../shared/utils/roles";
import { brand } from "../theme";
import NotificationBell from "../modules/notifications/components/NotificationBell";
import Logo from "./Logo";

const SIDEBAR_WIDTH = 248;

// `soon` = placeholder for a later step: visible, not clickable.
function navFor(user) {
  if (hasRole(user, ROLES.ADMIN)) {
    return [
      { section: "Workspace", items: [
        { to: "/admin", label: "Overview", icon: <GridViewOutlined />, end: true },
        { to: "/admin/approvals", label: "Approvals", icon: <AdminPanelSettingsOutlined /> },
        { to: "/events", label: "Browse events", icon: <ExploreOutlined /> },
        { to: "/community", label: "Community", icon: <ForumOutlined /> },
        { label: "Analytics", icon: <InsightsOutlined />, soon: true },
      ] },
      { section: "Manage", items: [
        { to: "/admin/users", label: "Users", icon: <GroupOutlined /> },
        { to: "/admin/host-flags", label: "Flagged hosts", icon: <FlagOutlined /> },
        { to: "/admin/appeals", label: "Appeals", icon: <GavelOutlined /> },
      ] },
    ];
  }
  if (hasRole(user, ROLES.CREATOR)) {
    return [
      { section: "Workspace", items: [
        { to: "/host", label: "Overview", icon: <GridViewOutlined />, end: true },
        { to: "/host/events", label: "My events", icon: <CalendarMonthOutlined /> },
        { to: "/events", label: "Browse events", icon: <ExploreOutlined /> },
        { to: "/tickets", label: "My tickets", icon: <ConfirmationNumberOutlined /> },
        { to: "/community", label: "Community", icon: <ForumOutlined /> },
        { label: "Messages", icon: <ChatBubbleOutline />, soon: true },
      ] },
    ];
  }
  return [
    { section: "Workspace", items: [
      { to: "/home", label: "Overview", icon: <GridViewOutlined />, end: true },
      { to: "/events", label: "Browse events", icon: <ExploreOutlined /> },
      { to: "/tickets", label: "My tickets", icon: <ConfirmationNumberOutlined /> },
      { to: "/community", label: "Community", icon: <ForumOutlined /> },
      { label: "Messages", icon: <ChatBubbleOutline />, soon: true },
    ] },
  ];
}

const initials = (name = "") =>
  name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");

function SearchBox() {
  const ref = useRef(null);
  useEffect(() => {
    // "/" focuses search, like the reference (unless you're already typing somewhere)
    const onKey = (e) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, bgcolor: "ev.sunken", borderRadius: "12px", px: 1.25, height: 38 }}>
      <Search sx={{ fontSize: 18, color: "text.secondary" }} />
      <InputBase inputRef={ref} placeholder="Search" sx={{ flex: 1, fontSize: 13.5 }} inputProps={{ "aria-label": "Search" }} />
      <Box component="kbd" sx={{ fontFamily: "inherit", fontSize: 11, color: "text.secondary", border: 1, borderColor: "ev.border",
        bgcolor: "ev.surface", borderRadius: "6px", px: 0.75, lineHeight: "18px" }}>/</Box>
    </Box>
  );
}

function NavItem({ item, onNavigate }) {
  const base = { display: "flex", alignItems: "center", gap: 1.25, height: 40, px: 1.25, borderRadius: "12px", fontSize: 13.5,
    color: "ev.text", textDecoration: "none", "& svg": { fontSize: 19, color: "text.secondary" } };
  if (item.soon) {
    return (
      <Box sx={{ ...base, color: "text.disabled", "& svg": { fontSize: 19, color: "text.disabled" } }} aria-disabled="true"
        title="Coming in a later update">
        {item.icon}
        <Box sx={{ flex: 1 }}>{item.label}</Box>
        <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 400 }}>Soon</Typography>
      </Box>
    );
  }
  return (
    <Box component={NavLink} to={item.to} end={item.end} onClick={onNavigate}
      sx={{ ...base, "&:hover": { bgcolor: "ev.sunken" },
        "&.active": { bgcolor: "ev.sunken", color: "ev.ink", fontWeight: 500, boxShadow: "inset 0 0 0 1px var(--mui-palette-ev-border)", "& svg": { color: "ev.ink" } } }}>
      {item.icon}
      <Box sx={{ flex: 1 }}>{item.label}</Box>
      {item.count ? (
        <Box sx={{ fontSize: 11, px: 0.75, borderRadius: 999, bgcolor: "ev.sunken", color: item.alert ? brand.danger : "text.secondary" }}>
          {item.count}
        </Box>
      ) : null}
    </Box>
  );
}

function ThemeChoice() {
  const { mode, setMode } = useColorScheme();
  const options = [
    { value: "light", label: "Light", icon: <LightModeOutlined fontSize="small" /> },
    { value: "dark", label: "Dark", icon: <DarkModeOutlined fontSize="small" /> },
    { value: "system", label: "System", icon: <SettingsBrightnessOutlined fontSize="small" /> },
  ];
  return (
    <Box sx={{ px: 2, py: 1 }}>
      <Typography variant="caption" color="text.secondary">Appearance</Typography>
      <Box sx={{ display: "flex", gap: 0.5, mt: 0.75, bgcolor: "ev.sunken", p: 0.5, borderRadius: 999 }} role="radiogroup" aria-label="Appearance">
        {options.map((o) => (
          <Box key={o.value} component="button" role="radio" aria-checked={mode === o.value} aria-label={o.label}
            onClick={() => setMode(o.value)} title={o.label}
            sx={{ all: "unset", flex: 1, display: "grid", placeItems: "center", height: 28, borderRadius: 999, cursor: "pointer",
              color: mode === o.value ? "ev.ink" : "text.secondary",
              bgcolor: mode === o.value ? "ev.surface" : "transparent",
              boxShadow: mode === o.value ? "0 1px 2px rgba(17,19,24,.12)" : "none",
              "&:focus-visible": { outline: `2px solid ${brand.blue600}` } }}>
            {o.icon}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("md"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const primaryRole = user.roles.find((r) => ROLE_LABELS[r]);

  const handleLogout = async () => {
    setMenuAnchor(null);
    await logout();
    navigate("/login");
  };

  const sidebar = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", p: 1.5, gap: 1.5 }}>
      <Box sx={{ px: 0.5, pt: 0.5, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Logo size={28} />
        {desktop && <NotificationBell />}
      </Box>
      <SearchBox />
      <Box component="nav" aria-label="Main" sx={{ flex: 1, overflowY: "auto" }}>
        {navFor(user).map((group) => (
          <Box key={group.section} sx={{ mb: 1.5 }}>
            <Typography variant="overline" color="text.secondary" sx={{ px: 1.25, display: "block", mb: 0.5 }}>
              {group.section}
            </Typography>
            {group.items.map((item) => (
              <NavItem key={item.label} item={item} onNavigate={() => setMobileOpen(false)} />
            ))}
          </Box>
        ))}
      </Box>
      <Box component="button" onClick={(e) => setMenuAnchor(e.currentTarget)} aria-label="Account menu"
        sx={{ all: "unset", display: "flex", alignItems: "center", gap: 1.25, p: 1, borderRadius: "12px", cursor: "pointer",
          "&:hover": { bgcolor: "ev.sunken" }, "&:focus-visible": { outline: `2px solid ${brand.blue600}` } }}>
        <Avatar sx={{ width: 32, height: 32, bgcolor: brand.orange600, color: "#fff", fontSize: 13, fontWeight: 600 }}>
          {initials(user.fullName)}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 500, color: "ev.ink" }} noWrap>{user.fullName}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="p">{ROLE_LABELS[primaryRole] ?? ""}</Typography>
        </Box>
        <UnfoldMore sx={{ fontSize: 18, color: "text.secondary" }} />
      </Box>
    </Box>
  );

  const sidebarPaper = {
    width: SIDEBAR_WIDTH,
    bgcolor: "ev.surface",
    border: 1,
    borderColor: "ev.border",
    borderRadius: "20px",
    m: 1.5,
    height: "calc(100% - 24px)",
    boxSizing: "border-box",
  };

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      <Box sx={{ width: { md: SIDEBAR_WIDTH + 24 }, flexShrink: { md: 0 } }}>
        {desktop ? (
          <Drawer variant="permanent" open PaperProps={{ sx: sidebarPaper }}>{sidebar}</Drawer>
        ) : (
          <Drawer variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)} ModalProps={{ keepMounted: true }}
            PaperProps={{ sx: sidebarPaper }}>
            {sidebar}
          </Drawer>
        )}
      </Box>

      <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { minWidth: 240 } } }}>
        <Box sx={{ px: 2, py: 1 }}>
          <Typography sx={{ fontWeight: 600, color: "ev.ink" }}>{user.fullName}</Typography>
          <Typography variant="body2" color="text.secondary">{user.email}</Typography>
        </Box>
        <ThemeChoice />
        <MenuItem onClick={() => { setMenuAnchor(null); navigate("/profile"); }}>
          <ListItemIcon><PersonOutline fontSize="small" /></ListItemIcon>Profile and security
        </MenuItem>
        <MenuItem onClick={handleLogout}>
          <ListItemIcon><Logout fontSize="small" /></ListItemIcon>Log out
        </MenuItem>
      </Menu>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        {!desktop && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, pt: 1.5 }}>
            <IconButton edge="start" aria-label="Open menu" onClick={() => setMobileOpen(true)}><MenuIcon /></IconButton>
            <Logo size={24} />
            <Box sx={{ flex: 1 }} />
            <NotificationBell />
          </Box>
        )}
        <Box component="main" sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, md: 3 }, maxWidth: 1320 }}>
          <Suspense fallback={<LinearProgress aria-label="Loading page" sx={{ borderRadius: 1 }} />}>
            <Outlet />
          </Suspense>
        </Box>
      </Box>
    </Box>
  );
}
