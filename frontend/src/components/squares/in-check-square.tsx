import type { Teams } from "../game-pieces";
import BaseSquare from "./base-square";

export default function InCheckSquare({
  position,
  player_view = "white",
}: {
  position: string;
  player_view: Teams;
}) {
  return (
    <BaseSquare
      custom_class={`check bg-theme`}
      position={position}
      player_view={player_view}
    />
  );
}
