import {
  Bishop,
  King,
  Knight,
  Pawn,
  Queen,
  Rook,
} from "./components/game-pieces";

const base = {
  alphabet: "abcdefghijklmnopqrstuvwxyz",
  number_of_tile_per_row: 8,
};

export const CONSTANTS = Object.freeze({
  ...base,
  piece_size: (1 / base.number_of_tile_per_row) * 100,
});

export default CONSTANTS;

export const piece_match = {
  pawn: Pawn,
  rook: Rook,
  knight: Knight,
  bishop: Bishop,
  queen: Queen,
  king: King,
};
