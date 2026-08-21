import { type GameSocket, type Player } from "@/pages/game";
import PieceSquare from "./squares/piece-square";
import WhitePiece from "@assets/Piece=Pawn, Side=White.svg?react";
import BlackPiece from "@assets/Piece=Pawn, Side=Black.svg?react";
import type { Piece, Teams } from "./game-pieces";
import { piece_match } from "@/constants";

export default function ChessTable({
  inactivePieces,
  whiteTeamPlayer,
  movesMade,
  blackTeamPlayer,
  pieces,
  showAmount = 12,
  winner = undefined,
}: {
  inactivePieces: GameSocket["data"]["pieces"];
  whiteTeamPlayer: Player;
  movesMade: GameSocket["data"]["moves_made"];
  blackTeamPlayer: Player;
  pieces: Array<Piece>;
  showAmount?: number;
  winner: Teams | undefined;
}) {
  return (
    <div className="game-table text-white grow">
      <div className="flex items-center mb-2">
        {inactivePieces.map((piece) => {
          if (piece.team === "white" && piece.state === "inactive") {
            const created_piece = new piece_match[
              piece.type_ as keyof typeof piece_match
            ](piece.id, piece.position, piece.team);

            return (
              <div className={`relative **:relative w-8 h-8 **:w-full!`}>
                <PieceSquare
                  to_transform={false}
                  piece={created_piece}
                  selected={false}
                  on_select={() => {}}
                  player_view={"white"}
                />
              </div>
            );
          }
        })}
      </div>
      <div
        className={`${winner ? (winner === "white" ? "move-to" : "bg-red-400") : "bg-header"}  w-fit py-2 px-4 text-3xl rounded-t-lg`}
      >
        00:00
      </div>
      <div className="shadow-md rounded-r-lg overflow-hidden bg-dark-tile">
        <div
          className={`flex ${winner ? (winner === "white" ? "move-to" : "bg-red-400") : "bg-header"} items-center px-2`}
        >
          <WhitePiece className="w-10 mr-2" />
          <div
            className={`w-full flex justify-between items-center ${winner ? "text-white" : "text-gray-300"}`}
          >
            <p>
              {whiteTeamPlayer?.username ?? "waiting"}{" "}
              {winner ? (winner === "black" ? "has won" : "has lost") : ""}
            </p>
            <p>{whiteTeamPlayer?.rating ?? 0}</p>
          </div>
        </div>
        <div className="moves-made max-w-80 flex flex-wrap grid-cols-2 py-2 mx-auto overflow-hidden">
          {movesMade
            .slice(
              movesMade.length < showAmount ? 0 : movesMade.length - showAmount,
              movesMade.length,
            )
            .map((move, index) => {
              if (move.move_.includes("=") && !move.move_.includes("O-O")) {
                return <></>;
              }
              let piece = pieces.find((piece) => piece.id === move.belongs_to);
              let displayValue = move.move_;

              if (displayValue.includes("O-O")) {
                displayValue = displayValue.split("=")[1];
              }

              if (!piece) {
                const inactive = inactivePieces.find(
                  (piece) => piece.id === move.belongs_to,
                );

                if (!inactive) {
                  return <p className="px-2">{displayValue}</p>;
                }

                piece = new piece_match[
                  inactive.type_ as keyof typeof piece_match
                ](inactive.id, inactive.position, inactive.team);

                if (inactive.state === "promoted") {
                  const temp = [...movesMade];
                  const next_move = temp.slice(
                    movesMade.length < showAmount
                      ? 0
                      : movesMade.length - showAmount,
                    movesMade.length,
                  )[index + 1];
                  if (next_move.move_.includes("=")) {
                    displayValue = `${move.move_}=${next_move.move_.split("=")[1]}`;
                  }
                }
              }
              if (piece.team === "black" && index === 0) {
                return <></>;
              }

              return (
                <div
                  className={`relative **:relative w-1/2 flex gap-2 items-center px-2 ${piece.team === "white" ? "col-start-1" : "col-start-2"} moves-made`}
                >
                  <PieceSquare
                    to_transform={false}
                    piece={piece}
                    selected={false}
                    on_select={() => {}}
                    player_view={"white"}
                  />
                  <p>{displayValue}</p>
                </div>
              );
            })}
        </div>
        <div
          className={`flex ${winner ? (winner === "black" ? "move-to" : "bg-red-400") : "bg-header"}  items-center px-2`}
        >
          <BlackPiece className="w-10 mr-2" />
          <div
            className={`w-full flex justify-between items-center ${winner ? "text-white" : "text-gray-300"}`}
          >
            <p>
              {blackTeamPlayer?.username ?? "waiting"}{" "}
              {winner ? (winner === "black" ? "has won" : "has lost") : ""}
            </p>
            <p>{blackTeamPlayer?.rating ?? 0}</p>
          </div>
        </div>
      </div>
      <div
        className={`${winner ? (winner === "black" ? "move-to" : "bg-red-400") : "bg-header"}  w-fit py-2 px-4 text-3xl rounded-b-lg`}
      >
        00:00
      </div>
      <div className="flex items-center mt-2">
        {inactivePieces.map((piece) => {
          if (piece.team === "black" && piece.state === "inactive") {
            const created_piece = new piece_match[
              piece.type_ as keyof typeof piece_match
            ](piece.id, piece.position, piece.team);

            return (
              <div className={`relative **:relative w-8 h-8 **:w-full!`}>
                <PieceSquare
                  to_transform={false}
                  piece={created_piece}
                  selected={false}
                  on_select={() => {}}
                  player_view={"white"}
                />
              </div>
            );
          }
        })}
      </div>
    </div>
  );
}
