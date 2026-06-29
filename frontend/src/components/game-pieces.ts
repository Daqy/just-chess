import CONSTANTS from "../constants";

type Cardinal = "n" | "e" | "s" | "w";

type CompoassDirection = Partial<Record<Cardinal | "count", number>> &
  Partial<Record<"custom_condition", (piece: Piece) => boolean>>;

type Teams = "white" | "black";

type PotentialMoveKeys = Cardinal | "nw" | "ne" | "sw" | "se";

const DEFAULT_POTENTIAL_MOVES = Object.freeze({
  n: [],
  e: [],
  s: [],
  w: [],
  ne: [],
  se: [],
  sw: [],
  nw: [],
});
export class Piece {
  name: string;
  position: string;
  move_directions: CompoassDirection[];
  potential_moves: Record<PotentialMoveKeys, string[]> = structuredClone(
    DEFAULT_POTENTIAL_MOVES,
  );
  move_count = 0;
  team: Teams;
  moves: Record<"kill" | "passive" | "defending", string[]> = {
    kill: [],
    passive: [],
    defending: [],
  };
  jump: boolean;

  constructor(
    name: string,
    position: string,
    team: Teams,
    move_directions: CompoassDirection[],
    jump = false,
  ) {
    this.name = name;
    this.position = position;
    this.move_directions = move_directions;
    this.team = team;
    this.jump = jump;
  }

  get_image() {
    return `./src/assets/Piece=${capitalise_first_letter(this.name)}, Side=${capitalise_first_letter(this.team)}.svg`;
  }

  get_translate_values() {
    return get_translate_values_by_position(
      get_cords_from_grid_position(this.position),
    );
  }

  generate_potential_moves() {
    this.potential_moves = structuredClone(DEFAULT_POTENTIAL_MOVES);

    const { x, y } = get_cords_from_grid_position(this.position);
    this.move_directions.forEach((direction) => {
      for (let count = 1; count <= (direction.count ?? 1); count++) {
        const potential_move = this.generate_potential_move(
          direction,
          { x, y },
          count,
        );

        if (!potential_move) {
          break;
        }

        const direction_move = Object.keys(direction)
          .join("")
          .replace("count", "")
          .replace("custom_condition", "") as PotentialMoveKeys;
        if (
          potential_move === this.position ||
          this.potential_moves[direction_move].includes(potential_move)
        ) {
          break;
        }

        this.potential_moves[direction_move].push(potential_move);
      }
    });
    return this;
  }

  generate_potential_move(
    direction: CompoassDirection,
    { x, y }: Record<"x" | "y", number>,
    count = 1,
  ) {
    const move = this.compass_to_direction(direction);
    const new_x = x + move.x * count;
    const new_y = y + move.y * count;

    if (
      new_x > CONSTANTS.number_of_tile_per_row ||
      new_x < 1 ||
      new_y > CONSTANTS.number_of_tile_per_row ||
      new_y < 1
    ) {
      return undefined;
    }

    return get_grid_position_from_cords({
      x: new_x,
      y: new_y,
    });
  }

  generate_moves(pieces: Piece[]) {
    this.generate_potential_moves();

    this.moves.kill = [];
    this.moves.passive = [];
    this.moves.defending = [];

    const piece_positions = pieces.map((piece) => piece.position);

    for (const direction in this.potential_moves) {
      for (const move of this.potential_moves[direction as PotentialMoveKeys]) {
        if (
          piece_positions.includes(move) &&
          pieces[piece_positions.indexOf(move)].team !== this.team
        ) {
          this.moves.kill.push(move);
          if (this.jump) {
            continue;
          }
          break;
        } else if (
          piece_positions.includes(move) &&
          pieces[piece_positions.indexOf(move)].team === this.team
        ) {
          this.moves.defending.push(move);
          if (this.jump) {
            continue;
          }
          break;
        } else {
          this.moves.passive.push(move);
        }
      }
    }

    return this;
  }

  move(move: string) {
    const all_moves = [...this.moves.passive, ...this.moves.kill];
    if (!all_moves.includes(move)) {
      throw console.error(
        `[chess] failed to move piece, as ${move} is not legal`,
      );
    }

    this.position = move;
    this.move_count++;
  }

  compass_to_direction(compass: CompoassDirection) {
    if (
      (compass.custom_condition && compass.custom_condition(this)) ||
      !compass.custom_condition
    ) {
      return {
        x: (compass.e ?? 0) - (compass.w ?? 0),
        y: (compass.n ?? 0) - (compass.s ?? 0),
      };
    }
    // do nothing
    return { x: 0, y: 0 };
  }
}

