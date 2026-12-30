import { configureStore } from '@reduxjs/toolkit';
import uiReducer from '@/shared/state/uiSlice';
import portfolioReducer from '@/features/portfolio/portfolioSlice';
import searchReducer from '@/features/search/searchSlice';
import ragReducer from '@/features/rag/ragSlice';
import voiceReducer from '@/features/voice/voiceSlice';
import warehouseReducer from '@/features/warehouse/warehouseSlice';
import extractReducer from '@/features/extract/extractSlice';
import adminReducer from '@/features/admin/adminSlice';

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    portfolio: portfolioReducer,
    search: searchReducer,
    rag: ragReducer,
    voice: voiceReducer,
    warehouse: warehouseReducer,
    extract: extractReducer,
    admin: adminReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
