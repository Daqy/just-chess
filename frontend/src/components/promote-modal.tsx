import {
  Piece,
  Pawn,
  Rook,
  Knight,
  Bishop,
  Queen,
  get_translate_values_by_position,
  get_cords_from_grid_position,
  type Teams,
} from "./game-pieces";
import BaseSquare from "./squares/base-square";

export default function Promote({
  piece,
  on_promotion,
  player_view = "white",
}: {
  piece: Pawn;
  on_promotion: (choice: Piece) => void;
  player_view: Teams;
}) {
  if (!piece || !on_promotion) {
    throw console.error("[react]: Invalid props have been passed in.");
  }
  const promotionOption = [
    new Queen("1", piece.position, piece.team),
    new Knight("1", piece.position, piece.team),
    new Rook("1", piece.position, piece.team),
    new Bishop("1", piece.position, piece.team),
  ];

  const { x, y } = get_cords_from_grid_position(piece.position, player_view);

  return (
    <div className="absolute top-0 left-0 w-full h-full bg-black/30 options">
      {promotionOption.map((option, index) => (
        <BaseSquare
          player_view={player_view}
          key={`option-${option.name}-${option.position}`}
          custom_class={`option-${option.name} bg-gray-500 shadow-xl rounded-[50%] bg-center bg-no-repeat bg-size-[75%_75%] hover:rounded-none hover:cursor-pointer hover:bg-hover-promotion transition-all duration-150 ease-in`}
          onClick={() => on_promotion(option)}
          custom_style={{
            transform: `translate(${get_translate_values_by_position({ x, y: y + index * -1 })})`,
            backgroundImage: `url("${option.get_image()}")`,
          }}
        />
      ))}
    </div>
  );
}
