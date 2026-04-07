import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  booksCache: [],
  stats: { total: 0, available: 0, issued: 0 },
  loading: false,
  error: null,
};

const bookSlice = createSlice({
  name: 'books',
  initialState,
  reducers: {
    setBooks: (state, action) => {
      state.booksCache = action.payload;
      // Calculate Stats
      let t = 0, a = 0;
      action.payload.forEach(b => {
        t += parseInt(b.totalCopies) || 0;
        a += parseInt(b.availableCopies) || 0;
      });
      state.stats = { total: t, available: a, issued: t - a };
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
  },
});

export const { setBooks, setLoading, setError } = bookSlice.actions;
export default bookSlice.reducer;
