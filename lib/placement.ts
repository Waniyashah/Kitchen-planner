import type { PlacedItem, Room } from "@/lib/planner-store"
import { getRoomEdgesMm, getRoomPolygonMm, pointInPolygonMm, type EdgeMm, type PointMm } from "@/lib/room-geometry"
import {
  getDefaultElevationMm,
  getItemHeightMm,
  getProductByRef,
  isWallMountedItem,
} from "@/lib/product-lookup"

/** Keeps furniture clear of the inside face of the 120 mm walls. */
export const ROOM_WALL_MARGIN_MM = 75

export interface Placement {
  x: number
  y: number
  rotation: number
}

export function isCabinetItem(item: PlacedItem): boolean {
  const product = getProductByRef(item.productRef)
  if (product && "category" in product) {
    return product.category === "base" || product.category === "wall" || product.category === "high"
  }
  return item.type.toLowerCase().includes("cabinet")
}

export function isWallCabinet(item: PlacedItem): boolean {
  const product = getProductByRef(item.productRef)
  if (product && "category" in product) return product.category === "wall"
  return item.type.toLowerCase().includes("wall cabinet")
}

export function getItemCenterMm(item: PlacedItem, x = item.x, y = item.y): PointMm {
  if (item.type === "wall-segment" || item.type === "separation-line") {
    const angle = (item.rotation * Math.PI) / 180
    return {
      x: x + (Math.cos(angle) * item.width) / 2,
      y: y + (Math.sin(angle) * item.width) / 2,
    }
  }
  return { x: x + item.width / 2, y: y + item.height / 2 }
}

/** Rotated footprint corners in room millimetres. */
export function getItemFootprintMm(item: PlacedItem, x = item.x, y = item.y): PointMm[] {
  const center = getItemCenterMm(item, x, y)
  const angle = (item.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const halfWidth = item.width / 2
  const halfDepth = item.height / 2
  return [
    [-halfWidth, -halfDepth],
    [halfWidth, -halfDepth],
    [halfWidth, halfDepth],
    [-halfWidth, halfDepth],
  ].map(([lx, ly]) => ({
    x: center.x + lx * cos - ly * sin,
    y: center.y + lx * sin + ly * cos,
  }))
}

export function getPolygonCentroidMm(points: PointMm[]): PointMm {
  let area = 0
  let x = 0
  let y = 0
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const cross = points[j].x * points[i].y - points[i].x * points[j].y
    area += cross
    x += (points[j].x + points[i].x) * cross
    y += (points[j].y + points[i].y) * cross
  }
  area *= 0.5
  if (Math.abs(area) < 1) {
    return points.reduce((sum, p) => ({ x: sum.x + p.x / points.length, y: sum.y + p.y / points.length }), { x: 0, y: 0 })
  }
  return { x: x / (6 * area), y: y / (6 * area) }
}

function distanceToSegment(point: PointMm, start: PointMm, end: PointMm): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSq = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSq))
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy))
}

function clearanceToRoomMm(point: PointMm, edges: EdgeMm[]): number {
  return edges.reduce((min, edge) => Math.min(min, distanceToSegment(point, edge.start, edge.end)), Number.POSITIVE_INFINITY)
}

function segmentsIntersect(a: PointMm, b: PointMm, c: PointMm, d: PointMm): boolean {
  const cross = (p: PointMm, q: PointMm, r: PointMm) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const d1 = cross(c, d, a)
  const d2 = cross(c, d, b)
  const d3 = cross(a, b, c)
  const d4 = cross(a, b, d)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

/** True when the whole rotated footprint sits inside the room and clear of the walls. */
export function isFootprintInsideRoom(
  room: Room,
  item: PlacedItem,
  margin = ROOM_WALL_MARGIN_MM,
  x = item.x,
  y = item.y,
): boolean {
  const polygon = getRoomPolygonMm(room)
  const edges = getRoomEdgesMm(polygon)
  const corners = getItemFootprintMm(item, x, y)

  if (!corners.every((corner) => pointInPolygonMm(corner, polygon))) return false
  if (!corners.every((corner) => clearanceToRoomMm(corner, edges) >= margin - 0.75)) return false

  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % corners.length]
    for (const edge of edges) {
      if (segmentsIntersect(a, b, edge.start, edge.end)) return false
    }
  }
  return true
}

/**
 * Moves an item towards the room centre until its whole footprint is inside.
 * Returns the adjusted top-left coordinates.
 */
