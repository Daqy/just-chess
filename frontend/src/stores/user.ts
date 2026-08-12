import { createSlice } from "@reduxjs/toolkit";
import type { RootState } from ".";

export const counterSlice = createSlice({
  name: "user",
  initialState: {
    username: "",
  },
  reducers: {
    updateUsername: (state, action) => {
      state.username = action.payload;
    },
  },
});

export const { updateUsername } = counterSlice.actions;
export const useUsername = (state: RootState) => state.user.username;
export default counterSlice.reducer;
