import React from "react";
import CONSTANTS from "../../constants";
import {
  get_cords_from_grid_position,
  // get_cords_from_grid_position,
  get_translate_values_by_position,
  type Teams,
} from "../game-pieces";

export default function BaseSquare({
  custom_class,
  custom_style,
  position,
  onClick,
  children,
  player_view = "white",
}: {
  custom_class?: string;
  custom_style?: Record<string, string>;
  position?: string;
  onClick?: (...args: unknown[]) => unknown;
  children?: React.ReactNode;
  player_view: Teams;
}) {
  return (
    <div
      className={`absolute top-0 left-0 aspect-square flex justify-center items-center ${custom_class}`}
      onClick={onClick}
      style={{
        width: `${CONSTANTS.piece_size}%`,
        transform: position
          ? `translate(${get_translate_values_by_position(get_cords_from_grid_position(position, player_view))})`
          : "",
        ...custom_style,
      }}
    >
      {children}
    </div>
  );
}
