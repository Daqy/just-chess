import axios from "axios";
import { useState } from "react";
import { addSuccess, addError } from "@store/alert";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { getPath } from "@/router/routes";
import { updateAuth, updateUsername } from "@/stores/user";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const submit = (event) => {
    event.preventDefault();

    axios
      .post("/api/login", {
        username,
        password,
      })
      .then(() => {
        dispatch(addSuccess("Successfully login!"));
        navigate(getPath("games"));

        axios.get("/api/get-user").then((response) => {
          dispatch(updateUsername(response.data.username));
          dispatch(updateAuth(true));
        });
      })
      .catch((err) => {
        dispatch(addError(err.response.data.message));
      });
  };

  return (
    <div className="bg-dark-tile text-white overflow-hidden rounded-2xl">
      <div className="w-full p-4 bg-header">
        <h1>Login</h1>
      </div>
      <div className="p-4 flex flex-col gap-8 px-24 py-18">
        <h2 className="text-3xl">Welcome to Just-Chess</h2>

        <form className="flex gap-6 flex-col" onSubmit={submit}>
          <label
            htmlFor="username"
            className="flex flex-col gap-1 text-gray-400"
          >
            Username
            <input
              id="username"
              type="text"
              className="bg-light-tile py-2 px-4 rounded-md"
              placeholder="Enter username"
              tabIndex={1}
              onChange={(e) => {
                setUsername(e.target.value);
              }}
            />
          </label>
          <label
            htmlFor="password"
            className="flex flex-col gap-1 text-gray-400"
          >
            <span className="flex justify-between">
              Password
              <a
                className="hover:underline text-blue-400"
                href={getPath("forgot-password")}
                tabIndex={2}
              >
                Reset password
              </a>
            </span>
            <input
              id="password"
              type="password"
              tabIndex={1}
              className="bg-light-tile py-2 px-4 rounded-md"
              placeholder="Enter password"
              onChange={(e) => {
                setPassword(e.target.value);
              }}
            />
          </label>

          <button
            type="submit"
            tabIndex={1}
            className="border border-blue-500 bg-blue-400 px-4 py-2 rounded-lg"
          >
            Log in
          </button>
          <p className="flex gap-1 text-gray-400 w-full justify-center">
            Don't have an account?
            <a
              tabIndex={2}
              className="text-blue-400 hover:underline"
              href={getPath("register")}
            >
              Register here
            </a>
          </p>
        </form>
      </div>
    </div>
  );
}
