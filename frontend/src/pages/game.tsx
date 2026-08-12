import { useEffect, useMemo, useRef, useState } from "react";
import Board from "@components/board";
import {
  Piece,
  Pawn,
  Rook,
  Knight,
  King,
  Bishop,
  Queen,
  get_cords_from_grid_position,
  get_grid_position_from_cords,
  type Teams,
} from "@components/game-pieces";
import CONSTANTS from "@/constants";
import "@assets/css/game.css";
import Promote from "@components/promote-modal";
import MoveSquare from "@components/squares/move-square";
import PieceSquare from "@components/squares/piece-square";
import KillSquare from "@components/squares/kill-square";
import MovedSqare from "@components/squares/moved-square";
import InCheckSquare from "@components/squares/in-check-square";
import MoveAudio from "@assets/Move.mp3";
import CaptureAudio from "@assets/Capture.mp3";
import { useSocket } from "../composable/useSocket";
import Cookies from "universal-cookie";
import { SnowflakeId } from "@akashrajpurohit/snowflake-id";
import { useParams } from "react-router-dom";
const move_audio = new Audio(MoveAudio);
const capture_audio = new Audio(CaptureAudio);
const snowflake = SnowflakeId();

export default function Game() {
  const { id } = useParams();
  const cookies = new Cookies(null, { path: "/" });

  if (cookies.get("user_id") === undefined) {
    cookies.set("user_id", snowflake.generate());
  }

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
    new Pawn("d7", "black"),
    new Knight("g8", "black"),
    new Rook("h8", "black"),
  ]);
  const [currentPiece, setCurrentPiece] = useState<Piece>();
  const [pawnToPromote, setPawnToPromote] = useState<Pawn>();
  const [lastMovedPiece, setLastMovedPiece] = useState<Piece>();
  const [turn, setTurn] = useState<Teams>("white");
  const team = useRef<Teams | null>(null);

  const kings = pieces.filter((piece) => piece instanceof King);
  const socket = useSocket("/room", id ?? "room-1");

  socket.on("user-joined", ({ data }) => {
    if (
      data.id === cookies.get("user_id") &&
      data.role.Player !== "spectator"
    ) {
      team.current = data.role.Player;
    }
  });

  socket.on("move", ({ data }) => {
    const piece = pieces.find(
      (piece) =>
        piece.name === data.piece &&
        piece.team === data.team &&
        piece.position === data.from,
    );

    if (!piece) return;

    if (piece.moves.passive.includes(data.to)) {
      move_audio.play();
    } else if (piece.moves.kill.includes(data.to)) {
      // kill_move(data.to);

      setPieces((pieces) => {
        return pieces.filter((l_piece) => {
          if (l_piece.position !== data.to) {
            return true;
          }

          return l_piece == piece;
        });
      });

      capture_audio.play();
    }
    piece.move(data.to);

    if (check_promotion(piece)) {
      setPawnToPromote(piece as Pawn);
    }

    setLastMovedPiece(piece);

    generate_moves_for_pieces(pieces);
    setCurrentPiece(undefined);

    setTurn((turn) => (turn === "white" ? "black" : "white"));
  });

  const kingsInCheck = useMemo(() => {
    return kings.filter((king) =>
      pieces
        .reduce(
          (result, piece) => [...piece.moves.kill, ...result],
          [] as string[],
        )
        .includes(king.position),
    );
  }, [currentPiece, pieces]);

  function movePiece(move: string, audio = move_audio) {
    pieces.forEach((piece) => {
      if (piece === currentPiece) {
        socket.emit("move", {
          piece: piece.name,
          team: piece.team,
          from: currentPiece?.position,
          to: move,
        });

        piece.move(move);
        setLastMovedPiece(piece);

        if (check_promotion(piece)) {
          setPawnToPromote(piece as Pawn);
        }
      }
    });
    audio.play();
    generate_moves_for_pieces(pieces);
    setCurrentPiece(undefined);

    setTurn((turn) => (turn === "white" ? "black" : "white"));
  }

  function check_promotion(piece: Piece) {
    return (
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
    );
  }

  function promote(pawn_promotion_choice: Piece) {
    setPieces((pieces) => {
      const pieces_copy = pieces.map((piece) => {
        if (piece instanceof Pawn && piece === pawnToPromote) {
          return pawn_promotion_choice;
        }
        return piece;
      });

      generate_moves_for_pieces(pieces_copy);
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

    movePiece(move, capture_audio);
  }

  function castle(move: string) {
    const rook_to_move = (currentPiece as King).castle[move];
    pieces.map((piece) => {
      if (piece === rook_to_move) {
        const { x, y } = get_cords_from_grid_position(move);
        const { x: rook_x } = get_cords_from_grid_position(piece.position);
        piece.position = get_grid_position_from_cords({
          x: x + (rook_x > x ? -1 : 1),
          y,
        });
      }

      return piece;
    });
    movePiece(move);
  }

  function kill_move(move: string) {
    setPieces((pieces) => {
      return pieces.filter((piece) => {
        if (piece.position !== move) {
          return true;
        }

        return piece == currentPiece;
      });
    });

    movePiece(move, capture_audio);
  }

  function select_piece(piece: Piece) {
    if (turn !== team.current || piece.team !== turn) {
      return;
    }
    if (currentPiece && currentPiece === piece) {
      return setCurrentPiece(undefined);
    }

    console.log(piece);
    setCurrentPiece(piece);
  }

  function generate_moves_for_piece(piece: Piece) {
    piece.generate_moves(
      pieces,
      kingsInCheck?.some((king) => king.team === piece.team),
    );

    if (piece instanceof Pawn) {
      piece.generate_en_passant(pieces, lastMovedPiece as Piece);
    }

    if (piece instanceof King) {
      piece.generate_castle(
        pieces,
        kingsInCheck?.some((king) => king.team === piece.team),
      );
    }
  }

  function generate_moves_for_pieces(pieces: Piece[]) {
    pieces.forEach((piece) => {
      generate_moves_for_piece(piece);
    });
  }

  function get_remaining_moves(king: King) {
    return pieces.reduce((result, current) => {
      if (current.team !== king.team) {
        return result;
      }

      return result + current.moves.kill.length + current.moves.passive.length;
    }, 0);
  }

  function check_checkmate(kings: King[]) {
    kings.forEach((king) => {
      const remaining_moves = get_remaining_moves(king);

      if (
        king.moves.passive.length === 0 &&
        king.moves.kill.length === 0 &&
        remaining_moves === 0
      ) {
        console.log("checkmate");
      }
    });
  }

  useEffect(() => {
    generate_moves_for_pieces(pieces);
    socket.connect();

    return () => {
      socket.$socket.current?.close();
    };
  }, []);

  useEffect(() => {
    generate_moves_for_pieces(pieces);
    check_checkmate(kingsInCheck);
  }, [kingsInCheck]);

  return (
    <div className="game m-auto bg-base w-4/5 max-h-9/12 max-w-[75vh] aspect-square rounded-md overflow-hidden relative">
      <button
        className="fixed bg-white text-black px-4 py-2 top-0 right-0"
        onClick={() => socket.emit("test")}
      >
        test emit
      </button>
      <Board />

      {kingsInCheck?.map((king) => (
        <InCheckSquare key={king.position} position={king.position} />
      ))}

      {lastMovedPiece ? (
        (
          Object.keys(
            lastMovedPiece.moves_made[lastMovedPiece.moves_made.length - 1],
          ) as ["from" | "to"]
        ).map((prepositions) => {
          const move_made =
            lastMovedPiece.moves_made[lastMovedPiece.moves_made.length - 1][
              prepositions
            ];
          return (
            <MovedSqare
              key={`${prepositions}-${move_made}`}
              hide={currentPiece?.moves.kill.includes(move_made) ?? false}
              prepositions={prepositions}
              move_position={move_made}
            />
          );
        })
      ) : (
        <></>
      )}
      {pieces.map((piece) => (
        <PieceSquare
          key={piece.key}
          piece={piece}
          selected={currentPiece === piece}
          on_select={select_piece}
        />
      ))}

      {currentPiece?.moves.passive.map((move) => (
        <MoveSquare key={move} move_position={move} on_move={movePiece} />
      ))}

      {currentPiece instanceof Pawn ? (
        currentPiece.en_passant.map((move) => (
          <MoveSquare key={move} move_position={move} on_move={en_passant} />
        ))
      ) : (
        <></>
      )}

      {currentPiece instanceof King ? (
        currentPiece.castle_moves.map((move) => (
          <MoveSquare key={move} move_position={move} on_move={castle} />
        ))
      ) : (
        <></>
      )}

      {currentPiece?.moves.kill.map((move) => (
        <KillSquare key={move} move_position={move} on_kill_move={kill_move} />
      ))}

      {pawnToPromote ? (
        <Promote piece={pawnToPromote} on_promotion={promote} />
      ) : (
        <></>
      )}
    </div>
  );
}
