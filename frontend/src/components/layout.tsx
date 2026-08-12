import { Outlet } from "react-router-dom";
import Alerts from "./alerts";

export default function Layout() {
  return (
    <>
      <Alerts />
      <Outlet />
    </>
  );
}
