import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  usersCache: [],
  currentUser: null,
  userInitial: 'A',
  role: '',
  loading: false,
  error: null,
};

const userSlice = createSlice({
  name: 'users',
  initialState,
  reducers: {
    setUsers: (state, action) => {
      state.usersCache = action.payload;
    },
    setCurrentUser: (state, action) => {
      state.currentUser = action.payload;
      if (action.payload?.email) {
        state.userInitial = action.payload.email.charAt(0).toUpperCase();
      }
    },
    setUserRole: (state, action) => {
      state.role = action.payload;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
  },
});

export const { setUsers, setCurrentUser, setUserRole, setLoading, setError } = userSlice.actions;
export default userSlice.reducer;
