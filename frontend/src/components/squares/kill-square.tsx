import type { Teams } from "../game-pieces";
import BaseSquare from "./base-square";

export default function KillSquare({
  move_position,
  on_kill_move,
  player_view = "white",
}: {
  move_position: string;
  on_kill_move: (move: string) => void;
  player_view: Teams;
}) {
  return (
    <BaseSquare
      custom_class={`kill-move bg-theme`}
      player_view={player_view}
      onClick={() => on_kill_move(move_position)}
      position={move_position}
    />
  );
}
