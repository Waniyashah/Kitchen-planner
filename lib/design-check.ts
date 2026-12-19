import type { PlacedItem, Room } from "@/lib/planner-store"
import { getDefaultElevationMm, getItemHeightMm, isOpeningItem } from "@/lib/product-lookup"
import { getItemFootprintMm, isCabinetItem, isFootprintInsideRoom, ROOM_WALL_MARGIN_MM } from "@/lib/placement"
import { getProductByRef } from "@/lib/product-lookup"
import { getRoomEdgesMm, getRoomPolygonMm, type PointMm } from "@/lib/room-geometry"

export type DesignWarningKind = "outside" | "wall" | "collision" | "installation"

export interface DesignWarning {
  id: string
  kind: DesignWarningKind
  title: string
  detail: string
  itemIds: string[]
}

function isFurniture(item: PlacedItem): boolean {
  return item.type !== "wall-segment" && item.type !== "separation-line" && !isOpeningItem(item)
}

function distanceToSegment(point: PointMm, start: PointMm, end: PointMm): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSq = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSq))
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy))
}

function projectionRange(points: PointMm[], axis: PointMm): { min: number; max: number } {
  const values = points.map((point) => point.x * axis.x + point.y * axis.y)
  return { min: Math.min(...values), max: Math.max(...values) }
}

/** Separating-axis test for two rotated rectangles. */
function footprintOverlap(a: PlacedItem, b: PlacedItem, toleranceMm = 25): boolean {
  const aCorners = getItemFootprintMm(a)
  const bCorners = getItemFootprintMm(b)
  const axes: PointMm[] = []

  for (const corners of [aCorners, bCorners]) {
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i]
      const q = corners[(i + 1) % corners.length]
      const dx = q.x - p.x
      const dy = q.y - p.y
      const length = Math.hypot(dx, dy) || 1
      axes.push({ x: -dy / length, y: dx / length })
    }
  }

  for (const axis of axes) {
    const aRange = projectionRange(aCorners, axis)
    const bRange = projectionRange(bCorners, axis)
    const overlap = Math.min(aRange.max, bRange.max) - Math.max(aRange.min, bRange.min)
    if (overlap <= toleranceMm) return false
  }
  return true
}

function elevationsOverlap(a: PlacedItem, b: PlacedItem): boolean {
  const aBottom = getDefaultElevationMm(a)
  const aTop = aBottom + getItemHeightMm(a)
  const bBottom = getDefaultElevationMm(b)
  const bTop = bBottom + getItemHeightMm(b)
  return aBottom < bTop - 10 && bBottom < aTop - 10
}

export function checkDesign(room: Room | null, items: PlacedItem[]): DesignWarning[] {
  if (!room) return []
  const warnings: DesignWarning[] = []
  const furniture = items.filter(isFurniture)
  const polygon = getRoomPolygonMm(room)
  const edges = getRoomEdgesMm(polygon)

  for (const item of furniture) {
    if (!isFootprintInsideRoom(room, item, ROOM_WALL_MARGIN_MM)) {
      warnings.push({
        id: `outside-${item.id}`,
        kind: "outside",
        title: `${item.type} is outside the room`,
        detail: "Move it fully inside the walls so the plan stays buildable.",
        itemIds: [item.id],
      })
      continue
    }

    if (isCabinetItem(item)) {
      const corners = getItemFootprintMm(item)
      const nearestWall = corners.reduce(
        (min, corner) =>
          Math.min(
            min,
            edges.reduce((edgeMin, edge) => Math.min(edgeMin, distanceToSegment(corner, edge.start, edge.end)), Number.POSITIVE_INFINITY),
          ),
        Number.POSITIVE_INFINITY,
      )
      if (nearestWall > ROOM_WALL_MARGIN_MM + 240) {
        warnings.push({
          id: `wall-${item.id}`,
          kind: "wall",
          title: `${item.type} is not against a wall`,
          detail: "Cabinets should sit flush to a wall. Drag it until it touches.",
          itemIds: [item.id],
        })
      }
    }
  }

  for (let i = 0; i < furniture.length; i++) {
    for (let j = i + 1; j < furniture.length; j++) {
      const a = furniture[i]
      const b = furniture[j]
      if (!elevationsOverlap(a, b)) continue
      if (!footprintOverlap(a, b)) continue
      warnings.push({
        id: `collision-${a.id}-${b.id}`,
        kind: "collision",
        title: `${a.type} overlaps ${b.type}`,
        detail: "Move one of them so they no longer collide.",
        itemIds: [a.id, b.id],
      })
    }
  }

  // Installation rules: built-in appliances should sit inside a compatible cabinet.
  for (const item of furniture) {
    const product = getProductByRef(item.productRef)
    if (!product || product.category !== "integrated") continue
    const label = `${product.name} ${product.subcategory}`.toLowerCase()
    if (!label.includes("oven") && !label.includes("microwave") && !label.includes("hob") && !label.includes("dishwasher")) {
      continue
    }
    const supported = furniture.some(
      (other) =>
        other.id !== item.id &&
        isCabinetItem(other) &&
        footprintOverlap(other, item, 0) &&
        elevationsOverlap(other, item),
    )
    if (!supported) {
      warnings.push({
        id: `installation-${item.id}`,
        kind: "installation",
        title: `${product.name} needs a cabinet`,
        detail: "Built-in appliances must be installed in a matching cabinet so the worktop and fronts line up.",
        itemIds: [item.id],
      })
    }
  }

  return warnings
}
