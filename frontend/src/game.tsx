import Board from "./components/board";

const number_of_tile_per_row = 8;
const alphabet = "abcdefghijklmnopqrstuvwxyz";

export default function Game() {
  const board_piece_position = {
    black: {
      rook: ["a8", "h8"],
      knight: ["b8", "g8"],
      bishop: ["c8", "f8"],
      king: ["d8"],
      queen: ["e8"],
      pawn: Array(number_of_tile_per_row)
        .fill(null)
        .map((_, index) => `${alphabet.charAt(index)}7`),
    },

    white: {
      rook: ["a1", "h1"],
      knight: ["b1", "g1"],
      bishop: ["c1", "f1"],
      king: ["d1"],
      queen: ["e1"],
      pawn: Array(number_of_tile_per_row)
        .fill(null)
        .map((_, index) => `${alphabet.charAt(index)}2`),
    },
  };

  type Colours = keyof typeof board_piece_position;
  type Pieces = keyof (typeof board_piece_position)[Colours];

  return (
    <div className="game m-auto bg-base w-4/5 max-h-9/12 max-w-[75vh] aspect-square rounded-md overflow-hidden relative">
      <Board />
      {Object.keys(board_piece_position).map((colour) =>
        Object.keys(board_piece_position[colour as Colours]).map((piece) => {
          const size = (1 / number_of_tile_per_row) * 100;
          const piece_position =
            board_piece_position[colour as Colours][piece as Pieces];

          return piece_position.map((position) => (
            <div
              key={position}
              className={`${piece} ${colour} absolute top-0 left-0 aspect-square bg-center bg-no-repeat bg-size-[85%_85%]`}
              style={{
                width: `${size}%`,
                transform: `translate(${get_translate_values(position)})`,
                backgroundImage: `url("./src/assets/Piece=${capitalise_first_letter(piece)}, Side=${capitalise_first_letter(colour)}.svg")`,
              }}
            ></div>
          ));
        }),
      )}
    </div>
  );
}

function capitalise_first_letter(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function get_translate_values(position: string) {
  const x = position.charAt(0);
  const y = Number(position.charAt(1));

  const x_multiplier = alphabet.indexOf(x ?? 0);
  const y_multiplier = number_of_tile_per_row - (y ?? 8);

  return `${100 * x_multiplier}%, ${100 * y_multiplier}%`;
}
