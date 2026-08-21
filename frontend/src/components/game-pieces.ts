import CONSTANTS from "../constants";
import { SnowflakeId } from "@akashrajpurohit/snowflake-id";

const snowflake = SnowflakeId();

type Cardinal = "n" | "e" | "s" | "w";

type CompoassDirection = Partial<Record<Cardinal | "count", number>> &
  Partial<Record<"custom_condition", (piece: Piece) => boolean>>;

export type Teams = "white" | "black";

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
  id: string;
  key: string;
  name: string;
  position: string;
  move_directions: CompoassDirection[];
  potential_moves: Record<PotentialMoveKeys, string[]> = structuredClone(
    DEFAULT_POTENTIAL_MOVES,
  );
  moves_made: Array<Record<"from" | "to", string>> = [];
  team: Teams;
  moves: Record<"kill" | "passive" | "defending", string[]> = {
    kill: [],
    passive: [],
    defending: [],
  };
  jump: boolean;

  constructor(
    id: string,
    name: string,
    position: string,
    team: Teams,
    move_directions: CompoassDirection[],
    jump = false,
  ) {
    this.id = id;
    this.key = snowflake.generate();
    this.name = name;
    this.position = position;
    this.move_directions = move_directions;
    this.team = team;
    this.jump = jump;
  }

  get_image() {
    return `../src/assets/Piece=${capitalise_first_letter(this.name)}, Side=${capitalise_first_letter(this.team)}.svg`;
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

  add_moves(moves: string[]) {
    moves.forEach((move) => this.add_move(move));
  }

  add_move(move: string) {
    if (move.length !== 4) {
      console.warn("Invalid move");
      return;
    }

    const from = move.slice(0, 2);
    const to = move.slice(2);

    if (from !== to) {
      this.moves_made.push({ from, to });
    }
  }

  generate_moves(pieces: Piece[], in_check = false) {
    this.generate_potential_moves();

    this.moves.kill = [];
    this.moves.passive = [];
    this.moves.defending = [];

    const piece_positions = pieces.map((piece) => piece.position);

    const king = pieces.filter(
      (piece) => piece instanceof King && piece.team == this.team,
    )[0];
    const attacking_pieces = pieces.filter(
      (piece) => in_check && piece.moves.kill.includes(king.position),
    );

    const pontential_attacking_pieces = pieces.filter((piece) => {
      if (piece.team === this.team) {
        return false;
      }
      for (const move of Object.values(piece.potential_moves)) {
        if (move.includes(king.position)) {
          return true;
        }
      }
      return false;
    });

    const pieces_in_way_of_attacking_pieces = pontential_attacking_pieces.map(
      (piece) =>
        pieces.filter((p) => {
          for (const move of Object.values(piece.potential_moves)) {
            if (
              move.includes(king.position) &&
              move.includes(p.position) &&
              !(p instanceof King)
            ) {
              return true;
            }
          }
          return false;
        }),
    );

    for (const direction in this.potential_moves) {
      for (const move of this.potential_moves[direction as PotentialMoveKeys]) {
        if (
          piece_positions.includes(move) &&
          pieces[piece_positions.indexOf(move)].team !== this.team
        ) {
          // If in check, only legal kill is to kill the piece that is attacking the king
          if (in_check) {
            if (attacking_pieces.some((piece) => piece.position === move)) {
              this.moves.kill.push(move);
            }
          } else {
            this.moves.kill.push(move);
            if (this.jump) {
              continue;
            }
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
          // If in check, only legal move is to block the path of attacking piece
          if (in_check) {
            if (
              attacking_pieces.some((piece) => {
                let directions: PotentialMoveKeys;
                for (directions in piece.potential_moves) {
                  if (
                    piece.potential_moves[directions].includes(king.position)
                  ) {
                    const index_of_king = piece.potential_moves[
                      directions
                    ].indexOf(king.position);
                    const index_of_move =
                      piece.potential_moves[directions].indexOf(move);

                    if (
                      index_of_move < index_of_king &&
                      index_of_move !== -1 &&
                      (pieces_in_way_of_attacking_pieces.length === 0 ||
                        !pieces_in_way_of_attacking_pieces.some((pieces) =>
                          pieces.includes(this),
                        ))
                    ) {
                      return !piece.jump;
                    }
                  }
                }
                return false;
              })
            ) {
              this.moves.passive.push(move);
            }
          } else {
            if (pieces_in_way_of_attacking_pieces.length === 0) {
              this.moves.passive.push(move);
            } else {
              pieces_in_way_of_attacking_pieces.forEach((pieces, index) => {
                if (!pieces.includes(this)) {
                  if (
                    pieces_in_way_of_attacking_pieces.some((pieces) =>
                      pieces.includes(this),
                    )
                  ) {
                    return;
                  }
                  // piece isn't blocking an attacking piece, so every passive move is fine
                  return this.moves.passive.push(move);
                }
                if (pieces.length === 1) {
                  // cant move? unless in in direction of attacking piece

                  let directions: PotentialMoveKeys;
                  for (directions in this.potential_moves) {
                    if (
                      this.potential_moves[directions].includes(
                        pontential_attacking_pieces[index].position,
                      ) &&
                      this.potential_moves[directions].includes(move)
                    ) {
                      return this.moves.passive.push(move);
                    }
                  }
                } else {
                  // if multiple pieces are blocking the path from the same team then allow piece to move anywhere
                  if (pieces.filter((p) => p.team === this.team).length > 1) {
                    return this.moves.passive.push(move);
                  }
                }
              });
            }
          }
        }
      }
    }

    return this;
  }

  move(move: string) {
    const all_moves = [...this.moves.passive, ...this.moves.kill];

    if (move === this.position) {
      return;
    }

    if (!all_moves.includes(move)) {
      throw console.error(
        `[chess] failed to move piece, as ${move} is not legal`,
      );
    }

    this.moves_made.push({ from: this.position, to: move });
    this.position = move;
  }

  override_move(move: string) {
    if (this.position === move) {
      console.warn("tried to push same position as move");
      return;
    }
    this.moves_made.push({ from: this.position, to: move });
    this.position = move;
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
  en_passant: string[] = [];

  constructor(
    id: string,
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    const teamDirection = team === "black" ? "s" : "n";
    super(
      id,
      "pawn",
      position,
      team,
      move_directions ?? [
        { [teamDirection]: 1 },
        {
          [teamDirection]: 2,
          custom_condition: (peice) => peice.moves_made.length === 0,
        },
      ],
    );
    this.direction = teamDirection;
  }

  generate_en_passant(pieces: Piece[], last_moved_piece: Piece) {
    if (!last_moved_piece) {
      return this;
    }

    const { x, y } = get_cords_from_grid_position(this.position);
    this.en_passant = pieces
      .filter((piece) => {
        // condition ensures, pieces we are looking at are pawns, pawn from opposing team with only one move count
        // last check ensures its the first time this opportunity was avaliable as en passant is only avaliable
        // on immediate turn
        if (
          piece instanceof Pawn &&
          piece.team !== this.team &&
          piece.moves_made.length === 1 &&
          (piece === last_moved_piece || this === last_moved_piece)
        ) {
          const from_cords = get_cords_from_grid_position(
            piece.moves_made[0].from,
          );
          const to_cords = get_cords_from_grid_position(piece.moves_made[0].to);
          // pawn moved two squares on the first move and its beside current piece
          return (
            Math.abs(from_cords.y - to_cords.y) === 2 &&
            y === to_cords.y &&
            Math.abs(x - to_cords.x) === 1
          );
        }
        return false;
      })
      .map((pawn) => {
        const { x, y } = get_cords_from_grid_position(pawn.position);

        return get_grid_position_from_cords({
          x,
          y: y + (this.direction === "n" ? 1 : -1),
        });
      });

    return this;
  }

  generate_moves(pieces: Piece[], in_check = false) {
    super.generate_moves(pieces, in_check);

    const king = pieces.filter(
      (piece) => piece instanceof King && piece.team == this.team,
    )[0];
    const attacking_pieces = pieces.filter(
      (piece) => in_check && piece.moves.kill.includes(king.position),
    );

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

          if (in_check) {
            if (
              attacking_pieces.some(
                (piece) => piece.position === potential_move,
              )
            ) {
              return potential_move;
            }

            return undefined;
          }

          return potential_move;
        })
        .filter((move) => !!move) as string[]) ?? [];

    return this;
  }

  move(move: string) {
    const all_moves = [
      ...this.moves.passive,
      ...this.moves.kill,
      ...this.en_passant,
    ];

    if (move === this.position) {
      return;
    }

    if (!all_moves.includes(move)) {
      throw console.error(
        `[chess] failed to move piece, as ${move} is not legal`,
      );
    }

    this.moves_made.push({ from: this.position, to: move });
    this.position = move;
  }
}

