// import Home from "../pages/index";
import { Navigate } from "react-router-dom";
import Login from "@pages/login";
import Game from "@pages/game";
import Register from "@pages/register";

export const routes = [
  {
    path: "/login",
    name: "login",
    component: <Login />,
  },
  {
    path: "/game/:id",
    name: "game",
    component: <Game />,
  },
  {
    path: "/register",
    name: "register",
    component: <Register />,
    meta: {
      noNavigateWhilstAuth: true,
    },
  },
  {
    path: "",
    name: "catch",
    component: <Navigate to="/game" />,
  },
  // { path: "/crash", name: "crash", component: <Crash /> },
];

export const getPath = (name: string) => {
  return routes.find((route) => route.name === name)?.path ?? "#";
};
