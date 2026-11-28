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
