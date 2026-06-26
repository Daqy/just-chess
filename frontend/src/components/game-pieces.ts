import CONSTANTS from "../constants";

export class Piece {
  name: string;
  position: string;
  direction: string;
  move_count = 0;
  team: "black" | "white";
  number_of_moves = 0;

  constructor(
    name: string,
    position: string,
    team: "black" | "white",
    direction: string,
  ) {
    this.position = position;
    this.direction = direction;
    this.name = name;
    this.team = team;
  }

  capitalise_first_letter(word: string): string {
    return word.charAt(0).toUpperCase() + word.slice(1);
  }
  get_image() {
    return `./src/assets/Piece=${this.capitalise_first_letter(this.name)}, Side=${this.capitalise_first_letter(this.team)}.svg`;
  }

  get_cords(position = this.position) {
    return get_cords(position);
  }

  limit_value_to_grid(
    num: number,
    low = 1,
    high = CONSTANTS.number_of_tile_per_row,
  ) {
    return num < high && num >= low ? num : num >= high ? high : low;
  }

  covert_cord_to_alphanumeric(num: number) {
    return CONSTANTS.alphabet[num];
  }

  get_moves_from_direction() {
    const regex = /((?:[news]\d+\+)*[nesw]+)(\d+)/g;

    const matches = [...this.direction.matchAll(regex)];

    return matches.flatMap(([full, direction, amount]) => {
      if (full.includes("+")) {
        return full.split("+").reduce(
          (result, current) => {
            result.x += current.includes("e")
              ? Number(current.charAt(1))
              : current.includes("w")
                ? -Number(current.charAt(1))
                : 0;

            result.y += current.includes("n")
              ? Number(current.charAt(1))
              : current.includes("s")
                ? -Number(current.charAt(1))
                : 0;

            return result;
          },
          {
            direction: full,
            x: 0,
            y: 0,
            amount: 1,
          },
        );
      }
      return {
        direction: full,
        y: direction.includes("n") ? 1 : direction.includes("s") ? -1 : 0,
        x: direction.includes("e") ? 1 : direction.includes("w") ? -1 : 0,
        amount: Number(amount),
      };
    });
  }

