import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from "@mui/material";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../context/useAuth";

export default function SessionExpiredDialog() {
  const { sessionExpired, dismissSessionExpired } = useAuth();
  const navigate = useNavigate();

  const goToLogin = () => {
    dismissSessionExpired();
    navigate("/login");
  };

  return (
    <Dialog open={sessionExpired} onClose={goToLogin}>
      <DialogTitle>You've been logged out</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Your session ended. Log in again to pick up where you left off.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={goToLogin}>
          Log in
        </Button>
      </DialogActions>
    </Dialog>
  );
}
