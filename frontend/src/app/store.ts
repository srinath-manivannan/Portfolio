import { combineReducers, configureStore } from '@reduxjs/toolkit';
import uiReducer from '@/shared/state/uiSlice';
import portfolioReducer from '@/features/portfolio/portfolioSlice';
import searchReducer from '@/features/search/searchSlice';
import ragReducer from '@/features/rag/ragSlice';
import voiceReducer from '@/features/voice/voiceSlice';
import warehouseReducer from '@/features/warehouse/warehouseSlice';
import extractReducer from '@/features/extract/extractSlice';
import adminReducer from '@/features/admin/adminSlice';

const rootReducer = combineReducers({
  ui: uiReducer,
  portfolio: portfolioReducer,
  search: searchReducer,
  rag: ragReducer,
  voice: voiceReducer,
  warehouse: warehouseReducer,
  extract: extractReducer,
  admin: adminReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

/** Builds a store. The app makes one; each component test makes its own, so tests never share state. */
export function makeStore(preloadedState?: Partial<RootState>) {
  return configureStore({ reducer: rootReducer, preloadedState });
}

export const store = makeStore();

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
