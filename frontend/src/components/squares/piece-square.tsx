import type { Piece } from "../game-pieces";
import BaseSquare from "./base-square";

export default function PieceSquare({
  piece,
  selected,
  on_select,
}: {
  piece: Piece;
  selected: boolean;
  on_select: (piece: Piece) => void;
}) {
  return (
    <BaseSquare
      custom_class={`${piece.name} ${piece.team} bg-center bg-no-repeat bg-size-[85%_85%]  ${selected ? "selected" : ""} transition-transform duration-150 ease-in`}
      onClick={() => on_select(piece)}
      custom_style={{
        backgroundImage: `url("${piece.get_image()}")`,
        transform: `translate(${piece.get_translate_values()})`,
      }}
    />
  );
}
