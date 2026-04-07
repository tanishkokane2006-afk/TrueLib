import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  transCache: [],
  overdueCache: [],
  loading: false,
  error: null,
};

const transactionSlice = createSlice({
  name: 'transactions',
  initialState,
  reducers: {
    setTransactions: (state, action) => {
      state.transCache = action.payload;
      
      const dNow = new Date(); dNow.setHours(0,0,0,0);
      state.overdueCache = action.payload.filter(t => {
        if (t.status === 'issued') {
          const dueObj = new Date(t.dueDate);
          dueObj.setHours(0,0,0,0);
          if (dNow > dueObj) {
            return true;
          }
        }
        return false;
      });
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
  },
});

export const { setTransactions, setLoading, setError } = transactionSlice.actions;
export default transactionSlice.reducer;
