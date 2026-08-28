import { getPath } from "@/router/routes";
import { useEffect, useState } from "react";
import Add from "@assets/add.svg?react";
import CreateGame from "@/components/create-game";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import { addError } from "@/stores/alert";
import { useIsAuth } from "@/stores/user";
import { io } from "socket.io-client";

const socket = io("/games", {
  autoConnect: false,
});

type ChessGame = {
  id: number;
  belongs_to: string;
  state: string;
  result: string;
  white_team: number;
  black_team: number;
  length_of_game: number;
  increments: number;
};
export default function Games() {
  const [lobbies, setLobbies] = useState<ChessGame[]>([]);
  const [openModal, setModalState] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const isAuth = useSelector(useIsAuth);

  const formatTime = (length: number, increments: number) => {
    return `${length}+${increments}`;
  };

  useEffect(() => {
    if (isAuth) {
      axios.get("/api/latest-game").then(({ data }) => {
        navigate(getPath("game", data.id));
      });
    }
  }, []);

  const gamesHandler = (data) => {
    setLobbies(() => {
      return data;
    });
  };

  const gameCreatedHandler = (data) => {
    setLobbies((lobbies) => {
      if (lobbies.find((lobby) => lobby.id === data.id)) {
        return lobbies;
      }
      return [...lobbies, data];
    });
  };

  useEffect(() => {
    socket.connect();

    socket.emit("get-games");

    socket.on("games", gamesHandler);
    socket.on("game-created", gameCreatedHandler);

    return () => {
      socket.off("games", gamesHandler);
      socket.off("game-created", gameCreatedHandler);
    };
  }, []);

  const joinGame = (event, id: number) => {
    // prevent href from navigating
    // done so user can see the link they would be navigating to.
    event.preventDefault();

    if (isAuth) {
      // allow to join game
      return axios
        .post("/api/join-game", {
          id,
        })
        .then((response) => {
          navigate(getPath("game", String(response.data.id)));
        })
        .catch((err) => {
          dispatch(addError(err.response.data.message));
        });
    } else {
      // allow user to spectate
      navigate(getPath("game", String(id)));
    }
  };

  return (
    <div className="flex flex-col gap-8 w-1/2">
      <div className="bg-dark-tile text-white overflow-hidden rounded-2xl w-full">
        <div className="w-full p-4 bg-header flex justify-between">
          <h1>Lobbies</h1>
          {isAuth ? (
            <>
              <button
                onClick={() => setModalState((state) => !state)}
                className="hover:bg-light-tile hover:cursor-pointer aspect-square p-1 w-6 flex items-center justify-center rounded-md"
              >
                <Add className="fill-white text-white stroke-white" />
              </button>
              {openModal ? (
                <CreateGame close={() => setModalState(false)} />
              ) : (
                <></>
              )}
            </>
          ) : (
            <></>
          )}
        </div>
        <div className="py-2">
          <div className="grid grid-cols-4 text-gray-400 px-4 py-2 capitalize">
            <p>User</p>
            <p>Mode</p>
            <p>State</p>
            <p>Team</p>
          </div>
          {lobbies.length > 0 ? (
            lobbies.map((lobby) => {
              return (
                <div className="grid grid-cols-4 bg-light-tile px-4 py-2 hover:bg-hover-promotion relative items-center">
                  <p>{lobby.belongs_to}</p>
                  <p>{formatTime(lobby.length_of_game, lobby.increments)}</p>
                  <p>{lobby.state}</p>
                  <div
                    className="w-4 h-4"
                    style={{
                      backgroundColor: !lobby.white_team
                        ? "var(--color-team-white)"
                        : "var(--color-team-black)",
                      border: `solid 1px ${
                        lobby.white_team
                          ? "var(--color-team-white)"
                          : "var(--color-team-black)"
                      }`,
                    }}
                  ></div>
                  <a
                    onClick={(event) => joinGame(event, lobby.id)}
                    href={getPath("game", String(lobby.id))}
                    className="absolute inset-0 hover:cursor-pointer"
                  />
                </div>
              );
            })
          ) : (
            <p className="text-center text-gray-500 py-4">No lobbies found</p>
          )}
        </div>
      </div>
    </div>
  );
}
