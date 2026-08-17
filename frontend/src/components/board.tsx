import CONSTANTS from "../constants";
import type { Teams } from "./game-pieces";

const board_size = CONSTANTS.number_of_tile_per_row ** 2;

export default function Board({
  player_view = "white",
}: {
  player_view: Teams;
}) {
  return (
    <div
      className={`board absolute w-full h-full grid`}
      style={{
        gridTemplateColumns: `repeat(${CONSTANTS.number_of_tile_per_row}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${CONSTANTS.number_of_tile_per_row}, minmax(0, 1fr))`,
      }}
    >
      {Array(board_size)
        .fill(null)
        .map((_, square) => {
          if (is_light_square(square)) {
            return (
              <div key={square} className="tile bg-dark-tile flex p-2 text-xl">
                {is_last_square_in_row(square) ? (
                  <p className="text-light-tile leading-none ml-auto">
                    {get_grid_number_position(square, player_view)}
                  </p>
                ) : (
                  <></>
                )}

                {is_last_row(square) ? (
                  <p className="text-light-tile leading-none self-end">
                    {get_grid_letter_position(square, player_view)}
                  </p>
                ) : (
                  <></>
                )}
              </div>
            );
          } else {
            return (
              <div
                key={square}
                className="tile bg-light-tile flex p-2 justify-between text-xl"
              >
                {is_last_row(square) ? (
                  <p className="text-dark-tile leading-none self-end">
                    {get_grid_letter_position(square, player_view)}
                  </p>
                ) : (
                  <></>
                )}

                {is_last_square_in_row(square) ? (
                  <p className="text-dark-tile leading-none ml-auto">
                    {get_grid_number_position(square, player_view)}
                  </p>
                ) : (
                  <></>
                )}
              </div>
            );
          }
        })}
    </div>
  );
}

function is_light_square(square: number): boolean {
  // i % 2 == 0 && i % 20 < 10) || (i % 2 == 1 && i % 20 >= 10
  const row_number = Math.floor(square / CONSTANTS.number_of_tile_per_row);
  return (
    (square % 2 == 0 && row_number % 2 == 1) ||
    (square % 2 == 1 && row_number % 2 == 0)
  );
}

function is_last_square_in_row(square: number): boolean {
  // 1 is added as the index starts at 0, rather than 1
  return (square + 1) % CONSTANTS.number_of_tile_per_row == 0;
}

function get_grid_number_position(square: number, view: Teams): number {
  const row_number = Math.floor(square / CONSTANTS.number_of_tile_per_row);
  return view === "white"
    ? CONSTANTS.number_of_tile_per_row - row_number
    : row_number + 1;
}

function is_last_row(square: number): boolean {
  const row_number = Math.floor(square / CONSTANTS.number_of_tile_per_row);
  return row_number + 1 == CONSTANTS.number_of_tile_per_row;
}

function get_grid_letter_position(square: number, view: Teams): string {
  const alpha =
    view === "white"
      ? CONSTANTS.alphabet
      : CONSTANTS.alphabet
          .slice(0, CONSTANTS.number_of_tile_per_row)
          .split("")
          .reverse()
          .join("");

  return alpha.charAt(square % CONSTANTS.number_of_tile_per_row);
}