export class Pawn extends Piece {
  direction: Exclude<Cardinal, "e" | "w">;
  constructor(
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    const teamDirection = team === "black" ? "s" : "n";
    super(
      "pawn",
      position,
      team,
      move_directions ?? [
        { [teamDirection]: 1 },
        {
          [teamDirection]: 2,
          custom_condition: (peice) => peice.move_count === 0,
        },
      ],
    );
    this.direction = teamDirection;
  }

  generate_moves(pieces: Piece[]) {
    super.generate_moves(pieces);

    // genereate pawn kill moves, as it is unique to the other pieces
    const piece_positions = pieces
      .filter((piece) => piece.team !== this.team)
      .map((piece) => piece.position);
    const { x, y } = get_cords_from_grid_position(this.position);

    const kill_directions = [
      { [this.direction]: 1, e: 1 },
      { [this.direction]: 1, w: 1 },
    ];
    this.moves.kill =
      (kill_directions
        .map((direction) => {
          const potential_move =
            this.generate_potential_move(direction, {
              x,
              y,
            }) ?? "";

          if (!piece_positions.includes(potential_move)) {
            return undefined;
          }

          return potential_move;
        })
        .filter((move) => !!move) as string[]) ?? [];

    return this;
  }
}

export class Queen extends Piece {
  constructor(
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      "queen",
      position,
      team,
      move_directions ?? [
        { n: 1, count: CONSTANTS.number_of_tile_per_row },
        { e: 1, count: CONSTANTS.number_of_tile_per_row },
        { s: 1, count: CONSTANTS.number_of_tile_per_row },
        { w: 1, count: CONSTANTS.number_of_tile_per_row },
        { n: 1, e: 1, count: CONSTANTS.number_of_tile_per_row },
        { s: 1, e: 1, count: CONSTANTS.number_of_tile_per_row },
        { s: 1, w: 1, count: CONSTANTS.number_of_tile_per_row },
        { n: 1, w: 1, count: CONSTANTS.number_of_tile_per_row },
      ],
    );
  }
}

export class King extends Piece {
  constructor(
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      "king",
      position,
      team,
      move_directions ?? [
        { n: 1 },
        { e: 1 },
        { s: 1 },
        { w: 1 },
        { n: 1, e: 1 },
        { s: 1, e: 1 },
        { s: 1, w: 1 },
        { n: 1, w: 1 },
      ],
    );
  }
}

export class Rook extends Piece {
  constructor(
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      "rook",
      position,
      team,
      move_directions ?? [
        { n: 1, count: CONSTANTS.number_of_tile_per_row },
        { e: 1, count: CONSTANTS.number_of_tile_per_row },
        { s: 1, count: CONSTANTS.number_of_tile_per_row },
        { w: 1, count: CONSTANTS.number_of_tile_per_row },
      ],
    );
  }
}

export class Bishop extends Piece {
  constructor(
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      "bishop",
      position,
      team,
      move_directions ?? [
        { n: 1, e: 1, count: CONSTANTS.number_of_tile_per_row },
        { s: 1, e: 1, count: CONSTANTS.number_of_tile_per_row },
        { s: 1, w: 1, count: CONSTANTS.number_of_tile_per_row },
        { n: 1, w: 1, count: CONSTANTS.number_of_tile_per_row },
      ],
    );
  }
}

export class Knight extends Piece {
  constructor(
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      "knight",
      position,
      team,
      move_directions ?? [
        { n: 2, e: 1 },
        { n: 2, w: 1 },
        { s: 2, e: 1 },
        { s: 2, w: 1 },
        { n: 1, e: 2 },
        { n: 1, w: 2 },
        { s: 1, e: 2 },
        { s: 1, w: 2 },
      ],
      true,
    );
  }
}

// ==== helpers ==== //

//a1 = bottom left
export const get_cords_from_grid_position = (cords: string) => {
  if (cords.length !== 2 || !cords.match(/[a-z][\d]/g)) {
    throw console.error("[chess] invalid cords passed in");
  }
  return {
    x: CONSTANTS.alphabet.indexOf(cords.charAt(0)) + 1,
    y: Number(cords.charAt(1)),
  };
};

export const get_grid_position_from_cords = (
  cords: Record<"x" | "y", number>,
) => {
  return `${CONSTANTS.alphabet[cords.x - 1]}${cords.y}`;
};

export const capitalise_first_letter = (word: string) => {
  return word.charAt(0).toUpperCase() + word.slice(1);
};

export function get_translate_values_by_position({
  x,
  y,
}: Record<"x" | "y", number>) {
  const x_multiplier = x - 1;
  const y_multiplier = CONSTANTS.number_of_tile_per_row - (y ?? 8);

  return `${100 * x_multiplier}%, ${100 * y_multiplier}%`;
}
