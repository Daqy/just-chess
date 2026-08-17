import { useEffect, useMemo, useState } from "react";
import Board from "@components/board";
import {
  Piece,
  Pawn,
  King,
  get_cords_from_grid_position,
  get_grid_position_from_cords,
  type Teams,
} from "@components/game-pieces";
import CONSTANTS, { piece_match } from "@/constants";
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
import { useUsername } from "@/stores/user";
import { useSelector } from "react-redux";
const move_audio = new Audio(MoveAudio);
const capture_audio = new Audio(CaptureAudio);
const snowflake = SnowflakeId();
import ChessTable from "@/components/chess-table";

export type Player = {
  username: string;
  rating: number;
};

export type GameSocket = {
  data: {
    game: {
      id: string;
      belongs_to: string;
      state: string;
      result?: string;
      white_team: string;
      black_team: string;
      length_of_game: number;
      increments: number;
    };
    pieces: {
      id: string;
      belongs_to: string;
      position: string;
      state: string;
      team: Teams;
      type_: string;
    }[];
    moves_made: { belongs_to: string; id: string; move_: string }[];
    white_team: Player;
    black_team: Player;
  };
};

type MoveDataSocket = {
  data: {
    clock?: number;
    from: string;
    id: string;
    piece: string;
    team: Teams;
    to: string;
  };
};