  get_moves(pieces?: Piece[], in_check?: boolean) {
    const { x, y } = this.get_cords();

    const moves: string[] = [];
    const kill_moves: string[] = [];
    const defending: string[] = [];
    const piece_position = pieces?.map((piece) => piece.position) ?? [];

    this.get_moves_from_direction().forEach((direction) => {
      for (let i = 1; i <= direction.amount; i++) {
        const new_x = x + direction.x * i;
        const new_y = y + direction.y * i;
        const new_position = `${this.covert_cord_to_alphanumeric(new_x)}${new_y}`;

        if (
          new_x >= 0 &&
          new_x < CONSTANTS.number_of_tile_per_row &&
          new_y > 0 &&
          new_y <= CONSTANTS.number_of_tile_per_row
        ) {
          const position_overlapping = piece_position?.indexOf(new_position);
          if (position_overlapping !== -1) {
            if (pieces?.[position_overlapping].team !== this.team) {
              if (in_check && pieces) {
                const king = pieces.filter(
                  (piece) => piece instanceof King && piece.team == this.team,
                )[0] as King;

                const attacking_pieces = pieces.filter((piece) =>
                  piece.get_moves(pieces).kill_moves.includes(king.position),
                );
                if (
                  attacking_pieces.some(
                    (piece) => piece.position == new_position,
                  )
                ) {
                  kill_moves.push(new_position);
                }
              } else {
                kill_moves.push(new_position);
              }
            } else {
              defending.push(new_position);
            }
            break;
          }
          if (in_check && pieces) {
            const king = pieces.filter(
              (piece) => piece instanceof King && piece.team == this.team,
            )[0] as King;

            const attacking_pieces = pieces.filter((piece) =>
              piece.get_moves(pieces).kill_moves.includes(king.position),
            );
            if (
              attacking_pieces.some(
                (piece) =>
                  !piece
                    .get_moves([
                      ...pieces,
                      new Piece("dummy", new_position, this.team, ""),
                    ])
                    .kill_moves.includes(king.position),
              )
            ) {
              moves.push(new_position);
            }
            break;
          }

          if (
            pieces &&
            !(
              pieces?.some((piece) => piece.name.includes("pin")) ||
              pieces?.some((piece) => piece.name.includes("dummy"))
            )
          ) {
            const king = pieces.filter(
              (piece) => piece instanceof King && piece.team == this.team,
            )[0] as King;
            // const pottential_attacking_pieces = pieces.filter(
            //   (piece) =>
            //     piece.team !== king.team &&
            //     piece
            //       .get_moves([...pieces, new Piece("dummy", "", this.team, "")])
            //       .moves.includes(king.position),
            // );
            // if (
            //   pottential_attacking_pieces.some((piece) => {
            //     return piece.get_moves([
            //       ...pieces.filter((filt_piece) => {
            //         return filt_piece !== this;
            //       }),
            //       new Piece("pin-dummy", new_position, this.team, ""),
            //       // ...piece_potential_moves.map(
            //       //   (move) => new Piece("pin-dummy-piece", move, this.team, ""),
            //       // )
            //     ]);
            //   })
            // ) {
            //   console.log("will not cause check");
            //   moves.push(new_position);
            // }
          }

          moves.push(new_position);

          // moves.push(new_position);
        }
      }
    });

    // // prevent move, if exposing piece will result in check
    // if (pieces && !pieces.some((piece) => piece.name === "pin-dummy-piece")) {
    //   const king = pieces.filter(
    //     (piece) => piece instanceof King && piece.team === this.team,
    //   )[0] as King;

    //   if (this instanceof Queen && this.team === "black") {
    //     // console.log(king);
    //   }
    //   // console.log(this);
    //   // if (king === undefined) {
    //   //   console.log(pieces);
    //   // }
    //   const potential_attacking_pieces = pieces.filter(
    //     (piece) =>
    //       piece.team !== king.team &&
    //       piece.get_moves().moves.includes(king.position),
    //   );

    //   const piece_potential_moves = [...moves, ...kill_moves];

    //   for (const piece of potential_attacking_pieces) {
    //     const pieces_without_this = [
    //       ...pieces.filter((filt_piece) => {
    //         return filt_piece !== this;
    //       }),
    //       ...piece_potential_moves.map(
    //         (move) => new Piece("pin-dummy-piece", move, this.team, ""),
    //       ),
    //     ];
    //     // console.log(
    //     //   piece
    //     //     .get_moves([
    //     //       ...pieces.filter((filt_piece) => {
    //     //         return filt_piece !== this;
    //     //       }),
    //     //       ...piece_potential_moves.map(
    //     //         (move) => new Piece("pin-dummy-piece", move, this.team, ""),
    //     //       ),
    //     //     ])
    //     //     .kill_moves.includes(king.position),
    //     //   king?.position,
    //     // );
    //     if (
    //       piece
    //         .get_moves(pieces_without_this)
    //         .kill_moves.includes(king.position)
    //     ) {
    //       console.log(this, "in check after move");
    //       // this.number_of_moves = kill_moves.length;
    //       return {
    //         moves: [],
    //         kill_moves,
    //         defending,
    //       };
    //     }
    //   }
    // }

    this.number_of_moves = moves.length + kill_moves.length;
    return { moves, kill_moves, defending };
  }

  move(position: string) {
    this.position = position;
    this.move_count++;
  }

  get_translate_values() {
    return get_translate_values_by_position(this.get_cords());
  }
}

export class Pawn extends Piece {
  constructor(position: string, team: "black" | "white", direction?: string) {
    const pawn_direction = (direction ?? team === "black") ? "s1" : "n1";
    super("Pawn", position, team, pawn_direction);
  }

