import Board from "./components/board";

export default function Game() {
  return (
    <div className="game m-auto bg-base w-4/5 max-h-9/12 max-w-[75vh] aspect-square rounded-md overflow-hidden">
      <Board />
    </div>
  );
}
