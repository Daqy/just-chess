import { useState } from "react";
import Board from "./components/board";
import {
  Piece,
  Pawn,
  Queen,
  get_translate_values_by_position,
  get_cords_from_grid_position,
} from "./components/game-pieces";
import CONSTANTS from "./constants";
import "./game.css";

export default function Game() {
  const size = (1 / CONSTANTS.number_of_tile_per_row) * 100;

  const [pieces, setPieces] = useState<Array<Piece>>([
    ...Array(CONSTANTS.number_of_tile_per_row)
      .fill(null)
      .map(
        (_, index) => new Pawn(`${CONSTANTS.alphabet.charAt(index)}2`, "white"),
      ),

    new Queen("d1", "white"),

    new Queen("d4", "black"),
  ]);
  const [currentPiece, setCurrentPiece] = useState<Piece>();

  function movePiece(move: string) {
    pieces.forEach((piece) => {
      if (piece === currentPiece) {
        piece.move(move);
      }
    });
    setCurrentPiece(undefined);
  }

  return (
    <div className="game m-auto bg-base w-4/5 max-h-9/12 max-w-[75vh] aspect-square rounded-md overflow-hidden relative">
      <Board />
      {pieces.map((piece) => (
        <div
          key={piece.position}
          className={`${piece.name} ${piece.team} absolute top-0 left-0 aspect-square bg-center bg-no-repeat bg-size-[85%_85%] ${piece == currentPiece ? "selected" : ""}`}
          onClick={() => {
            if (currentPiece && currentPiece === piece) {
              return setCurrentPiece(undefined);
            }
            piece.generate_moves(pieces);
            setCurrentPiece(piece);
          }}
          style={{
            width: `${size}%`,
            transform: `translate(${piece.get_translate_values()})`,
            backgroundImage: `url("${piece.get_image()}")`,
          }}
        />
      ))}
      {currentPiece?.moves.passive.map((move) => (
        <div
          key={move}
          className={`move absolute top-0 left-0 aspect-square flex justify-center items-center`}
          onClick={() => movePiece(move)}
          style={{
            width: `${size}%`,
            transform: `translate(${get_translate_values_by_position(get_cords_from_grid_position(move))})`,
          }}
        >
          <div className="circle rounded-full w-1/4 aspect-square bg-theme" />
        </div>
      ))}

      {currentPiece?.moves.kill.map((move) => (
        <div
          key={move}
          className={`kill-move absolute top-0 left-0 aspect-square flex justify-center items-center bg-theme`}
          onClick={() => {
            setPieces((pieces) => {
              return pieces.filter((piece) => {
                if (piece.position !== move) {
                  return true;
                }

                return piece == currentPiece;
              });
            });

            movePiece(move);
          }}
          style={{
            width: `${size}%`,
            transform: `translate(${get_translate_values_by_position(get_cords_from_grid_position(move))})`,
          }}
        />
      ))}
    </div>
  );
}
