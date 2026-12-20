/** The middle of the world and its two free corners, once everything is built. */

/** The chessboard. White sits in the south, on the side of the camera. */
export const BOARD = { x: 0, z: 3, cell: 1.5 };

/** The middle of a square, counted from a1. */
export const squareX = (i: number) => BOARD.x + ((i % 8) - 3.5) * BOARD.cell;
export const squareZ = (i: number) => BOARD.z + (3.5 - (i >> 3)) * BOARD.cell;

/** The football pitch, in the corner between the Data Science Lab and the Robotics Bay. */
export const PITCH = { x: -46, z: -37, halfX: 14, halfZ: 9, goal: 3.5, height: 2.6 };

/** The signature, in the corner between the Robotics Bay and the Product Studio. */
export const TITLE = { x: 47, z: -39, halfX: 19, halfZ: 18 };
