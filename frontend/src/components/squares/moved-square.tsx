import type { Teams } from "../game-pieces";
import BaseSquare from "./base-square";

export default function MovedSqare({
  prepositions,
  hide,
  move_position,
  player_view = "white",
}: {
  hide: boolean;
  prepositions: "from" | "to";
  move_position: string;
  player_view: Teams;
}) {
  return (
    <BaseSquare
      custom_class={`last-move ${hide ? "hidden" : "flex"}`}
      player_view={player_view}
      position={move_position}
    >
      <div className={`w-full aspect-square move-${prepositions}`} />
    </BaseSquare>
  );
}
