import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  extractAdminError,
  fetchAuditLog,
  getAdminSession,
  loginAdmin,
  logoutAdmin,
} from '@/features/admin/adminService';
import type { AuditEntry, StorageMode } from '@/features/admin/admin.types';
import type { RequestStatus } from '@/shared/types/portfolio.types';

/** Stores ONLY non-sensitive session metadata — NEVER passwords or tokens (Rule 57). */
interface AdminState {
  authenticated: boolean;
  configured: boolean;
  email: string | null;
  expiresAt: string | null;
  storage: StorageMode | null;
  auditLog: AuditEntry[];
  sessionStatus: RequestStatus;
  loginStatus: RequestStatus;
  error: string | null;
}

const initialState: AdminState = {
  authenticated: false,
  configured: false,
  email: null,
  expiresAt: null,
  storage: null,
  auditLog: [],
  sessionStatus: 'idle',
  loginStatus: 'idle',
  error: null,
};

export const checkAdminSession = createAsyncThunk(
  'admin/checkSession',
  async (_, { rejectWithValue }) => {
    try {
      return await getAdminSession();
    } catch (err) {
      return rejectWithValue(extractAdminError(err));
    }
  },
);

export const signInOwner = createAsyncThunk(
  'admin/login',
  async (creds: { email: string; password: string }, { rejectWithValue }) => {
    try {
      return await loginAdmin(creds.email, creds.password);
    } catch (err) {
      return rejectWithValue(extractAdminError(err));
    }
  },
);

export const signOutOwner = createAsyncThunk('admin/logout', async () => {
  await logoutAdmin();
});

export const loadAuditLog = createAsyncThunk(
  'admin/auditLog',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchAuditLog();
    } catch (err) {
      return rejectWithValue(extractAdminError(err));
    }
  },
);

const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {
    clearAdminError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(checkAdminSession.pending, (state) => {
        state.sessionStatus = 'loading';
      })
      .addCase(checkAdminSession.fulfilled, (state, action) => {
        state.sessionStatus = 'succeeded';
        state.authenticated = action.payload.authenticated;
        state.configured = action.payload.configured;
        state.email = action.payload.email;
        state.expiresAt = action.payload.expiresAt;
        state.storage = action.payload.storage ?? null;
      })
      .addCase(checkAdminSession.rejected, (state) => {
        state.sessionStatus = 'failed';
        state.authenticated = false;
        state.email = null;
        state.expiresAt = null;
        state.storage = null;
      })
      .addCase(signInOwner.pending, (state) => {
        state.loginStatus = 'loading';
        state.error = null;
      })
      .addCase(signInOwner.fulfilled, (state, action) => {
        state.loginStatus = 'succeeded';
        state.authenticated = true;
        state.configured = true;
        state.email = action.payload.email;
        state.expiresAt = action.payload.expiresAt;
        state.storage = action.payload.storage ?? null;
      })
      .addCase(signInOwner.rejected, (state, action) => {
        state.loginStatus = 'failed';
        state.error = String(action.payload ?? 'Login failed.');
      })
      .addCase(signOutOwner.fulfilled, (state) => {
        // Clear owner state immediately on logout (Rule 58)
        state.authenticated = false;
        state.email = null;
        state.expiresAt = null;
        state.storage = null;
        state.auditLog = [];
        state.error = null;
      })
      .addCase(loadAuditLog.fulfilled, (state, action) => {
        state.auditLog = action.payload;
      });
  },
});

export const { clearAdminError } = adminSlice.actions;
export default adminSlice.reducer;
