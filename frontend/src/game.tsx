import { useState } from "react";
import Board from "./components/board";
import {
  Piece,
  Rook,
  Pawn,
  Knight,
  King,
  Bishop,
  Queen,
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
    new Rook("a1", "white"),
    new Knight("b1", "white"),
    new Bishop("c1", "white"),
    new King("d1", "white"),
    new Queen("e1", "white"),
    new Bishop("f1", "white"),
    new Knight("g1", "white"),
    new Rook("h1", "white"),

    ...Array(CONSTANTS.number_of_tile_per_row)
      .fill(null)
      .map(
        (_, index) => new Pawn(`${CONSTANTS.alphabet.charAt(index)}7`, "black"),
      ),
    new Rook("a8", "black"),
    new Knight("b8", "black"),
    new Bishop("c8", "black"),
    new King("d8", "black"),
    new Queen("e8", "black"),
    new Bishop("f8", "black"),
    new Knight("g8", "black"),
    new Rook("h8", "black"),
  ]);
  const [currentPiece, setCurrentPiece] = useState<Piece>();

  return (
    <div className="game m-auto bg-base w-4/5 max-h-9/12 max-w-[75vh] aspect-square rounded-md overflow-hidden relative">
      <Board />
      {pieces.map((piece) => (
        <div
          key={piece.position}
          className={`${piece.name} ${piece.team} absolute top-0 left-0 aspect-square bg-center bg-no-repeat bg-size-[85%_85%]`}
          onClick={() => {
            if (currentPiece && currentPiece === piece) {
              return setCurrentPiece(undefined);
            }

            setCurrentPiece(piece);
          }}
          style={{
            width: `${size}%`,
            transform: `translate(${piece.get_translate_values()})`,
            backgroundImage: `url("${piece.get_image()}")`,
          }}
        />
      ))}
      {currentPiece?.get_moves(pieces).moves.map((move) => (
        <div
          key={move}
          className={`move absolute top-0 left-0 aspect-square flex justify-center items-center`}
          onClick={() => {
            pieces.forEach((piece) => {
              if (piece === currentPiece) {
                piece.move(move);
              }
            });

            setCurrentPiece(undefined);
          }}
          style={{
            width: `${size}%`,
            transform: `translate(${currentPiece.get_translate_values_by_position(currentPiece.get_cords(move))})`,
          }}
        >
          <div className="circle rounded-full w-1/4 aspect-square bg-theme" />
        </div>
      ))}
      {currentPiece?.get_moves(pieces).kill_moves.map((move) => (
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

            pieces.forEach((piece) => {
              if (piece === currentPiece) {
                piece.move(move);
              }
            });

            setCurrentPiece(undefined);
          }}
          style={{
            width: `${size}%`,
            transform: `translate(${currentPiece.get_translate_values_by_position(currentPiece.get_cords(move))})`,
          }}
        />
      ))}
    </div>
  );
}
