import { Outlet, useNavigate } from "react-router-dom";
import Alerts from "./alerts";
import { useDispatch, useSelector } from "react-redux";
import {
  updateAuth,
  updateUsername,
  useIsAuth,
  useUsername,
} from "@/stores/user";
import { getPath } from "@/router/routes";
import axios from "axios";
import { addError, addSuccess } from "@/stores/alert";
import { SnowflakeId } from "@akashrajpurohit/snowflake-id";

const snowflake = SnowflakeId();

export default function Layout() {
  const username = useSelector(useUsername);
  const isAuth = useSelector(useIsAuth);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const logout = async () => {
    await axios
      .post("/api/logout")
      .then(() => {
        dispatch(addSuccess("Successfully logout"));
        navigate(getPath("login"));
        dispatch(updateUsername(`guest-${snowflake.generate()}`));
        dispatch(updateAuth(false));
      })
      .catch((err) => {
        dispatch(addError(err.response.data.message));
      });
  };
  return (
    <div className="flex flex-col w-full h-full">
      <div className="text-white bg-header w-full h-20 flex items-center justify-between px-3">
        <h1
          onClick={() => navigate(getPath("games"))}
          className="text-3xl uppercase font-extrabold hover:cursor-pointer bg-hover-promotion w-fit px-2 aspect-square flex items-center justify-center"
        >
          jc
        </h1>

        <div className="flex gap-4">
          <p>{username}</p>

          {isAuth ? (
            <button
              className="hover:underline hover:cursor-pointer"
              onClick={() => logout()}
            >
              logout
            </button>
          ) : (
            <a href={getPath("login")}>login</a>
          )}
        </div>
      </div>
      <Alerts />
      <div className="grow flex items-center justify-center">
        <Outlet />
      </div>
    </div>
  );
}
