import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Lock, ShieldCheck } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { checkAdminSession, clearAdminError, signInOwner } from '@/features/admin/adminSlice';

export default function AdminLoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { authenticated, configured, sessionStatus, loginStatus, error } = useAppSelector(
    (s) => s.admin,
  );
  const backendMode = useAppSelector((s) => s.portfolio.backendMode);

  // Kept strictly in local component state — never stored in Redux or browser storage
  const [email, setEmail] = useState('srinathmpro2001@gmail.com');
  const [password, setPassword] = useState('');

  useEffect(() => {
    void dispatch(checkAdminSession());
    return () => {
      dispatch(clearAdminError());
    };
  }, [dispatch]);

  useEffect(() => {
    if (authenticated) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [authenticated, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await dispatch(signInOwner({ email, password }));
    setPassword('');
    if (signInOwner.fulfilled.match(res)) {
      navigate('/admin/dashboard', { replace: true });
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 6, md: 10 } }}>
      <Paper sx={{ p: { xs: 3, sm: 4.5 } }}>
        <Stack spacing={2.5} component="form" onSubmit={(e) => void handleSubmit(e)}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2.5,
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'rgba(16, 185, 129, 0.14)',
                color: 'primary.main',
              }}
            >
              <Lock size={20} />
            </Box>
            <Box>
              <Typography variant="h5" component="h1">Owner Studio Login</Typography>
              <Typography variant="caption" color="text.secondary" className="mono">
                HttpOnly session cookie · CSRF header · lockout after 5 wrong passwords
              </Typography>
            </Box>
          </Stack>

          <Typography variant="body2" color="text.secondary">
            Private area for the site owner. It edits the profile text, projects and experience without a new deployment.
          </Typography>

          {backendMode !== 'live' && (
            <Alert severity="info">
              The FastAPI server is not connected on this address, so the site is read-only. Run it locally (
              <code>docker compose up</code> / <code>uvicorn</code>) or connect a hosted API via{' '}
              <code>VITE_API_BASE_URL</code> in Vercel env vars to sign in and persist edits.
            </Alert>
          )}

          {backendMode === 'live' && sessionStatus === 'succeeded' && !configured && (
            <Alert severity="warning">
              Backend is running, but <code>ADMIN_PASSWORD</code> / <code>ADMIN_PASSWORD_HASH</code> is not set yet. Configure it in your server environment (no default password is shipped for security).
            </Alert>
          )}

          {backendMode === 'live' && error && <Alert severity="error">{error}</Alert>}

          <TextField
            label="Owner Email"
            type="email"
            required
            fullWidth
            size="small"
            disabled={backendMode !== 'live'}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
          />
          <TextField
            label="Owner Password"
            type="password"
            required
            fullWidth
            size="small"
            disabled={backendMode !== 'live'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            startIcon={<ShieldCheck size={17} />}
            disabled={loginStatus === 'loading' || backendMode !== 'live'}
          >
            {backendMode === 'checking'
              ? 'Checking the server…'
              : backendMode !== 'live'
                ? 'Server needed to sign in'
                : loginStatus === 'loading'
                  ? 'Verifying…'
                  : 'Sign In as Owner'}
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
}