export function clampItemToRoom(
  room: Room,
  item: PlacedItem,
  margin = ROOM_WALL_MARGIN_MM,
  desiredX = item.x,
  desiredY = item.y,
): { x: number; y: number } {
  if (isFootprintInsideRoom(room, item, margin, desiredX, desiredY)) {
    return { x: desiredX, y: desiredY }
  }

  const polygon = getRoomPolygonMm(room)
  const centroid = getPolygonCentroidMm(polygon)
  const desiredCenter = getItemCenterMm(item, desiredX, desiredY)
  let low = 0
  let high = 1
  let best = 0

  for (let i = 0; i < 28; i++) {
    const t = (low + high) / 2
    const centerX = centroid.x + (desiredCenter.x - centroid.x) * t
    const centerY = centroid.y + (desiredCenter.y - centroid.y) * t
    const x = centerX - item.width / 2
    const y = centerY - item.height / 2
    if (isFootprintInsideRoom(room, item, margin, x, y)) {
      low = t
      best = t
    } else {
      high = t
    }
  }

  const centerX = centroid.x + (desiredCenter.x - centroid.x) * best
  const centerY = centroid.y + (desiredCenter.y - centroid.y) * best
  return { x: centerX - item.width / 2, y: centerY - item.height / 2 }
}

/** Minimum clearance between two floor items, in millimetres. */
export const ITEM_CLEARANCE_MM = 20

/** Structural/opening items do not occupy floor space. */
function occupiesFloor(item: PlacedItem): boolean {
  if (item.type === "wall-segment" || item.type === "separation-line") return false
  const label = item.type.toLowerCase()
  return !label.includes("window") && !label.includes("door") && !label.includes("opening")
}

/**
 * Separating-axis test for two rotated item footprints, inflated by a small
 * clearance. Items whose vertical ranges do not overlap (e.g. a wall cabinet
 * above a base cabinet) are allowed to share the same footprint.
 */
export function footprintsOverlapMm(
  a: PlacedItem,
  b: PlacedItem,
  gap = ITEM_CLEARANCE_MM,
  ax = a.x,
  ay = a.y,
  bx = b.x,
  by = b.y,
): boolean {
  if (!verticalOverlap(a, b)) return false
  const polygonA = getItemFootprintMm(a, ax, ay)
  const polygonB = getItemFootprintMm(b, bx, by)

  for (const polygon of [polygonA, polygonB]) {
    for (let i = 0; i < polygon.length; i++) {
      const next = polygon[(i + 1) % polygon.length]
      const ux = next.x - polygon[i].x
      const uy = next.y - polygon[i].y
      const length = Math.hypot(ux, uy) || 1
      const axisX = ux / length
      const axisY = uy / length
      const aInterval = projectInterval(polygonA, polygonA[0], axisX, axisY)
      const bInterval = projectInterval(polygonB, polygonA[0], axisX, axisY)
      const separated =
        aInterval.end + gap <= bInterval.start || bInterval.end + gap <= aInterval.start
      if (separated) return false
    }
  }
  return true
}

/** True when a candidate position is inside the room and clear of other items. */
export function isPlacementFree(
  room: Room,
  item: PlacedItem,
  items: PlacedItem[],
  x = item.x,
  y = item.y,
): boolean {
  if (!isFootprintInsideRoom(room, item, ROOM_WALL_MARGIN_MM, x, y)) return false
  return !items.some(
    (other) =>
      other.id !== item.id &&
      occupiesFloor(other) &&
      footprintsOverlapMm(item, other, ITEM_CLEARANCE_MM, x, y),
  )
}

/**
 * Finds the closest position to the desired one where the item fits without
 * overlapping anything. Searches in small rings and falls back to the item's
 * current position when the room is full.
 */
export function resolveFreePlacement(
  room: Room,
  item: PlacedItem,
  items: PlacedItem[],
  desiredX: number,
  desiredY: number,
): Placement {
  // Sockets and switches always stay on a wall, sliding along it when dragged.
  if (isWallMountedItem(item)) {
    const mounted = getWallMountedPlacement(room, item, items, {
      x: desiredX + item.width / 2,
      y: desiredY + item.height / 2,
    })
    if (mounted) return mounted
  }

  const initial = clampItemToRoom(room, item, ROOM_WALL_MARGIN_MM, desiredX, desiredY)
  if (isPlacementFree(room, item, items, initial.x, initial.y)) {
    return { ...initial, rotation: item.rotation }
  }

  const centerX = desiredX + item.width / 2
  const centerY = desiredY + item.height / 2
  for (let radius = 50; radius <= 3200; radius += 50) {
    for (let angleIndex = 0; angleIndex < 16; angleIndex++) {
      const angle = (angleIndex / 16) * Math.PI * 2
      const candidateX = centerX + Math.cos(angle) * radius - item.width / 2
      const candidateY = centerY + Math.sin(angle) * radius - item.height / 2
      if (
        isFootprintInsideRoom(room, item, ROOM_WALL_MARGIN_MM, candidateX, candidateY) &&
        isPlacementFree(room, item, items, candidateX, candidateY)
      ) {
        return { x: candidateX, y: candidateY, rotation: item.rotation }
      }
    }
  }

  // No free slot found — keep the item where it was rather than stacking it.
  return { x: item.x, y: item.y, rotation: item.rotation }
}

