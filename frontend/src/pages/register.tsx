import axios from "axios";
import { useState } from "react";
import { addSuccess, addError } from "@store/alert";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { getPath } from "@/router/routes";

export default function Register() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const submit = (event) => {
    event.preventDefault();

    if (
      username.length === 0 ||
      email.length === 0 ||
      password.length === 0 ||
      confirmPassword.length === 0
    ) {
      return;
    }

    console.log(password, confirmPassword, password === confirmPassword);

    if (password !== confirmPassword) {
      return dispatch(addError("Passwords do not match"));
    }

    axios
      .post("/api/register", {
        username,
        email,
        password,
      })
      .then(async () => {
        await dispatch(addSuccess("Successfully registered!"));
        navigate(getPath("game"));
      })
      .catch(async (err) => {
        await dispatch(addError(err.response.data.message));
      });
  };

  return (
    <div className="bg-dark-tile text-white overflow-hidden rounded-2xl">
      <div className="w-full p-4 bg-header">
        <h1>Register</h1>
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

          <label htmlFor="email" className="flex flex-col gap-1 text-gray-400">
            Email
            <input
              id="email"
              type="text"
              className="bg-light-tile py-2 px-4 rounded-md"
              placeholder="Enter email"
              tabIndex={1}
              onChange={(e) => {
                setEmail(e.target.value);
              }}
            />
          </label>

          <label
            htmlFor="password"
            className="flex flex-col gap-1 text-gray-400"
          >
            Password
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

          <label
            htmlFor="confirm-password"
            className="flex flex-col gap-1 text-gray-400"
          >
            Confirm password
            <input
              id="confirm-password"
              type="password"
              tabIndex={1}
              className="bg-light-tile py-2 px-4 rounded-md"
              placeholder="Enter password"
              onChange={(e) => {
                setConfirmPassword(e.target.value);
              }}
            />
          </label>

          <button
            type="submit"
            tabIndex={1}
            className="border border-blue-500 bg-blue-400 px-4 py-2 rounded-lg"
          >
            Register
          </button>
          <p className="text-gray-400 w-full flex gap-1 justify-center">
            Already have an account?
            <a
              tabIndex={2}
              className="text-blue-400 hover:underline"
              href={getPath("login")}
            >
              Login
            </a>
          </p>
        </form>
      </div>
    </div>
  );
}
