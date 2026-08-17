import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import { routes } from "./routes";
import { useDispatch } from "react-redux";
import { updateAuth, updateUsername } from "@store/user";
import axios from "axios";
import { useEffect } from "react";
import { SnowflakeId } from "@akashrajpurohit/snowflake-id";
import Cookies from "universal-cookie";

const snowflake = SnowflakeId();

export default function Router({
  defaultLayout = <Outlet />,
}: {
  defaultLayout?: JSX.Element;
}) {
  const dispatch = useDispatch();
  const cookies = new Cookies(null, { path: "/" });
  useEffect(() => {
    const id = `${snowflake.generate()}`;

    if (cookies.get("token") !== undefined) {
      axios
        .get("/api/get-user")
        .then((response) => {
          dispatch(updateUsername(response.data.username));
          dispatch(updateAuth(true));
        })
        .catch(() => {
          dispatch(updateUsername(`guest-${snowflake.generate()}`));
          dispatch(updateAuth(false));
        });
    } else {
      dispatch(updateUsername(`guest-${snowflake.generate()}`));
      dispatch(updateAuth(false));
      cookies.set("user_id", id);
    }
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={defaultLayout}>
          {routes.map((route) => {
            return (
              <Route
                path={route.path}
                key={route.path}
                element={route.component}
              />
            );
          })}
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
