// Place a diagram mark in the widest unoccupied sector of the screen.
// Both renderers use projected bond directions, never inferred orbital positions.
export function freeDirection(occupied: number[]) {
  const turn = Math.PI * 2
  const angles = occupied.map((t) => (t + turn) % turn).sort((a, b) => a - b)
  let widest = 0,
    direction = -Math.PI / 2
  for (const [i, start] of angles.entries()) {
    const span = (angles[i + 1] ?? angles[0] + turn) - start
    if (span > widest) {
      widest = span
      direction = start + span / 2
    }
  }
  occupied.push(direction)
  return direction
}

export function lonePairDots(
  count: number,
  radius: number,
  occupied: number[],
  dot: (dx: number, dy: number) => void,
) {
  for (let n = 0; n < count; n++) {
    const angle = freeDirection(occupied)
    const c = Math.cos(angle),
      s = Math.sin(angle)
    for (const offset of [-2.5, 2.5])
      dot((radius + 6) * c - offset * s, (radius + 6) * s + offset * c)
  }
}
