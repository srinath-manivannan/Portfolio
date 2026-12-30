import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ColorMode } from '@/shared/theme/theme';
import type { RoleLensId } from '@/shared/types/portfolio.types';

interface UiState {
  colorMode: ColorMode;
  activeRoleLens: RoleLensId;
  commandOpen: boolean;
}

const initialState: UiState = {
  colorMode: 'light',
  activeRoleLens: 'all',
  commandOpen: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleColorMode(state) {
      state.colorMode = state.colorMode === 'dark' ? 'light' : 'dark';
    },
    setColorMode(state, action: PayloadAction<ColorMode>) {
      state.colorMode = action.payload;
    },
    setRoleLens(state, action: PayloadAction<RoleLensId>) {
      state.activeRoleLens = action.payload;
    },
    setCommandOpen(state, action: PayloadAction<boolean>) {
      state.commandOpen = action.payload;
    },
  },
});

export const { toggleColorMode, setColorMode, setRoleLens, setCommandOpen } = uiSlice.actions;
export default uiSlice.reducer;
