import BaseSquare from "./base-square";

export default function MovedSqare({
  prepositions,
  hide,
  move_position,
}: {
  hide: boolean;
  prepositions: "from" | "to";
  move_position: string;
}) {
  return (
    <BaseSquare
      custom_class={`last-move ${hide ? "hidden" : "flex"}`}
      position={move_position}
    >
      <div className={`w-full aspect-square move-${prepositions}`} />
    </BaseSquare>
  );
}