  get_moves(pieces?: Piece[], in_check?: boolean) {
    const { x, y } = this.get_cords();

    const additional_movement = `${this.covert_cord_to_alphanumeric(x)}${y + (this.direction.includes("n") ? 2 : -2)}`;
    const potential_kill_moves = [
      `${this.covert_cord_to_alphanumeric(x + 1)}${y + (this.direction.includes("n") ? 1 : -1)}`,
      `${this.covert_cord_to_alphanumeric(x - 1)}${y + (this.direction.includes("n") ? 1 : -1)}`,
    ];

    const piece_position = pieces?.map((piece) => piece.position) ?? [];
    const kill_moves = potential_kill_moves.filter((move) => {
      const in_kill_range = piece_position.indexOf(move);

      if (in_check && pieces) {
        const king = pieces.filter(
          (piece) => piece instanceof King && piece.team == this.team,
        )[0] as King;

        const attacking_pieces = pieces.filter((piece) =>
          piece.get_moves(pieces).kill_moves.includes(king.position),
        );
        if (attacking_pieces.some((piece) => piece.position == move)) {
          return (
            in_kill_range != -1 && pieces?.[in_kill_range].team != this.team
          );
        }
      } else {
        return in_kill_range != -1 && pieces?.[in_kill_range].team != this.team;
      }
    });

    const defending = potential_kill_moves.filter((move) => {
      const in_kill_range = piece_position.indexOf(move);
      return in_kill_range != -1 && pieces?.[in_kill_range].team == this.team;
    });

    const parent_moves = super.get_moves(pieces, in_check);

    // prevent move, if exposing piece will result in check
    if (pieces) {
      const king = pieces.filter(
        (piece) => piece instanceof King && piece.team === this.team,
      )[0] as King;

      const potential_attacking_pieces = pieces.filter(
        (piece) =>
          piece.team !== king.team &&
          piece.get_moves().moves.includes(king.position),
      );

      const piece_potential_moves = [...parent_moves.moves, ...kill_moves];

      for (const piece of potential_attacking_pieces) {
        if (
          piece
            .get_moves([
              ...pieces.filter((filt_piece) => filt_piece !== this),
              ...piece_potential_moves.map(
                (move) => new Piece("pin-dummy", move, this.team, ""),
              ),
            ])
            .kill_moves.includes(king.position)
        ) {
          this.number_of_moves = kill_moves.length;

          return {
            moves: [],
            kill_moves,
            defending,
          };
        }
      }
    }

    const passant_pieces =
      pieces?.filter((piece) => this.check_passant_conditions(piece)) ?? [];
    // If there is a piece infront, passant is not possible.
    if (parent_moves.moves.length > 0) {
      passant_pieces.forEach((piece) => {
        const { x, y } = piece.get_cords();
        parent_moves.moves.push(
          `${this.covert_cord_to_alphanumeric(x)}${y + (this.direction.includes("n") ? 1 : -1)}-passant:${piece.position}`,
        );
      });
    }

    if (this.move_count >= 1 || piece_position.includes(additional_movement)) {
      this.number_of_moves = parent_moves.moves.length + kill_moves.length;
      return { moves: parent_moves.moves, kill_moves, defending };
    }
    let moves = super.get_moves(pieces).moves;
    if (moves.length > 0) {
      moves = super.get_moves(pieces, in_check).moves;
      if (pieces && in_check) {
        const king = pieces.filter(
          (piece) => piece instanceof King && piece.team == this.team,
        )[0] as King;
        const attacking_pieces = pieces.filter((piece) =>
          piece.get_moves(pieces).kill_moves.includes(king.position),
        );
        if (
          attacking_pieces.some(
            (piece) =>
              !piece
                .get_moves([
                  ...pieces,
                  new Piece("dummy", additional_movement, this.team, ""),
                ])
                .kill_moves.includes(king.position),
          )
        ) {
          moves.push(additional_movement);
        }
      } else {
        moves.push(additional_movement);
      }
    }
    this.number_of_moves = moves.length + kill_moves.length;

    return {
      moves,
      kill_moves,
      defending,
    };
  }

  check_passant_conditions(piece: Piece) {
    // Dont compare this pawn piece
    if (piece == this) {
      return false;
    }
    // Only compare Pawns
    if (!(piece instanceof Pawn)) {
      return false;
    }
    const { x, y } = this.get_cords();
    const piece_position = get_cords(piece.position);
    // Check if piece is beside
    if (Math.abs(piece_position.x - x) != 1) {
      return false;
    }

    // Ensure pieces are on the same leve
    if (piece_position.y != y) {
      return false;
    }

    // Passant only works if the piece has moved the first 2 squares, this checks whether they've made only one move
    if (piece.move_count != 1) {
      return false;
    }

    // Does the second half of the above check
    const past_half_way_point =
      this.team === "black"
        ? 1 + (CONSTANTS.number_of_tile_per_row / 2 - 1)
        : CONSTANTS.number_of_tile_per_row -
          (CONSTANTS.number_of_tile_per_row / 2 - 1);
    if (y !== past_half_way_point) {
      return false;
    }

    return true;
  }

  move(move: string) {
    const moves = move.split("-");
    super.move(moves[0]);

    if (moves.length > 1 && moves[1].includes("passant")) {
      return moves[1];
    }

    const { y } = this.get_cords();
    const end_of_grid =
      this.team == "black" ? 1 : CONSTANTS.number_of_tile_per_row;

    if (y == end_of_grid) {
      return "promote";
    }
  }
}

