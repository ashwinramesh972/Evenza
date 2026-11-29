import AdminPanelSettingsOutlined from "@mui/icons-material/AdminPanelSettingsOutlined";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import ConfirmationNumberOutlined from "@mui/icons-material/ConfirmationNumberOutlined";
import DashboardOutlined from "@mui/icons-material/DashboardOutlined";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";
import GroupOutlined from "@mui/icons-material/GroupOutlined";
import Logout from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import PersonOutline from "@mui/icons-material/PersonOutline";
import {
  AppBar,
  Avatar,
  Box,
  Divider,
  Drawer,
  IconButton,
  LinearProgress,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Suspense, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { useAuth } from "../context/useAuth";
import { colors } from "../theme";
import { hasRole, ROLE_LABELS, ROLES } from "../shared/utils/roles";
import Logo from "./Logo";

const DRAWER_WIDTH = 248;

// `soon` items are placeholders for later steps — shown but not clickable.
function navFor(user) {
  if (hasRole(user, ROLES.ADMIN)) {
    return [
      { to: "/admin", label: "Overview", icon: <DashboardOutlined />, end: true },
      { to: "/admin/users", label: "Users", icon: <GroupOutlined /> },
      { label: "Event approvals", icon: <AdminPanelSettingsOutlined />, soon: true },
    ];
  }
  if (hasRole(user, ROLES.CREATOR)) {
    return [
      { to: "/host", label: "Overview", icon: <DashboardOutlined />, end: true },
      { label: "My events", icon: <CalendarMonthOutlined />, soon: true },
      { label: "Browse events", icon: <ExploreOutlined />, soon: true },
    ];
  }
  return [
    { to: "/home", label: "Overview", icon: <DashboardOutlined />, end: true },
    { label: "Browse events", icon: <ExploreOutlined />, soon: true },
    { label: "My tickets", icon: <ConfirmationNumberOutlined />, soon: true },
  ];
}

const initials = (name = "") =>
  name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");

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

  const nav = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Toolbar sx={{ px: 2.5 }}>
        <Logo light size={26} />
      </Toolbar>
      <List sx={{ px: 1.5, flex: 1 }} aria-label="Main">
        {navFor(user).map((item) =>
          item.soon ? (
            <ListItemButton key={item.label} disabled sx={{ borderRadius: 2, mb: 0.5 }}>
              <ListItemIcon sx={{ color: "inherit", minWidth: 38 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} secondary="Coming soon"
                secondaryTypographyProps={{ sx: { color: "rgba(255,255,255,.6)", fontSize: 12 } }} />
            </ListItemButton>
          ) : (
            <ListItemButton
              key={item.to}
              component={NavLink}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                "&.active": { bgcolor: "rgba(255,255,255,.12)", boxShadow: `inset 3px 0 0 ${colors.marigold}` },
              }}
            >
              <ListItemIcon sx={{ color: "inherit", minWidth: 38 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          ),
        )}
      </List>
    </Box>
  );

  const drawerPaper = { width: DRAWER_WIDTH, bgcolor: colors.indigo, color: "#fff", border: 0 };

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        {desktop ? (
          <Drawer variant="permanent" open PaperProps={{ sx: drawerPaper }}>{nav}</Drawer>
        ) : (
          <Drawer variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }} PaperProps={{ sx: drawerPaper }}>
            {nav}
          </Drawer>
        )}
      </Box>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <AppBar position="sticky" color="inherit" sx={{ bgcolor: "background.default", borderBottom: 1, borderColor: "divider" }}>
          <Toolbar sx={{ gap: 1 }}>
            {!desktop && (
              <IconButton edge="start" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
                <MenuIcon />
              </IconButton>
            )}
            {!desktop && <Logo size={22} />}
            <Box sx={{ flex: 1 }} />
            <IconButton aria-label="Account menu" onClick={(e) => setMenuAnchor(e.currentTarget)}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: colors.marigold, color: colors.indigo, fontWeight: 600, fontSize: 15 }}>
                {initials(user.fullName)}
              </Avatar>
            </IconButton>
            <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}>
              <Box sx={{ px: 2, py: 1.25, minWidth: 220 }}>
                <Typography fontWeight={600}>{user.fullName}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {user.email}{primaryRole ? ` (${ROLE_LABELS[primaryRole]})` : ""}
                </Typography>
              </Box>
              <Divider />
              <MenuItem onClick={() => { setMenuAnchor(null); navigate("/profile"); }}>
                <ListItemIcon><PersonOutline fontSize="small" /></ListItemIcon>
                Profile and security
              </MenuItem>
              <MenuItem onClick={handleLogout}>
                <ListItemIcon><Logout fontSize="small" /></ListItemIcon>
                Log out
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

        <Box component="main" sx={{ p: { xs: 2, sm: 3, md: 4 }, maxWidth: 1200 }}>
          <Suspense fallback={<LinearProgress sx={{ mt: -2 }} aria-label="Loading page" />}>
            <Outlet />
          </Suspense>
        </Box>
      </Box>
    </Box>
  );
}
