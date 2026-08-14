import { getPath } from "@/router/routes";
import { addError } from "@/stores/alert";
import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import WhitePiece from "@assets/Piece=Pawn, Side=White.svg?react";
import BlackPiece from "@assets/Piece=Pawn, Side=Black.svg?react";
import Cross from "@assets/cross.svg?react";

const storageLength = () => Number(localStorage.getItem("length") ?? 30);
const storageIncrements = () => Number(localStorage.getItem("increments") ?? 5);

export default function CreateGame(props: { close: () => void }) {
  const [length, setLength] = useState(storageLength());
  const [increments, setIncrement] = useState(storageIncrements());
  const [team, setTeam] = useState<"white" | "black" | undefined>(undefined);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const timeToValues = (time: string) => {
    if (!time.includes("+")) {
      return;
    }
    const values = time.split("+");
    return { length: Number(values[0]), increments: Number(values[1]) };
  };

  const formatTime = (length: number, increments: number) => {
    return `${length}+${increments}`;
  };

  const createLobby = () => {
    if (!team) {
      return dispatch(
        addError("Need to select a side before creating a lobby"),
      );
    }
    axios
      .post("/api/create-game", {
        length,
        increments,
        team,
      })
      .then((response) => {
        navigate(getPath("game", String(response.data.id)));
      })
      .catch((err) => {
        dispatch(addError(err.response.data.message));
      });
  };

  const presets = [
    "1+0",
    "2+1",
    "3+0",
    "5+0",
    "5+3",
    "10+0",
    "10+5",
    "15+10",
    "30+0",
    "30+2",
  ];

  const setValues = (preset: string) => {
    const { length: newLength, increments: newIncrements } = timeToValues(
      preset,
    ) ?? {
      length,
      increments,
    };

    setIncrement(newIncrements);
    setLength(newLength);
  };

  useEffect(() => {
    localStorage.setItem("length", String(length));
  }, [length]);

  useEffect(() => {
    localStorage.setItem("increments", String(increments));
  }, [increments]);

  const onEscKeyPress = useCallback((event) => {
    if (event.key !== "Escape") {
      return;
    }

    props.close();
  }, []);

  useEffect(() => {
    document.addEventListener("keydown", onEscKeyPress, false);

    return () => {
      document.removeEventListener("keydown", onEscKeyPress, false);
    };
  }, [onEscKeyPress, props.close]);

  return (
    <div className="fixed top-0 left-0 w-screen h-screen z-999 flex items-center justify-center">
      <div
        className="bg-black/20 h-full w-full absolute"
        onClick={() => props.close()}
      ></div>
      <div className="flex flex-col gap-8 w-1/2 z-1000 relative">
        <button
          className="hover:cursor-pointer absolute hover:bg-red-500 top-0 right-0 w-10 h-10 text-white fill-white bg-header rounded-full overflow-hidden translate-x-1/3 -translate-y-1/3 z-1001"
          onClick={() => props.close()}
        >
          <Cross />
        </button>
        <div className="bg-dark-tile text-white overflow-hidden rounded-2xl w-full">
          <div className="w-full p-4 bg-header flex justify-between relative">
            <h2>Game Setup</h2>
          </div>
          <div className="py-8 flex flex-col gap-8 px-8">
            <div className="flex gap-8 items-center justify-center">
              <div
                className={`${team === "white" ? "bg-hover-promotion" : "bg-header hover:cursor-pointer hover:bg-light-tile"} p-2 rounded-md`}
                onClick={() => setTeam("white")}
              >
                <WhitePiece />
              </div>
              <div
                className={`${team === "black" ? "bg-hover-promotion" : "bg-header hover:cursor-pointer hover:bg-light-tile"} p-2 rounded-md`}
                onClick={() => setTeam("black")}
              >
                <BlackPiece />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-8 relative">
              <label htmlFor="minutes" className="flex flex-col gap-2">
                <span className="flex justify-between items-center">
                  <span>Minutes per side</span>
                  <span className="bg-header px-2 py-1 rounded-md">
                    {length}
                  </span>
                </span>
                <input
                  id="minutes"
                  type="range"
                  min="0"
                  max="180"
                  value={length}
                  className="slider w-full hover:cursor-pointer"
                  onChange={(e) => {
                    setLength(Number(e.target.value));
                  }}
                />
              </label>
              <p className="absolute left-[49%] top-[8%]">+</p>
              <label htmlFor="increments" className="flex flex-col gap-2">
                <span className="flex justify-between items-center">
                  <span className="bg-header  px-2 py-1 rounded-md">
                    {increments}
                  </span>
                  <span>Increments in seconds</span>
                </span>
                <input
                  id="increments"
                  type="range"
                  min="0"
                  max="180"
                  value={increments}
                  className="slider w-full hover:cursor-pointer"
                  onChange={(e) => {
                    setIncrement(Number(e.target.value));
                  }}
                />
              </label>
            </div>
            <div className="flex gap-2">
              {presets.map((preset) => {
                return (
                  <button
                    className={` px-2 py-1 rounded-md text-sm ${preset === formatTime(length, increments) ? "bg-hover-promotion" : "hover:bg-dark-tile bg-light-tile hover:cursor-pointer"}`}
                    onClick={() => setValues(preset)}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full p-4 bg-header flex justify-center">
            <button
              className="bg-light-tile px-4 py-2 rounded-md hover:bg-dark-tile hover:cursor-pointer"
              onClick={() => createLobby()}
            >
              Create Lobby
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