/**
 * Separates items in a restored design that already overlap. Earlier items
 * keep their position; later ones are nudged to the closest free spot.
 */
export function separateOverlappingItems(room: Room, items: PlacedItem[]): PlacedItem[] {
  const separated: PlacedItem[] = []
  for (const item of items) {
    const position = resolveFreePlacement(room, item, separated, item.x, item.y)
    separated.push({ ...item, ...position })
  }
  return separated
}

/** Item rotation (2D degrees) that makes its front face the edge's inward normal. */
export function getRotationFacingNormal(nx: number, ny: number): number {
  const radians = Math.atan2(nx, ny)
  const degrees = (-radians * 180) / Math.PI
  return ((degrees % 360) + 360) % 360
}

function verticalOverlap(a: PlacedItem, b: PlacedItem): boolean {
  const aBottom = getDefaultElevationMm(a)
  const aTop = aBottom + getItemHeightMm(a)
  const bBottom = getDefaultElevationMm(b)
  const bTop = bBottom + getItemHeightMm(b)
  return aBottom < bTop - 10 && bBottom < aTop - 10
}

function projectInterval(corners: PointMm[], origin: PointMm, ux: number, uy: number): { start: number; end: number } {
  const values = corners.map((corner) => (corner.x - origin.x) * ux + (corner.y - origin.y) * uy)
  return { start: Math.min(...values), end: Math.max(...values) }
}

/**
 * Places a cabinet flush against the best fitting wall, sliding it into the
 * first free slot so repeated adds line up instead of stacking.
 */
export function getWallSnappedPlacement(room: Room, item: PlacedItem, items: PlacedItem[], preferredEdgeIndex?: number): Placement {
  const polygon = getRoomPolygonMm(room)
  const edges = getRoomEdgesMm(polygon)
  const margin = ROOM_WALL_MARGIN_MM
  const gap = 20

  const ordered = [...edges].sort((a, b) => b.length - a.length)
  const preferred = preferredEdgeIndex !== undefined ? edges[preferredEdgeIndex] : undefined
  const candidates = preferred ? [preferred, ...ordered.filter((edge) => edge !== preferred)] : ordered

  for (const edge of candidates) {
    if (edge.length < item.width + margin * 2) continue
    const rotation = getRotationFacingNormal(edge.nx, edge.ny)
    const ux = (edge.end.x - edge.start.x) / edge.length
    const uy = (edge.end.y - edge.start.y) / edge.length

    const occupied = items
      .filter((candidate) => candidate.id !== item.id)
      .filter((candidate) => candidate.type !== "wall-segment" && candidate.type !== "separation-line")
      .filter((candidate) => verticalOverlap(candidate, item))
      .map((candidate) => projectInterval(getItemFootprintMm(candidate), edge.start, ux, uy))
      .filter((interval) => interval.end > 0 && interval.start < edge.length)
      .sort((a, b) => a.start - b.start)

    let cursor = margin
    let along: number | null = null
    for (const interval of occupied) {
      if (interval.start - cursor >= item.width + gap) {
        along = cursor + item.width / 2
        break
      }
      cursor = Math.max(cursor, interval.end + gap)
    }
    if (along === null && edge.length - margin - cursor >= item.width) {
      along = cursor + item.width / 2
    }
    if (along === null) continue

    const centerX = edge.start.x + ux * along + edge.nx * (item.height / 2 + margin)
    const centerY = edge.start.y + uy * along + edge.ny * (item.height / 2 + margin)
    return {
      x: centerX - item.width / 2,
      y: centerY - item.height / 2,
      rotation,
    }
  }

  // Fallback: keep the item in the middle of the room.
  const centroid = getPolygonCentroidMm(polygon)
  const x = centroid.x - item.width / 2
  const y = centroid.y - item.height / 2
  const clamped = resolveFreePlacement(room, item, items, x, y)
  return { ...clamped, rotation: 0 }
}

/** Placement for a product dragged or added: cabinets hug the nearest wall. */
export function getPlacementForItem(room: Room, item: PlacedItem, items: PlacedItem[], dropPoint?: PointMm): Placement {
  if (isWallMountedItem(item)) {
    const polygon = getRoomPolygonMm(room)
    const centroid = getPolygonCentroidMm(polygon)
    const mounted = getWallMountedPlacement(room, item, items, dropPoint ?? centroid)
    if (mounted) return mounted
  }

  if (isCabinetItem(item)) {
    if (dropPoint) {
      const placement = getDropOnWallPlacement(room, item, items, dropPoint)
      if (placement) return placement
    }
    return getWallSnappedPlacement(room, item, items)
  }

  const polygon = getRoomPolygonMm(room)
  const centroid = getPolygonCentroidMm(polygon)
  const center = dropPoint ?? centroid
  const clamped = resolveFreePlacement(room, item, items, center.x - item.width / 2, center.y - item.height / 2)
  return { ...clamped, rotation: item.rotation }
}