export class Queen extends Piece {
  constructor(
    position: string,
    team: "black" | "white",
    direction = "n8ne8e8se8s8sw8w8nw8",
  ) {
    super("Queen", position, team, direction);
  }
}

export class King extends Piece {
  constructor(
    position: string,
    team: "black" | "white",
    direction = "n1ne1e1se1s1sw1w1nw1",
  ) {
    super("King", position, team, direction);
  }

  is_in_check(kill_moves: string[]) {
    return kill_moves.includes(this.position);
  }

  get_moves(pieces?: Piece[], in_check?: boolean) {
    const { x, y } = this.get_cords();

    const rooks_to_castle =
      pieces?.filter((piece) => {
        if (
          piece instanceof Rook &&
          piece.team === this.team &&
          piece.move_count === 0
        ) {
          const cords = piece.get_cords();
          const loop_direction = x - cords.x > 0 ? -1 : 1;
          for (
            let position_x = x + loop_direction;
            position_x != cords.x;
            position_x += loop_direction
          ) {
            if (
              (pieces?.map((piece) => piece.position) ?? []).includes(
                `${this.covert_cord_to_alphanumeric(position_x)}${y}`,
              )
            ) {
              return false;
            }
          }
          return true;
        }

        return false;
      }) ?? [];

    const enemy_pieces_moves =
      pieces
        ?.filter((piece) => this.team !== piece.team)
        .flatMap((piece) => {
          const possible_moves =
            piece instanceof King ? piece.get_moves() : piece.get_moves(pieces);

          return [
            ...possible_moves.kill_moves,
            ...possible_moves.moves,
            ...possible_moves.defending,
          ];
        }) ?? [];

    const parent_moves = super.get_moves(pieces);

    parent_moves.kill_moves = parent_moves.kill_moves.filter(
      (move) => !enemy_pieces_moves?.includes(move),
    );

    parent_moves.moves = parent_moves.moves.filter(
      (move) => !enemy_pieces_moves?.includes(move),
    );

    if (
      rooks_to_castle.length > 0 &&
      this.move_count === 0 &&
      !this.is_in_check(
        pieces?.flatMap((piece) => {
          if (piece instanceof King) {
            return [];
          }
          return piece.get_moves(pieces).kill_moves;
        }) ?? [],
      )
    ) {
      const additional_moves = rooks_to_castle.map((piece) => {
        const cords = piece.get_cords();
        const move_direction = x - cords.x > 0 ? 1 : -1;
        return `${this.covert_cord_to_alphanumeric(x - move_direction * 2)}${y}:${this.covert_cord_to_alphanumeric(cords.x)}${cords.y}-${this.covert_cord_to_alphanumeric(x - move_direction)}${y}`;
      });

      this.number_of_moves =
        parent_moves.kill_moves.length +
        parent_moves.moves.length +
        additional_moves.length;

      return {
        ...parent_moves,
        moves: [...parent_moves.moves, ...additional_moves],
      };
    }
    this.number_of_moves =
      parent_moves.kill_moves.length + parent_moves.moves.length;

    return parent_moves;
  }

  move(position: string) {
    const new_pos = this.get_cords(position);
    const { x, y } = this.get_cords();

    const positions = position.split(":");
    const move_dest = positions[0];

    if (Math.abs(x - new_pos.x) == 2 && positions.length > 1) {
      super.move(move_dest);
      return positions[1];
    }

    super.move(move_dest);
  }
}

export class Knight extends Piece {
  constructor(
    position: string,
    team: "black" | "white",
    direction = "n2+e1n2+w1e2+n1e2+s1s2+e1s2+w1w2+s1w2+n1",
  ) {
    super("Knight", position, team, direction);
  }
}

export class Rook extends Piece {
  constructor(
    position: string,
    team: "black" | "white",
    direction = "n8e8s8w8",
  ) {
    super("Rook", position, team, direction);
  }
}

export class Bishop extends Piece {
  constructor(
    position: string,
    team: "black" | "white",
    direction = "ne8se8sw8nw8",
  ) {
    super("Bishop", position, team, direction);
  }
}

export function get_translate_values_by_position({
  x,
  y,
}: {
  x: number;
  y: number;
}) {
  const x_multiplier = x;
  const y_multiplier = CONSTANTS.number_of_tile_per_row - (y ?? 8);

  return `${100 * x_multiplier}%, ${100 * y_multiplier}%`;
}

export function get_cords(position: string) {
  const x = CONSTANTS.alphabet.indexOf(position.charAt(0) ?? 0);
  const y = Number(position.charAt(1));

  return { x, y };
}
