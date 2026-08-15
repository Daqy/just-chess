// import Home from "../pages/index";
import { Navigate } from "react-router-dom";
import Login from "@pages/login";
import Game from "@pages/game";
import Games from "@pages/games";
import Register from "@pages/register";

export const routes = [
  {
    path: "/login",
    name: "login",
    component: <Login />,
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
    path: "/games",
    name: "games",
    component: <Games />,
  },
  {
    path: "/game/:id",
    name: "game",
    component: <Game />,
  },

  {
    path: "",
    name: "catch",
    component: <Navigate to="/games" />,
  },
  // { path: "/crash", name: "crash", component: <Crash /> },
];

export const getPath = (name: string, ...dynamicPaths: string[]) => {
  let path = routes.find((route) => route.name === name)?.path ?? "#";

  if (!path.includes(":")) {
    return path;
  }

  const shortPaths = path.split("/");
  let counter = 0;
  path = shortPaths
    .map((path) => {
      if (!path.includes(":")) {
        return path;
      }
      const newPath = dynamicPaths[counter];
      counter++;
      return newPath;
    })
    .join("/");

  return path;
};