/**
 * Wall-mounted switches and sockets: snap to the nearest wall, face into the
 * room and slide along the wall to the first free slot.
 */
export function getWallMountedPlacement(
  room: Room,
  item: PlacedItem,
  items: PlacedItem[],
  point: PointMm,
): Placement | null {
  const polygon = getRoomPolygonMm(room)
  const edges = getRoomEdgesMm(polygon)
  let nearest: { edge: EdgeMm; distance: number } | null = null
  for (const edge of edges) {
    const distance = distanceToSegment(point, edge.start, edge.end)
    if (!nearest || distance < nearest.distance) nearest = { edge, distance }
  }
  if (!nearest) return null

  const edge = nearest.edge
  const ux = (edge.end.x - edge.start.x) / edge.length
  const uy = (edge.end.y - edge.start.y) / edge.length
  const rotation = getRotationFacingNormal(edge.nx, edge.ny)
  const candidate = { ...item, rotation }
  const offset = ROOM_WALL_MARGIN_MM + item.height / 2
  const minAlong = 20 + item.width / 2
  const maxAlong = edge.length - 20 - item.width / 2
  if (maxAlong < minAlong) return null

  const projected = (point.x - edge.start.x) * ux + (point.y - edge.start.y) * uy
  const defaultAlong = Math.max(minAlong, Math.min(maxAlong, projected))
  const placeAt = (along: number): Placement | null => {
    const centerX = edge.start.x + ux * along + edge.nx * offset
    const centerY = edge.start.y + uy * along + edge.ny * offset
    const x = centerX - item.width / 2
    const y = centerY - item.height / 2
    return isPlacementFree(room, candidate, items, x, y) ? { x, y, rotation } : null
  }

  const exact = placeAt(defaultAlong)
  if (exact) return exact
  for (let step = 50; step <= edge.length; step += 50) {
    for (const direction of [1, -1]) {
      const along = defaultAlong + direction * step
      if (along < minAlong || along > maxAlong) continue
      const free = placeAt(along)
      if (free) return free
    }
  }
  return null
}

/** Snaps a dropped cabinet to the wall nearest the pointer, sliding past items already there. */
export function getDropOnWallPlacement(
  room: Room,
  item: PlacedItem,
  items: PlacedItem[],
  point: PointMm,
): Placement | null {
  const polygon = getRoomPolygonMm(room)
  const edges = getRoomEdgesMm(polygon)
  const margin = ROOM_WALL_MARGIN_MM

  let nearest: { edge: EdgeMm; distance: number } | null = null
  for (const edge of edges) {
    const distance = distanceToSegment(point, edge.start, edge.end)
    if (!nearest || distance < nearest.distance) nearest = { edge, distance }
  }
  if (!nearest) return null

  const edge = nearest.edge
  if (edge.length < item.width + margin * 2) return null
  const ux = (edge.end.x - edge.start.x) / edge.length
  const uy = (edge.end.y - edge.start.y) / edge.length
  const projected = (point.x - edge.start.x) * ux + (point.y - edge.start.y) * uy
  const defaultAlong = Math.max(margin + item.width / 2, Math.min(edge.length - margin - item.width / 2, projected))
  const rotation = getRotationFacingNormal(edge.nx, edge.ny)
  const positionAt = (along: number) => {
    const centerX = edge.start.x + ux * along + edge.nx * (item.height / 2 + margin)
    const centerY = edge.start.y + uy * along + edge.ny * (item.height / 2 + margin)
    const candidate = { ...item, rotation }
    const clamped = clampItemToRoom(room, candidate, margin, centerX - item.width / 2, centerY - item.height / 2)
    return isPlacementFree(room, candidate, items, clamped.x, clamped.y) ? clamped : null
  }

  const exact = positionAt(defaultAlong)
  if (exact) return { ...exact, rotation }

  // The wall slot is taken — slide left/right along the wall to the first free
  // slot instead of stacking the cabinet on top of the existing one.
  for (let step = 50; step <= edge.length; step += 50) {
    for (const direction of [1, -1]) {
      const along = defaultAlong + direction * step
      if (along < margin + item.width / 2 || along > edge.length - margin - item.width / 2) continue
      const free = positionAt(along)
      if (free) return { ...free, rotation }
    }
  }
  return null
}
