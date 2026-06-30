import BaseSquare from "./base-square";

export default function KillSquare({
  move_position,
  on_kill_move,
}: {
  move_position: string;
  on_kill_move: (move: string) => void;
}) {
  return (
    <BaseSquare
      custom_class={`kill-move bg-theme`}
      onClick={() => on_kill_move(move_position)}
      position={move_position}
    />
  );
}
