import { configureStore } from '@reduxjs/toolkit';
import bookReducer from './slices/bookSlice';
import userReducer from './slices/userSlice';
import transactionReducer from './slices/transactionSlice';
import uiReducer from './slices/uiSlice';

export const store = configureStore({
  reducer: {
    books: bookReducer,
    users: userReducer,
    transactions: transactionReducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false, // Firebase timestamps are not serializable but common in this project
    }),
});
