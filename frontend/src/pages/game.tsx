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
import Cookies from "universal-cookie";
import { SnowflakeId } from "@akashrajpurohit/snowflake-id";
import { useParams } from "react-router-dom";
import { useDispatch } from "react-redux";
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
      turn: Teams;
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
    players: {
      white_team: Player;
      black_team: Player;
    };
    role: { Player: Teams | "spectator" };
  };
};

import { io } from "socket.io-client";
import axios from "axios";
import { addError } from "@/stores/alert";

const socket = io("/game", {
  autoConnect: false,
});

export default function Game() {
  const { id } = useParams();
  const cookies = new Cookies(null, { path: "/" });
  const dispatch = useDispatch();

  if (cookies.get("user_id") === undefined) {
    cookies.set("user_id", snowflake.generate());
  }

  const [pieces, setPieces] = useState<Array<Piece>>([]);
  const [currentPiece, setCurrentPiece] = useState<Piece>();
  const [pawnToPromote, setPawnToPromote] = useState<Pawn>();
  const [lastMovedPiece, setLastMovedPiece] = useState<Piece>();
  const [turn, setTurn] = useState<Teams>("white");
  const [team, setTeam] = useState<Teams | "spectator">("spectator");
  const [winner, setWinner] = useState<Teams | undefined>(undefined);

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

  const getGame = () => {
    axios
      .get(`/api/game/${id}`)
      .then(({ data }: GameSocket) => {
        setWhiteTeamPlayer(() => data.players.white_team);
        setBlackTeamPlayer(() => data.players.black_team);
        const tempLastMovedMade = data.moves_made.findLast(
          (made) => !(made.move_.includes("=") && !made.move_.includes("O-O")),
        );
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
                .map((move_made) => {
                  if (move_made.move_.includes("O-O")) {
                    return move_made.move_.split("=")[0];
                  }

                  if (move_made.move_.includes("=")) {
                    return move_made.move_.split("=")[0];
                  }

                  return move_made.move_;
                }),
            );
          });

          generate_moves_for_pieces(pieces);

          if (tempLastMovedMade?.move_.includes("O-O")) {
            setLastMovedPiece(() =>
              pieces.find((piece) => piece.id === tempLastMovedMade.belongs_to),
            );
          }

          return pieces;
        });
        generate_moves_for_pieces(pieces);

        setLastMovedPiece((existing_piece) => {
          if (tempLastMovedMade?.move_.includes("O-O")) {
            return existing_piece;
          }

          const piece = data.pieces.find(
            (piece) => piece.id === tempLastMovedMade?.belongs_to,
          );

          if (!piece) {
            return;
          }

          const game_piece = new piece_match[
            piece.type_ as keyof typeof piece_match
          ](piece.id, piece.position, piece.team);

          const last_move = data.moves_made.findLast(
            (move_made) => move_made.belongs_to === piece.id,
          );

          if (!last_move) {
            return;
          }

          if (last_move.move_.includes("=")) {
            last_move.move_ = last_move.move_.split("=")[0];
          }

          game_piece.add_move(last_move.move_);

          return game_piece;
        });

        setInactivePieces(() =>
          data.pieces.filter((piece) => piece.state !== "active"),
        );

        setMovesMade(() => data.moves_made);
        if (data.game.state === "finished") {
          setTurn(() => "spectator");
          setWinner(() => data.game.result);
        } else {
          setTurn(() => data.game.turn);
        }
        setTeam(data.role.Player);
      })
      .catch((err) => {
        dispatch(addError(err.response.data.message));
      });
  };
  useEffect(() => {
    getGame();
  }, []);

  const joinHandler = (_data) => {
    getGame();
  };

  const moveHandler = (data) => {
    setMovesMade((movesMade) => [
      ...movesMade,
      {
        id: `move-${data.id}`,
        belongs_to: data.id,
        move_: `${data.from}${data.to}`,
      },
    ]);
    setTurn(() => data.turn);

    move_audio.play();

    setPieces((pieces) => {
      const afterMovePieces = pieces.map((piece) => {
        if (piece.id === data.id) {
          piece.override_move(data.to);

          if (piece instanceof Pawn && check_promotion(piece)) {
            setPawnToPromote(piece as Pawn);
          }

          setLastMovedPiece(piece);
        }
        return piece;
      });

      generate_moves_for_pieces(afterMovePieces);
      return afterMovePieces;
    });

    setCurrentPiece(undefined);
  };

  const killHandler = (data) => {
    setTurn(() => data.turn);
    setMovesMade((movesMade) => [
      ...movesMade,
      {
        id: `kill-${data.id}`,
        belongs_to: data.attacking_id,
        move_: `${data.from}${data.to}`,
      },
    ]);

    setPieces((pieces) => {
      const afterMovePieces = pieces
        .map((piece) => {
          if (piece.id === data.attacking_id) {
            piece.override_move(data.to);

            if (piece instanceof Pawn && check_promotion(piece)) {
              setPawnToPromote(piece as Pawn);
            }

            setLastMovedPiece(piece);
          }
          return piece;
        })
        .filter((piece) => {
          if (piece.id === data.id) {
            capture_audio.play();

            setInactivePieces((inactive) => [
              ...inactive,
              {
                id: piece.id,
                belongs_to: id as string,
                position: piece.position,
                state: "inactive",
                team: piece.team as Teams,
                type_: piece.name,
              },
            ]);
            return false;
          }
          return true;
        });

      generate_moves_for_pieces(afterMovePieces);
      return afterMovePieces;
    });

    setCurrentPiece(undefined);
  };

  const promoteHandler = (data) => {
    setTurn(() => data.turn);

    setMovesMade((movesMade) => [
      ...movesMade,
      {
        id: `promoted-${data.id}`,
        belongs_to: data.new_id,
        move_: `${data.position}=${data.piece}`,
      },
    ]);

    setPieces((pieces) => {
      const new_pieces = pieces.map((piece) => {
        if (piece.id === data.id) {
          const new_piece = new piece_match[
            data.piece as keyof typeof piece_match
          ](data.new_id, data.position, data.team);

          new_piece.moves_made = piece.moves_made;

          setInactivePieces((inactive) => [
            ...inactive,
            {
              id: piece.id,
              belongs_to: id as string,
              position: piece.position,
              state: "promoted",
              team: piece.team as Teams,
              type_: piece.name,
            },
          ]);

          setLastMovedPiece(piece);

          return new_piece;
        }

        return piece;
      });
      generate_moves_for_pieces(new_pieces);
      return new_pieces;
    });

    setCurrentPiece(undefined);
  };

  const castleHandler = (data) => {
    setMovesMade((movesMade) => [
      ...movesMade,
      {
        id: `castled-${data.king.id}`,
        belongs_to: data.king.id,
        move_: `${data.king.from}${data.king.to}=O-O`,
      },
    ]);
    setTurn(() => data.turn);

    move_audio.play();

    setPieces((pieces) => {
      const afterMovePieces = pieces.map((piece) => {
        if (piece.id === data.king.id) {
          piece.override_move(data.king.to);

          setLastMovedPiece(piece);
        }

        if (piece.id === data.castle.id) {
          piece.override_move(data.castle.to);
        }
        return piece;
      });

      generate_moves_for_pieces(afterMovePieces);
      return afterMovePieces;
    });

    setCurrentPiece(undefined);
  };

  const errorHandler = (data) => {
    dispatch(addError(`[${data.event}]: ${data.reason}`));
  };

  const checkmateHandler = (data) => {
    setTurn(() => "spectator");
    setWinner(() => data.result);
  };

  useEffect(() => {
    socket.connect();

    socket.emit("join", id);
  }, []);

  useEffect(() => {
    socket.on("joined", joinHandler);
    socket.on("moved", moveHandler);
    socket.on("killed", killHandler);
    socket.on("promoted", promoteHandler);
    socket.on("castled", castleHandler);
    socket.on("finished", checkmateHandler);
    socket.on("errors", errorHandler);

    return () => {
      socket.off("joined", joinHandler);
      socket.off("moved", moveHandler);
      socket.off("killed", killHandler);
      socket.off("promoted", promoteHandler);
      socket.off("castled", castleHandler);
      socket.off("finished", checkmateHandler);
      socket.off("errors", errorHandler);
    };
  }, [team]);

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
    if (!currentPiece) {
      return;
    }

    socket.emit("move", {
      gameid: id,
      id: currentPiece.id,
      from: currentPiece?.position,
      to: move,
      piece: currentPiece.name,
      team: currentPiece.team,
    });

    setCurrentPiece(undefined);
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
    if (!pawnToPromote) {
      return;
    }
    socket.emit("promote", {
      gameid: id,
      id: pawnToPromote.id,
      position: pawnToPromote.position,
      piece: pawn_promotion_choice.name,
      team: pawnToPromote.team,
    });

    setPawnToPromote(undefined);
  }

  function en_passant(move: string) {
    const { x, y } = get_cords_from_grid_position(move);
    const piece_to_remove_position = get_grid_position_from_cords({
      x,
      y: y + ((currentPiece as Pawn)!.direction === "n" ? -1 : 1),
    });

    pieces.forEach((piece) => {
      if (
        piece instanceof Pawn &&
        piece.position === piece_to_remove_position
      ) {
        socket.emit("kill-move", {
          gameid: id,
          id: piece.id,
          attacking_id: currentPiece?.id,
          from: currentPiece?.position,
          to: move,
        });
      }
    });
    setCurrentPiece(undefined);
  }

  function castle(move: string) {
    if (!currentPiece) return;
    const rook_to_move = (currentPiece as King).castle[move];

    const { x, y } = get_cords_from_grid_position(move);
    const { x: rook_x } = get_cords_from_grid_position(rook_to_move.position);

    socket.emit("castle-move", {
      gameid: id,
      king: {
        id: currentPiece.id,
        from: currentPiece.position,
        to: move,
      },
      castle: {
        id: rook_to_move.id,
        from: rook_to_move.position,
        to: get_grid_position_from_cords({
          x: x + (rook_x > x ? -1 : 1),
          y,
        }),
      },
      team: rook_to_move.team,
    });

    setCurrentPiece(undefined);
  }

  function kill_move(move: string) {
    if (!currentPiece) {
      return;
    }

    const kill_piece = pieces.find(
      (piece) => piece !== currentPiece && piece.position === move,
    );

    if (!kill_piece) {
      return;
    }

    socket.emit("kill-move", {
      gameid: id,
      id: kill_piece.id,
      attacking_id: currentPiece.id,
      from: currentPiece?.position,
      to: move,
    });

    setCurrentPiece(undefined);
  }

  function select_piece(piece: Piece) {
    if (turn !== team || piece.team !== turn || pawnToPromote || winner) {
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
        socket.emit("checkmate", {
          gameid: id,
          team: king.team === "black" ? "white" : "black",
        });
      }
    });
  }

  useEffect(() => {
    generate_moves_for_pieces(pieces);
  }, []);

  useEffect(() => {
    generate_moves_for_pieces(pieces);
    check_checkmate(kingsInCheck);
  }, [kingsInCheck]);

  const getPlayerTeamView = () => {
    if (team === "spectator") {
      return "white";
    }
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
        winner={winner}
      />
    </div>
  );
}
