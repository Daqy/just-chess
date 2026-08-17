import { useRef, type Ref } from "react";
import {
  get_translate_values_by_position,
  get_cords_from_grid_position,
  type Piece,
  type Teams,
} from "../game-pieces";
import BaseSquare from "./base-square";
import CONSTANTS from "@/constants";

export default function PieceSquare({
  piece,
  selected,
  on_select,
  player_view = "white",
  to_transform = true,
}: {
  piece: Piece;
  selected: boolean;
  on_select: (piece: Piece) => void;
  player_view?: Teams;
  to_transform?: boolean;
}) {
  return (
    <BaseSquare
      player_view={player_view}
      custom_class={`${piece.name} ${piece.team} bg-center bg-no-repeat bg-size-[85%_85%] ${selected ? "selected" : ""} transition-transform duration-150 ease-in`}
      onClick={() => on_select(piece)}
      custom_style={{
        backgroundImage: `url("${piece.get_image()}")`,
        transform: to_transform
          ? `translate(${get_translate_values_by_position(get_cords_from_grid_position(piece.position, player_view))})`
          : ``,
      }}
    />
  );
}
