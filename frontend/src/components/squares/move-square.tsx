import type { Teams } from "../game-pieces";
import BaseSquare from "./base-square";

export default function MoveSquare({
  move_position,
  on_move,
  player_view = "white",
}: {
  move_position: string;
  on_move: (move: string) => void;
  player_view: Teams;
}) {
  return (
    <BaseSquare
      key={move_position}
      custom_class="move"
      onClick={() => on_move(move_position)}
      player_view={player_view}
      position={move_position}
    >
      <div className="circle rounded-full w-1/4 aspect-square bg-theme" />
    </BaseSquare>
  );
}
