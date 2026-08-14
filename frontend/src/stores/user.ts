import { createSlice } from "@reduxjs/toolkit";
import type { RootState } from ".";

export const counterSlice = createSlice({
  name: "user",
  initialState: {
    username: "",
    auth: false,
  },
  reducers: {
    updateUsername: (state, action) => {
      state.username = action.payload;
    },
    updateAuth: (state, action) => {
      state.auth = action.payload;
    },
  },
});

export const { updateUsername, updateAuth } = counterSlice.actions;
export const useUsername = (state: RootState) => state.user.username;
export const useIsAuth = (state: RootState) => state.user.auth;
export default counterSlice.reducer;
