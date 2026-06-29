import {
  Piece,
  Pawn,
  Rook,
  Knight,
  Bishop,
  Queen,
  get_translate_values_by_position,
  get_cords_from_grid_position,
  get_grid_position_from_cords,
} from "./game-pieces";
import CONSTANTS from "../constants";

export default function Promote({
  piece,
  promote,
}: {
  piece: Pawn;
  promote: (choice: Piece) => void;
}) {
  if (!piece || !promote) {
    throw console.error("[react]: Invalid props have been passed in.");
  }
  const promotionOption = [
    new Queen(piece.position, piece.team),
    new Knight(piece.position, piece.team),
    new Rook(piece.position, piece.team),
    new Bishop(piece.position, piece.team),
  ];

  const { x, y } = get_cords_from_grid_position(piece.position);

  return (
    <div className="absolute top-0 left-0 w-full h-full bg-black/30 options">
      {promotionOption.map((option, index) => (
        <>
          <div
            key={`option-${option.position}`}
            className={`option-${option.name} absolute top-0 left-0 aspect-square bg-gray-500 shadow-xl rounded-[50%] bg-center bg-no-repeat bg-size-[75%_75%] hover:rounded-none hover:cursor-pointer hover:bg-hover-promtion transition-all duration-150 ease-in`}
            onClick={() => promote(option)}
            style={{
              width: `${CONSTANTS.piece_size}%`,
              transform: `translate(${get_translate_values_by_position({ x, y: y + (piece.direction === "n" ? index * -1 : index) })})`,
              backgroundImage: `url("${option.get_image()}")`,
            }}
          />
        </>
      ))}
    </div>
  );
}
