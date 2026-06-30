import BaseSquare from "./base-square";

export default function MoveSquare({
  move_position,
  on_move,
}: {
  move_position: string;
  on_move: (move: string) => void;
}) {
  return (
    <BaseSquare
      key={move_position}
      custom_class="move"
      onClick={() => on_move(move_position)}
      position={move_position}
    >
      <div className="circle rounded-full w-1/4 aspect-square bg-theme" />
    </BaseSquare>
  );
}
