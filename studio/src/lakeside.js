import * as T from "three";

// Metric modules. The deck is a separate collider from its ornamental piles.
export function lakeside(kind, { add, block, tube, steel, wood, glow }) {
  if (kind === "Pier") {
    for (let i = 0; i < 32; i++)
      block(2.42, 0.15, 0.244, 0, 0.075, (i - 15.5) * 0.25, wood);
    for (let side of [-1, 1])
      block(0.12, 0.25, 8, 1.05 * side, -0.084, 0, steel);
    return;
  }
  if (kind === "Mooring") {
    tube(0.11, 0.175, 3.8, 0, -1.46, 0, wood);
    for (let y of [0.12, 0.34]) tube(0.13, 0.13, 0.06, 0, y, 0, steel);
    return;
  }
  const roof = 0x353c42,
    trim = 0x432d20;
  block(6, 0.34, 7, 0, 0.04, 0, trim);
  for (let x of [-2.7, 0, 2.7])
    for (let z of [-3, 0, 3]) tube(0.17, 0.19, 4, x, -2, z, wood);
  // Overlapping timber siding, corner posts and recessed panes.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const y = 0.27 + i * 0.17;
      block(0.16, 0.18, 6.95, side * 2.91, y, 0, wood);
      block(5.89, 0.18, 0.14, 0, y, side * 3.42, wood);
    }
    for (let z of [-3.46, 3.46])
      block(0.24, 3.36, 0.22, 2.92 * side, 1.68, z, trim);
    for (const z of [-1.85, 1.35]) {
      block(0.11, 1.55, 1.9, side * 3.02, 1.78, z, trim);
      for (let i of [-1, 1])
        for (let j of [-1, 1])
          block(
            0.04,
            0.64,
            0.82,
            side * 3.09,
            1.78 + i * 0.35,
            z + j * 0.45,
            glow,
          );
    }
    for (let i = 0; i < 14; i++) {
      const width = 5.8 - i * 0.4;
      block(width, 0.21, 0.14, 0, 3.29 + i * 0.2, side * 3.42, wood);
      if (width > 0.7)
        block(width - 0.6, 0.18, 0.04, 0, 3.29 + i * 0.2, side * 3.52, glow);
    }
    for (const x of [-1.73, 1.73]) {
      block(1.83, 2.13, 0.14, x, 1.86, side * 3.53, trim);
      for (let i of [-1, 1])
        for (let j of [-1, 1])
          block(
            0.79,
            0.94,
            0.06,
            x + i * 0.43,
            1.86 + j * 0.5,
            side * 3.63,
            glow,
          );
      block(2, 0.095, 0.34, x, 0.79, side * 3.65, trim);
    }
    block(1.23, 2.66, 0.13, 0, 1.51, side * 3.55, trim);
    block(0.76, 0.8, 0.07, 0, 2, side * 3.66, glow);
    for (let i = 0; i < 25; i++) {
      const z = (i - 12) * 0.334;
      add(
        new T.BoxGeometry(5, 0.155, 0.331),
        roof,
        side * 1.72,
        4.44,
        z,
        0,
        0,
        -side * 0.785398,
      );
      add(
        new T.BoxGeometry(5.01, 0.2, 0.024),
        steel,
        side * 1.72,
        4.45,
        z - 0.16,
        0,
        0,
        -side * 0.785398,
      );
    }
    for (let z of [-4.2, 4.2])
      add(
        new T.BoxGeometry(5.1, 0.24, 0.16),
        trim,
        side * 1.72,
        4.43,
        z,
        0,
        0,
        -side * 0.785398,
      );
  }
  block(0.24, 0.22, 8.62, 0, 6.19, 0, steel);
  tube(0.18, 0.18, 2.5, -1.61, 5.12, -1.4, steel);
  tube(0.3, 0.24, 0.17, -1.61, 6.44, -1.4, steel);
}
