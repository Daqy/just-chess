import { useState } from "react";
import Board from "./components/board";
import {
  Piece,
  Pawn,
  Rook,
  Knight,
  King,
  Bishop,
  Queen,
  get_translate_values_by_position,
  get_cords_from_grid_position,
  get_grid_position_from_cords,
} from "./components/game-pieces";
import CONSTANTS from "./constants";
import "./game.css";
import Promote from "./components/promote-modal";

export default function Game() {
  const [pieces, setPieces] = useState<Array<Piece>>([
    ...Array(CONSTANTS.number_of_tile_per_row)
      .fill(null)
      .map(
        (_, index) => new Pawn(`${CONSTANTS.alphabet.charAt(index)}2`, "white"),
      ),
    new Rook("a1", "white"),
    new Knight("b1", "white"),
    new Bishop("c1", "white"),
    new Queen("d1", "white"),
    new King("e1", "white"),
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
    new Queen("d8", "black"),
    new King("e8", "black"),
    new Bishop("f8", "black"),
    new Knight("g8", "black"),
    new Rook("h8", "black"),
  ]);
  const [currentPiece, setCurrentPiece] = useState<Piece>();
  const [pawnToPromote, setPawnToPromote] = useState<Pawn>();
  const [lastMovedPiece, setLastMovedPiece] = useState<Piece>();

  function movePiece(move: string) {
    pieces.forEach((piece) => {
      if (piece === currentPiece) {
        piece.move(move);
        setLastMovedPiece(piece);

        if (
          piece instanceof Pawn &&
          piece.position ===
            get_grid_position_from_cords(
              piece.direction === "n"
                ? {
                    x: get_cords_from_grid_position(piece.position).x,
                    y: CONSTANTS.number_of_tile_per_row,
                  }
                : { x: get_cords_from_grid_position(piece.position).x, y: 1 },
            )
        ) {
          setPawnToPromote(piece);
        }
      }
    });
    setCurrentPiece(undefined);
  }

  function promote(pawn_promotion_choice: Piece) {
    setPieces((pieces) => {
      const pieces_copy = pieces.map((piece) => {
        if (piece instanceof Pawn && piece === pawnToPromote) {
          return pawn_promotion_choice;
        }
        return piece;
      });

      return pieces_copy;
    });

    setPawnToPromote(undefined);
  }

  function en_passant(move: string) {
    const { x, y } = get_cords_from_grid_position(move);
    const piece_to_remove_position = get_grid_position_from_cords({
      x,
      y: y + ((currentPiece as Pawn)!.direction === "n" ? -1 : 1),
    });

    setPieces((pieces) => {
      return pieces.filter((piece) => {
        return !(
          piece instanceof Pawn && piece.position === piece_to_remove_position
        );
      });
    });

    movePiece(move);
  }

  return (
    <div className="game m-auto bg-base w-4/5 max-h-9/12 max-w-[75vh] aspect-square rounded-md overflow-hidden relative">
      <Board />
      {lastMovedPiece ? (
        (
          Object.keys(
            lastMovedPiece.moves_made[lastMovedPiece.moves_made.length - 1],
          ) as ["from" | "to"]
        ).map((move) => (
          <div
            key={move}
            className={`last-move absolute top-0 left-0 aspect-square justify-center items-center ${currentPiece?.moves.kill.includes(lastMovedPiece.moves_made[lastMovedPiece.moves_made.length - 1][move]) ? "hidden" : "flex"}`}
            style={{
              width: `${CONSTANTS.piece_size}%`,
              transform: `translate(${get_translate_values_by_position(get_cords_from_grid_position(lastMovedPiece.moves_made[lastMovedPiece.moves_made.length - 1][move]))})`,
            }}
          >
            <div className={`w-full aspect-square move-${move}`} />
          </div>
        ))
      ) : (
        <></>
      )}
      {pieces.map((piece) => (
        <div
          key={piece.position}
          className={`${piece.name} ${piece.team} absolute top-0 left-0 aspect-square bg-center bg-no-repeat bg-size-[85%_85%] ${piece == currentPiece ? "selected" : ""}`}
          onClick={() => {
            if (currentPiece && currentPiece === piece) {
              return setCurrentPiece(undefined);
            }
            piece.generate_moves(pieces);
            if (piece instanceof Pawn) {
              piece.generate_en_passant(pieces, lastMovedPiece as Piece);
            }
            setCurrentPiece(piece);
          }}
          style={{
            width: `${CONSTANTS.piece_size}%`,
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
            width: `${CONSTANTS.piece_size}%`,
            transform: `translate(${get_translate_values_by_position(get_cords_from_grid_position(move))})`,
          }}
        >
          <div className="circle rounded-full w-1/4 aspect-square bg-theme" />
        </div>
      ))}

      {currentPiece instanceof Pawn ? (
        currentPiece.en_passant.map((move) => (
          <div
            key={move}
            className={`move absolute top-0 left-0 aspect-square flex justify-center items-center`}
            onClick={() => en_passant(move)}
            style={{
              width: `${CONSTANTS.piece_size}%`,
              transform: `translate(${get_translate_values_by_position(get_cords_from_grid_position(move))})`,
            }}
          >
            <div className="circle rounded-full w-1/4 aspect-square bg-theme" />
          </div>
        ))
      ) : (
        <></>
      )}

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
            width: `${CONSTANTS.piece_size}%`,
            transform: `translate(${get_translate_values_by_position(get_cords_from_grid_position(move))})`,
          }}
        />
      ))}

      {pawnToPromote ? (
        <Promote piece={pawnToPromote} promote={promote} />
      ) : (
        <></>
      )}
    </div>
  );
}
