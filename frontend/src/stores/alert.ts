import type { Themes } from "@/components/alerts";
import { createSlice } from "@reduxjs/toolkit";
import { SnowflakeId } from "@akashrajpurohit/snowflake-id";
import type { RootState } from ".";

const snowflake = SnowflakeId();

type Alerts = Array<{
  key: string;
  theme: keyof Themes;
  title: string;
  description: "test";
}>;

type InitialState = { items: Alerts };
const initialState: InitialState = {
  items: [],
};

export const counterSlice = createSlice({
  name: "alert",
  initialState,
  reducers: {
    addAlert: (state, action) => {
      if (!action.payload) {
        return;
      }
      state.items.push(action.payload);
    },
    addError: (state, action) => {
      if (!action.payload) {
        return;
      }
      state.items.push({
        key: snowflake.generate(),
        theme: "error",
        title: "Error has occured!",
        description: action.payload,
      });
    },
    addSuccess: (state, action) => {
      if (!action.payload) {
        return;
      }

      state.items.push({
        key: snowflake.generate(),
        theme: "success",
        title: "Success!",
        description: action.payload,
      });
    },
    dismiss: (state, action) => {
      if (!action.payload) {
        return;
      }

      state.items = state.items.filter((item) => item.key != action.payload);
    },
  },
});

export const { addAlert, addError, dismiss, addSuccess } = counterSlice.actions;
export const useAlerts = (state: RootState) => state.alerts.items;
export default counterSlice.reducer;