export class Queen extends Piece {
  constructor(
    id: string,
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      id,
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
  castle_moves: string[] = [];
  castle: Record<string, Rook> = {};

  constructor(
    id: string,

    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      id,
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

  generate_moves(pieces: Piece[], _in_check = false) {
    this.generate_potential_moves();

    this.moves.kill = [];
    this.moves.passive = [];
    this.moves.defending = [];

    const enemy_pieces = pieces.filter((piece) => piece.team !== this.team);

    const potential_enemy_attack_moves = enemy_pieces.flatMap((piece) => [
      ...piece.moves.passive,
      ...piece.moves.kill,
    ]);

    const defended_pieces = enemy_pieces.flatMap(
      (piece) => piece.moves.defending,
    );
    const piece_positions = pieces.map((piece) => piece.position);

    for (const direction in this.potential_moves) {
      for (const move of this.potential_moves[direction as PotentialMoveKeys]) {
        if (
          piece_positions.includes(move) &&
          pieces[piece_positions.indexOf(move)].team !== this.team
        ) {
          if (defended_pieces.includes(move)) {
            break;
          }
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
        } else if (!potential_enemy_attack_moves.includes(move)) {
          // this mess over here, is to check whether, the king can move behind another piece, to ensure safety, but also prevents the king from
          // moving to a position that would be marked as potentially attacking move but is being blocked by itself.
          const has_attacking_spaces = enemy_pieces.some((piece) => {
            let moves: PotentialMoveKeys;
            for (moves in piece.potential_moves) {
              if (piece.potential_moves[moves].includes(move)) {
                const ally_pieces = pieces.filter(
                  (piece) => piece.team === this.team && piece !== this,
                );
                if (
                  ally_pieces.some((ally_piece) => {
                    return (
                      piece.potential_moves[moves].includes(
                        ally_piece.position,
                      ) &&
                      piece.potential_moves[moves].indexOf(
                        ally_piece.position,
                      ) < piece.potential_moves[moves].indexOf(move)
                    );
                  })
                ) {
                  return false;
                }
                console.warn(
                  `tryng to move to: ${move}, but blocked by ${piece} or ${ally_pieces}`,
                );
                return true;
              }
            }
            return false;
          });

          if (!has_attacking_spaces) {
            this.moves.passive.push(move);
          }
        }
      }
    }

    return this;
  }

  generate_castle(pieces: Piece[], in_check: boolean) {
    this.castle = {};
    this.castle_moves = [];

    if (this.moves_made.length > 0 || in_check) {
      return this;
    }

    const castles = pieces.filter(
      (piece) =>
        piece instanceof Rook &&
        piece.team === this.team &&
        piece.moves_made.length === 0 &&
        piece.moves.defending.includes(this.position),
    );

    const positions_in_between = castles.map((rook) => {
      const { x, y } = get_cords_from_grid_position(this.position);
      const { x: rook_x } = get_cords_from_grid_position(rook.position);

      // hard coded 2 as the king will only ever move 2 squares when castling, so we only need to check the 2 squares in between
      const positions = Array.from(Array(2).keys()).map((inbetween) => {
        return get_grid_position_from_cords({
          x: x + (rook_x > x ? inbetween + 1 : -(inbetween + 1)),
          y,
        });
      });

      return positions;
    });

    castles.forEach((rook, index) => {
      if (
        pieces.some(
          (piece) =>
            piece !== this &&
            piece !== rook &&
            piece.team !== this.team &&
            positions_in_between[index].some((position) =>
              piece.moves.passive.includes(position),
            ),
        )
      ) {
        return;
      }

      const { x, y } = get_cords_from_grid_position(this.position);
      const { x: rook_x } = get_cords_from_grid_position(rook.position);

      const move_position = get_grid_position_from_cords({
        x: x + (rook_x > x ? 2 : -2),
        y,
      });
      this.castle_moves.push(move_position);
      this.castle[move_position] = rook;
    });

    return this;
  }

  move(move: string) {
    const all_moves = [
      ...this.moves.passive,
      ...this.moves.kill,
      ...this.castle_moves,
    ];

    if (move === this.position) {
      return;
    }

    if (!all_moves.includes(move)) {
      throw console.error(
        `[chess] failed to move piece, as ${move} is not legal`,
      );
    }

    this.moves_made.push({ from: this.position, to: move });
    this.position = move;
  }
}

export class Rook extends Piece {
  constructor(
    id: string,

    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      id,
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
    id: string,
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      id,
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
    id: string,
    position: string,
    team: Teams,
    move_directions?: CompoassDirection[],
  ) {
    super(
      id,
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
export const get_cords_from_grid_position = (
  cords: string,
  view: Teams = "white",
) => {
  if (cords.length !== 2 || !cords.match(/[a-z][\d]/g)) {
    throw console.error("[chess] invalid cords passed in");
  }

  const alpha =
    view === "white"
      ? CONSTANTS.alphabet
      : CONSTANTS.alphabet
          .slice(0, CONSTANTS.number_of_tile_per_row)
          .split("")
          .reverse()
          .join("");

  const new_y =
    view === "white"
      ? Number(cords.charAt(1))
      : CONSTANTS.number_of_tile_per_row - Number(cords.charAt(1)) + 1;

  return {
    x: alpha.indexOf(cords.charAt(0)) + 1,
    y: new_y,
  };
};

export const get_grid_position_from_cords = (
  cords: Record<"x" | "y", number>,
) => {
  //reverse aloha
  // remove y from cords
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
