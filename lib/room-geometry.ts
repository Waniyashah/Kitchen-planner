import type { Room } from "@/lib/planner-store"

export interface PointMm {
  x: number
  y: number
}

/**
 * Room outline in millimetres, using the same coordinate convention as the
 * 2D planner (x right, y down, origin at the room's top-left corner).
 * The 3D scene maps this to (x, z) so the two views stay in sync.
 */
export function getRoomPolygonMm(room: Room): PointMm[] {
  const { width: w, height: h, shape } = room

  switch (shape) {
    case "l-shape": {
      const cutWidth = room.params?.cutWidth ?? w * (20 / 70)
      const cutHeight = room.params?.cutHeight ?? h * (20 / 70)
      return [
        { x: 0, y: 0 },
        { x: w - cutWidth, y: 0 },
        { x: w - cutWidth, y: cutHeight },
        { x: w, y: cutHeight },
        { x: w, y: h },
        { x: 0, y: h },
      ]
    }
    case "u-shape":
      return [
        { x: 0, y: 0 },
        { x: w * 0.85, y: 0 },
        { x: w, y: h * 0.15 },
        { x: w, y: h },
        { x: 0, y: h },
      ]
    case "custom":
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h * (35 / 90) },
        { x: w * (55 / 90), y: h * (35 / 90) },
        { x: w * (55 / 90), y: h },
        { x: 0, y: h },
      ]
    case "square":
    case "rectangle":
    case "open-l":
    default:
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: 0, y: h },
      ]
  }
}

export interface EdgeMm {
  start: PointMm
  end: PointMm
  index: number
  length: number
  nx: number
  ny: number
}

export function getRoomEdgesMm(points: PointMm[]): EdgeMm[] {
  return points.map((start, index) => {
    const end = points[(index + 1) % points.length]
    const dx = end.x - start.x
    const dy = end.y - start.y
    const length = Math.hypot(dx, dy) || 1
    // Inward normal for a clockwise polygon in canvas coordinates.
    return { start, end, index, length, nx: -dy / length, ny: dx / length }
  })
}

export interface SlopedCeilingSpec {
  wallId: string
  a: number
  b: number
}

/**
 * Resolve the wall edge a sloped ceiling is attached to. Wall ids are the edge
 * index (`"0"`, `"1"`, …) and a few legacy names are accepted as a fallback.
 */
export function resolveSlopeEdge(edges: EdgeMm[], wallId: string): EdgeMm | undefined {
  const byIndex = edges.find((edge) => String(edge.index) === String(wallId))
  if (byIndex) return byIndex
  const named: Record<string, number> = { top: 0, right: 1, bottom: 2, left: 3 }
  const index = named[wallId.toLowerCase()]
  return index === undefined ? undefined : edges.find((edge) => edge.index === index) ?? edges[index % edges.length]
}

/** Signed distance (mm) from a wall edge, positive towards the inside of the room. */
export function slopeDistanceMm(edge: EdgeMm, point: PointMm): number {
  return (point.x - edge.start.x) * edge.nx + (point.y - edge.start.y) * edge.ny
}

/**
 * Height (mm) of the ceiling/wall top above a point. A sloped ceiling starts at
 * the knee-wall height `a` along its wall and rises linearly to the full
 * ceiling height at distance `b` from the wall.
 */
export function slopedCeilingHeightAtMm(
  point: PointMm,
  edges: EdgeMm[],
  slopedCeilings: SlopedCeilingSpec[],
  ceilingHeight: number,
): number {
  let height = ceilingHeight
  for (const ceiling of slopedCeilings) {
    const edge = resolveSlopeEdge(edges, ceiling.wallId)
    if (!edge) continue
    const a = Math.max(0, Math.min(ceilingHeight, Number(ceiling.a) || 0))
    const b = Math.max(1, Number(ceiling.b) || 1)
    const t = Math.max(0, Math.min(1, slopeDistanceMm(edge, point) / b))
    height = Math.min(height, a + t * (ceilingHeight - a))
  }
  return height
}

export interface WallTopPoint {
  t: number
  height: number
}

/**
 * Top profile of a wall edge with sloped ceilings taken into account. Returns
 * the breakpoints (parameter t along the edge) and the ceiling height there so
 * the wall can be built up to the roof line instead of full ceiling height.
 */
export function wallTopProfileMm(
  edge: EdgeMm,
  edges: EdgeMm[],
  slopedCeilings: SlopedCeilingSpec[],
  ceilingHeight: number,
  inwardOffsetMm = 0,
): WallTopPoint[] {
  const ts = new Set<number>([0, 1])
  for (const ceiling of slopedCeilings) {
    const slopeEdge = resolveSlopeEdge(edges, ceiling.wallId)
    if (!slopeEdge) continue
    const b = Math.max(1, Number(ceiling.b) || 1)
    const d0 = slopeDistanceMm(slopeEdge, edge.start)
    const d1 = slopeDistanceMm(slopeEdge, edge.end)
    const delta = d1 - d0
    if (Math.abs(delta) < 1e-6) continue
    // Kinks appear where the slope is at the wall (distance 0) and where it
    // reaches full ceiling height (distance b).
    for (const target of [0, b]) {
      const t = (target - d0) / delta
      if (t > 1e-4 && t < 1 - 1e-4) ts.add(t)
    }
  }
  const dx = edge.end.x - edge.start.x
  const dy = edge.end.y - edge.start.y
  return [...ts]
    .sort((a, b) => a - b)
    .map((t) => {
      const point = {
        x: edge.start.x + dx * t + edge.nx * inwardOffsetMm,
        y: edge.start.y + dy * t + edge.ny * inwardOffsetMm,
      }
      return { t, height: slopedCeilingHeightAtMm(point, edges, slopedCeilings, ceilingHeight) }
    })
}

/** Clip a polygon against the half-plane `signed(point) <= 0` (Sutherland–Hodgman). */
export function clipPolygonHalfPlane(polygon: PointMm[], signed: (point: PointMm) => number): PointMm[] {
  const result: PointMm[] = []
  for (let i = 0; i < polygon.length; i++) {
    const current = polygon[i]
    const previous = polygon[(i + polygon.length - 1) % polygon.length]
    const dc = signed(current)
    const dp = signed(previous)
    const currentInside = dc <= 1e-6
    const previousInside = dp <= 1e-6
    if (currentInside !== previousInside) {
      const denom = dp - dc
      const u = Math.abs(denom) < 1e-9 ? 0 : dp / denom
      result.push({
        x: previous.x + (current.x - previous.x) * u,
        y: previous.y + (current.y - previous.y) * u,
      })
    }
    if (currentInside) result.push(current)
  }
  return result
}

/**
 * Floor-plan footprint of a sloped ceiling: the strip of the room between its
 * wall and the offset line `b` mm inside the room.
 */
export function slopeStripPolygonMm(
  polygon: PointMm[],
  edges: EdgeMm[],
  wallId: string,
  widthMm: number,
): PointMm[] {
  const edge = resolveSlopeEdge(edges, wallId)
  if (!edge) return []
  const width = Math.max(1, widthMm)
  return clipPolygonHalfPlane(polygon, (point) => slopeDistanceMm(edge, point) - width)
}

export function pointInPolygonMm(point: PointMm, points: PointMm[]): boolean {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]
    const b = points[j]
    const intersects = a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    if (intersects) inside = !inside
  }
  return inside
}

export function snap(value: number, step = 50): number {
  return Math.round(value / step) * step
}
