// Points sit in the middle of equal columns, in a 100 x 100 box with y pointing down.
export function chartPoints(counts, max) {
  return counts.map((count, i) => ({ x: ((i + 0.5) / counts.length) * 100, y: 100 - (count / max) * 100 }))
}

export const linePath = (points) => points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')

export const areaPath = (points) => `${linePath(points)}L${points.at(-1).x} 100L${points[0].x} 100Z`
