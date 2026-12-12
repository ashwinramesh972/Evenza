import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import { Button, Menu, MenuItem } from "@mui/material";
import { useState } from "react";

import { calendarFileUrl, googleCalendarUrl } from "../data/calendar";

export default function AddToCalendar({ event }) {
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <Button variant="outlined" startIcon={<CalendarMonthOutlined />} onClick={(e) => setAnchor(e.currentTarget)}>
        Add to calendar
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem component="a" href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" onClick={() => setAnchor(null)}>
          Google Calendar
        </MenuItem>
        <MenuItem component="a" href={calendarFileUrl(event)} download onClick={() => setAnchor(null)}>
          Apple / Outlook (.ics file)
        </MenuItem>
      </Menu>
    </>
  );
}
