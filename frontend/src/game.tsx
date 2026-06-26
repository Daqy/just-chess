import { useEffect, useEffectEvent, useMemo, useState } from "react";
import Board from "./components/board";
import {
  Piece,
  Rook,
  Pawn,
  Knight,
  King,
  Bishop,
  Queen,
  get_translate_values_by_position,
  get_cords,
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
  const [lastMove, setLastMove] = useState({ from: "", to: "" });
  const [promotionOption, updatePromotionOption] = useState<Piece[]>([]);
  const [pawnToPromote, setPawnToPromote] = useState<Pawn>();

  const kings = pieces.filter((piece) => piece instanceof King);

  const kingsInCheck = useMemo(() => {
    return kings.filter((king) =>
      pieces.some((piece) =>
        king.is_in_check(piece.get_moves(pieces).kill_moves),
      ),
    );
  }, [currentPiece]);

  const remaining_moves_per_team = useMemo(() => {
    return pieces.reduce(
      (result, current) => {
        current.get_moves(
          pieces,
          kingsInCheck &&
            kingsInCheck.length > 0 &&
            kingsInCheck.some((king) => king.team == current?.team),
        );
        if (result[current.team]) {
          result[current.team] += current.number_of_moves;
        } else {
          result[current.team] = current.number_of_moves;
        }

        return result;
      },
      {} as Record<"white" | "black", number>,
    );
  }, [currentPiece]);

  kingsInCheck.forEach((king) => {
    const king_moves = king.get_moves(pieces);
    console.log(remaining_moves_per_team);
    if (
      king_moves.moves.length === 0 &&
      king_moves.kill_moves.length === 0 &&
      remaining_moves_per_team[king.team] === 0
    ) {
      console.log("checkmate");
    }
  });

  function movePiece(move: string) {
    pieces.forEach((piece) => {
      if (piece === currentPiece) {
        setLastMove({
          from: piece.position,
          to: move,
        });

        if (piece instanceof Pawn) {
          const additional_move = piece.move(move);
          if (additional_move && additional_move == "promote") {
            const { x, y } = piece.get_cords();
            setPawnToPromote(piece);
            updatePromotionOption([
              new Queen(
                `${piece.covert_cord_to_alphanumeric(x)}${y}`,
                piece.team,
              ),
              new Knight(
                `${piece.covert_cord_to_alphanumeric(x)}${y + (piece.team === "black" ? 1 : -1)}`,
                piece.team,
              ),
              new Rook(
                `${piece.covert_cord_to_alphanumeric(x)}${y + (piece.team === "black" ? 2 : -2)}`,
                piece.team,
              ),
              new Bishop(
                `${piece.covert_cord_to_alphanumeric(x)}${y + (piece.team === "black" ? 3 : -3)}`,
                piece.team,
              ),
            ]);
          } else if (additional_move && additional_move.includes("passant")) {
            setPieces((pieces) => {
              const pieces_copy = pieces.filter(
                (piece) => piece.position != additional_move.split(":")[1],
              );
              return pieces_copy;
            });
          }
        } else if (piece instanceof King) {
          const additional_move = piece.move(move)?.split("-");
          if (additional_move && additional_move?.length > 1) {
            pieces
              .filter(
                (piece) =>
                  piece instanceof Rook &&
                  piece.position === additional_move[0],
              )
              .map((piece) => piece.move(additional_move[1]));
          }
        } else {
          piece.move(move);
        }
      }
    });

    setCurrentPiece(undefined);
  }

  function promote(pawn_promotion_choice: Piece) {
    setPieces((pieces) => {
      const pieces_copy = pieces.map((piece) => {
        if (piece instanceof Pawn && piece === pawnToPromote) {
          pawn_promotion_choice.move(pawnToPromote.position);
          return pawn_promotion_choice;
        }
        return piece;
      });

      return pieces_copy;
    });

    setPawnToPromote(undefined);
    updatePromotionOption([]);
  }

  return (
    <div className="game m-auto bg-base w-4/5 max-h-9/12 max-w-[75vh] aspect-square rounded-md overflow-hidden relative">
      <Board />
      {kingsInCheck?.map((king) => (
        <div
          key={king.position}
          className={`check absolute top-0 left-0 aspect-square flex justify-center items-center bg-theme`}
          style={{
            width: `${size}%`,
            transform: `translate(${king.get_translate_values()})`,
          }}
        />
      ))}
      {Object.keys(lastMove).map((move) => (
        <div
          key={move}
          className={`last-move absolute top-0 left-0 aspect-square justify-center items-center ${currentPiece?.get_moves(pieces).kill_moves.includes(lastMove[move]) ? "hidden" : "flex"}`}
          style={{
            width: `${size}%`,
            transform: `translate(${get_translate_values_by_position(get_cords(lastMove[move as keyof typeof lastMove]))})`,
          }}
        >
          <div className={`w-full aspect-square move-${move}`} />
        </div>
      ))}
      {pieces.map((piece) => (
        <div
          key={piece.position}
          className={`${piece.name} ${piece.team} absolute top-0 left-0 aspect-square bg-center bg-no-repeat bg-size-[85%_85%] ${
            piece == currentPiece ? "selected" : ""
          }`}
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
      {currentPiece
        ?.get_moves(
          pieces,
          kingsInCheck.length > 0 &&
            kingsInCheck.some((king) => king.team == currentPiece.team),
        )
        .moves.map((move) => (
          <div
            key={move}
            className={`move absolute top-0 left-0 aspect-square flex justify-center items-center`}
            onClick={() => movePiece(move)}
            style={{
              width: `${size}%`,
              transform: `translate(${get_translate_values_by_position(currentPiece.get_cords(move))})`,
            }}
          >
            <div className="circle rounded-full w-1/4 aspect-square bg-theme" />
          </div>
        ))}
      {currentPiece
        ?.get_moves(
          pieces,
          kingsInCheck.length > 0 &&
            kingsInCheck.some((king) => king.team == currentPiece.team),
        )
        .kill_moves.map((move) => (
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
              transform: `translate(${get_translate_values_by_position(currentPiece.get_cords(move))})`,
            }}
          />
        ))}
      {pawnToPromote ? (
        <div className="absolute top-0 left-0 w-full h-full bg-black/30 options">
          {promotionOption.map((option, index) => (
            <>
              <div
                key={option.position}
                className={`option-${option.name} absolute top-0 left-0 aspect-square bg-gray-500 shadow-xl rounded-[50%] bg-center bg-no-repeat bg-size-[75%_75%] hover:rounded-none hover:cursor-pointer hover:bg-hover-promtion transition-all duration-150 ease-in`}
                onClick={() => promote(option)}
                style={{
                  width: `${size}%`,
                  transform: `translate(${option.get_translate_values()})`,
                  backgroundImage: `url("${option.get_image()}")`,
                }}
              />
            </>
          ))}
        </div>
      ) : (
        <></>
      )}
    </div>
  );
}