export default function Game() {
  const { id } = useParams();
  const cookies = new Cookies(null, { path: "/" });
  const username = useSelector(useUsername);

  if (cookies.get("user_id") === undefined) {
    cookies.set("user_id", snowflake.generate());
  }

  const [pieces, setPieces] = useState<Array<Piece>>([]);
  const [currentPiece, setCurrentPiece] = useState<Piece>();
  const [pawnToPromote, setPawnToPromote] = useState<Pawn>();
  const [lastMovedPiece, setLastMovedPiece] = useState<Piece>();
  const [turn, setTurn] = useState<Teams>("white");
  const [team, setTeam] = useState<Teams | null>(null);

  const [inactivePieces, setInactivePieces] = useState<
    GameSocket["data"]["pieces"]
  >([]);
  const [whiteTeamPlayer, setWhiteTeamPlayer] = useState<Player>({
    username: "waiting",
    rating: 0,
  });
  const [blackTeamPlayer, setBlackTeamPlayer] = useState<Player>({
    username: "waiting",
    rating: 0,
  });
  const [movesMade, setMovesMade] = useState<GameSocket["data"]["moves_made"]>(
    [],
  );

  const kings = pieces.filter((piece) => piece instanceof King);
  const socket = useSocket("/room", id ?? "room-1");

  socket.on("kill-piece", ({ data }) => {
    setPieces((pieces) => {
      return pieces.filter((piece) => {
        if (piece.id !== data.id) {
          return true;
        }

        capture_audio.play();
        return false;
      });
    });
  });

  socket.on("game", ({ data }: GameSocket) => {
    setWhiteTeamPlayer(() => data.white_team);
    setBlackTeamPlayer(() => data.black_team);
    setPieces((_) => {
      const pieces = data.pieces
        .filter((piece) => piece.state === "active")
        .map((piece) => {
          return new piece_match[piece.type_ as keyof typeof piece_match](
            piece.id,
            piece.position,
            piece.team,
          );
        });

      pieces.forEach((piece) => {
        piece.add_moves(
          data.moves_made
            .filter((move_made) => move_made.belongs_to === piece.id)
            .map((move_made) => move_made.move_),
        );
      });

      generate_moves_for_pieces(pieces);

      if (data.moves_made.length > 0) {
        setLastMovedPiece(() => {
          const piece = pieces.find(
            (piece) =>
              piece.id ===
              data.moves_made[data.moves_made.length - 1].belongs_to,
          );

          if (piece === undefined) {
            //pawn promotion, so piece no longer exists

            const promotion_piece = data.pieces.find(
              (piece) =>
                piece.id ===
                data.moves_made[data.moves_made.length - 1].belongs_to,
            );
            const move = data.moves_made[data.moves_made.length - 1].move_;

            const from = move.slice(0, 2);
            const to = move.slice(2);
            promotion_piece.moves_made = [{ from, to }];
            return promotion_piece;
          }
          return piece;
        });
      }

      return pieces;
    });
    setInactivePieces(() =>
      data.pieces.filter((piece) => piece.state !== "active"),
    );
    setMovesMade(() => data.moves_made);
    setTurn(() => (data.moves_made.length % 2 == 0 ? "white" : "black"));
  });

  socket.on("move", ({ data }: MoveDataSocket) => {
    generate_moves_for_pieces(pieces);

    const piece = pieces.find(
      (piece) =>
        piece.name === data.piece &&
        piece.team === data.team &&
        piece.position === data.from,
    );

    setMovesMade((movesMade) => [
      ...movesMade,
      { id: "move", belongs_to: data.id, move_: `${data.from}${data.to}` },
    ]);

    if (!piece) return;

    if (
      piece.moves.passive.includes(data.to) ||
      (piece instanceof King && piece.castle_moves.includes(data.to))
    ) {
      move_audio.play();
    } else if (piece.moves.kill.includes(data.to)) {
      setPieces((pieces) => {
        const new_pieces = pieces.filter((l_piece) => {
          if (l_piece.position !== data.to) {
            return true;
          }

          return l_piece == piece;
        });
        generate_moves_for_pieces(new_pieces);

        return new_pieces;
      });

      capture_audio.play();
    }

    setPieces((pieces) => {
      let new_pieces = pieces.map((p) => {
        if (p === piece) {
          p.override_move(data.to);
        }
        return p;
      });

      generate_moves_for_pieces(new_pieces);
      return new_pieces;
    });

    if (check_promotion(piece)) {
      setPawnToPromote(piece as Pawn);
    }

    setLastMovedPiece(piece);
    setCurrentPiece(undefined);

    setTurn((turn) => (turn === "white" ? "black" : "white"));
  });

  socket.on("user-joined", ({ data }) => {
    if (username == data.username) {
      setTeam(data.role.Player);
    }
  });

  socket.on("promote", ({ data }) => {
    setPieces((pieces) => {
      const new_pieces = pieces.map((piece) => {
        if (piece.id === data.id) {
          const new_piece = new piece_match[
            data.piece as keyof typeof piece_match
          ](data.new_id, data.position, data.team);

          new_piece.moves_made = piece.moves_made;

          setLastMovedPiece(new_piece);

          return new_piece;
        }
        return piece;
      });
      generate_moves_for_pieces(new_pieces);
      return new_pieces;
    });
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
          id: piece.id,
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
      piece.team === team &&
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
          socket.emit("promote", {
            id: piece.id,
            position: piece.position,
            piece: pawn_promotion_choice.name,
            team: piece.team,
          });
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
        if (
          piece instanceof Pawn &&
          piece.position === piece_to_remove_position
        ) {
          socket.emit("kill-piece", {
            id: piece.id,
          });
          return false;
        }
        return true;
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

        socket.emit("move", {
          id: piece.id,
          piece: piece.name,
          team: piece.team,
          from: piece.position,
          to: get_grid_position_from_cords({
            x: x + (rook_x > x ? -1 : 1),
            y,
          }),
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

        if (piece == currentPiece) {
          return true;
        }

        socket.emit("kill-piece", {
          id: piece.id,
        });
        return false;
      });
    });

    movePiece(move, capture_audio);
  }

  function select_piece(piece: Piece) {
    if (turn !== team || piece.team !== turn) {
      return;
    }
    if (currentPiece && currentPiece === piece) {
      return setCurrentPiece(undefined);
    }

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

  const getPlayerTeamView = () => {
    return team ?? "white";
  };

  return (
    <div className="max-h-9/12 max-w-[75vh] flex w-full items-center gap-2 mx-4">
      <div
        className={`game w-[70%] bg-base aspect-square rounded-md overflow-hidden relative`}
      >
        <Board player_view={getPlayerTeamView()} />

        {kingsInCheck?.map((king) => (
          <InCheckSquare
            key={king.position}
            position={king.position}
            player_view={getPlayerTeamView()}
          />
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
                player_view={getPlayerTeamView()}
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
            player_view={getPlayerTeamView()}
          />
        ))}

        {currentPiece?.moves.passive.map((move) => (
          <MoveSquare
            key={move}
            move_position={move}
            on_move={movePiece}
            player_view={getPlayerTeamView()}
          />
        ))}

        {currentPiece instanceof Pawn ? (
          currentPiece.en_passant.map((move) => (
            <MoveSquare
              key={move}
              move_position={move}
              on_move={en_passant}
              player_view={getPlayerTeamView()}
            />
          ))
        ) : (
          <></>
        )}

        {currentPiece instanceof King ? (
          currentPiece.castle_moves.map((move) => (
            <MoveSquare
              key={move}
              move_position={move}
              on_move={castle}
              player_view={getPlayerTeamView()}
            />
          ))
        ) : (
          <></>
        )}

        {currentPiece?.moves.kill.map((move) => (
          <KillSquare
            key={move}
            move_position={move}
            on_kill_move={kill_move}
            player_view={getPlayerTeamView()}
          />
        ))}

        {pawnToPromote ? (
          <Promote
            piece={pawnToPromote}
            on_promotion={promote}
            player_view={getPlayerTeamView()}
          />
        ) : (
          <></>
        )}
      </div>
      <ChessTable
        blackTeamPlayer={blackTeamPlayer}
        inactivePieces={inactivePieces}
        movesMade={movesMade}
        whiteTeamPlayer={whiteTeamPlayer}
        pieces={pieces}
      />
    </div>
  );
}
