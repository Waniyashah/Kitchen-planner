"use client"

import type React from "react"

import dynamic from "next/dynamic"
import { useRef, useEffect, useState } from "react"
import { usePlannerStore, type PlacedItem } from "@/lib/planner-store"
import { Button } from "@/components/ui/button"
import { Trash2 } from 'lucide-react'
import { ViewControls } from "./view-controls"
import WallCursor from "./WallCursor"
import AddWallModal from "./add-wall-modal"
import AreaSeparationModal from "./area-separation-modal"
import SlopedCeilingModal from "./sloped-ceiling-modal"
import { ROOM_WALL_MARGIN_MM, clampItemToRoom, getPlacementForItem, getItemCenterMm } from "@/lib/placement"
import { getProductByRef, isOpeningItem } from "@/lib/product-lookup"
import { getRoomEdgesMm, slopeStripPolygonMm, type PointMm } from "@/lib/room-geometry"

const PlannerScene3D = dynamic(() => import("./planner-scene-3d"), { ssr: false })

/**
 * Draw sloped-ceiling bands in the floor plan. Each band covers the strip
 * between the wall and the offset line `b`, with an architectural diagonal
 * hatch and a small label so the slope reads clearly as in IKEA's planner.
 */
function drawSlopedCeilings2D(
  ctx: CanvasRenderingContext2D,
  vertices: Array<{ x: number; y: number }>,
  scale: number,
  slopedCeilings: Array<{ id?: string; wallId: string; a: number; b: number }>,
  previewWallId: string | null,
) {
  if (vertices.length < 3 || scale <= 0) return

  // Work in millimetres relative to the first vertex so the shared room
  // geometry helpers can be reused, then map the result back to pixels.
  const origin = vertices[0]
  const polygonMm: PointMm[] = vertices.map((vertex) => ({
    x: (vertex.x - origin.x) / scale,
    y: (vertex.y - origin.y) / scale,
  }))
  const edges = getRoomEdgesMm(polygonMm)
  const toPx = (point: PointMm) => ({
    x: origin.x + point.x * scale,
    y: origin.y + point.y * scale,
  })

  const regions: Array<{ wallId: string; a: number; b: number; preview?: boolean }> = slopedCeilings.map(
    (ceiling) => ({ wallId: ceiling.wallId, a: ceiling.a, b: ceiling.b }),
  )
  if (
    previewWallId !== null &&
    !regions.some((region) => String(region.wallId) === String(previewWallId))
  ) {
    regions.push({ wallId: previewWallId, a: 1300, b: 1400, preview: true })
  }

  for (const region of regions) {
    const stripMm = slopeStripPolygonMm(polygonMm, edges, region.wallId, region.b)
    if (stripMm.length < 3) continue
    const strip = stripMm.map(toPx)

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(strip[0].x, strip[0].y)
    for (let i = 1; i < strip.length; i++) ctx.lineTo(strip[i].x, strip[i].y)
    ctx.closePath()

    ctx.fillStyle = region.preview ? "rgba(0, 88, 163, 0.06)" : "rgba(0, 88, 163, 0.10)"
    ctx.fill()

    // Diagonal hatch, clipped to the slope strip.
    ctx.save()
    ctx.clip()
    const xs = strip.map((point) => point.x)
    const ys = strip.map((point) => point.y)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const height = maxY - minY
    const span = maxX - minX + height
    ctx.strokeStyle = "rgba(0, 88, 163, 0.22)"
    ctx.lineWidth = 1
    for (let offset = -height; offset < span; offset += 10) {
      ctx.beginPath()
      ctx.moveTo(minX + offset, maxY)
      ctx.lineTo(minX + offset + height, minY)
      ctx.stroke()
    }
    ctx.restore()

    // save/restore does not restore the current path, so rebuild the strip
    // path here — otherwise stroke() would draw the last hatch line across
    // the whole canvas.
    ctx.beginPath()
    ctx.moveTo(strip[0].x, strip[0].y)
    for (let i = 1; i < strip.length; i++) ctx.lineTo(strip[i].x, strip[i].y)
    ctx.closePath()
    ctx.strokeStyle = "#0058a3"
    ctx.lineWidth = 1.5
    if (region.preview) ctx.setLineDash([6, 4])
    ctx.stroke()
    ctx.setLineDash([])

    const cx = xs.reduce((sum, value) => sum + value, 0) / xs.length
    const cy = ys.reduce((sum, value) => sum + value, 0) / ys.length
    const label = region.preview
      ? `Sloped ceiling · B ${Math.round(region.b)} mm`
      : `Sloped ceiling · A ${Math.round(region.a)} mm`
    ctx.font = "600 11px sans-serif"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    const labelWidth = ctx.measureText(label).width
    ctx.fillStyle = "rgba(255, 255, 255, 0.86)"
    ctx.fillRect(cx - labelWidth / 2 - 5, cy - 9, labelWidth + 10, 18)
    ctx.fillStyle = region.preview ? "#484848" : "#0058a3"
    ctx.fillText(label, cx, cy)
    ctx.restore()
  }
}

type PolygonEdge = {
  start: { x: number; y: number }
  end: { x: number; y: number }
  index: number
}

type RoomInteraction =
  | "none"
  | "drag"
  | "resize-edge"
  | "resize-corner"
  | "resize-top"
  | "resize-bottom"
  | "resize-left"
  | "resize-right"
  | "resize-top-left"
  | "resize-top-right"
  | "resize-bottom-left"
  | "resize-bottom-right"

type ItemInteraction =
  | "none"
  | "drag"
  | "rotate"
  | "resize-n"
  | "resize-s"
  | "resize-e"
  | "resize-w"
  | "resize-ne"
  | "resize-nw"
  | "resize-se"
  | "resize-sw"

/**
 * Draws a top-down 2D symbol for a catalog product, matching the flat shaded
 * appliance symbols used by IKEA's floor view instead of a pasted product photo.
 */
function drawFloorSymbol(
  ctx: CanvasRenderingContext2D,
  product: { name: string; subcategory: string; category: string } | undefined,
  item: PlacedItem,
  w: number,
  h: number,
) {
  const x = -w / 2
  const y = -h / 2
  const name = (product?.name ?? item.type).toLowerCase()
  const sub = (product?.subcategory ?? "").toLowerCase()
  const category = (product?.category ?? "").toLowerCase()
  const inset = Math.max(1.5, Math.min(w, h) * 0.08)
  const iw = w - inset * 2
  const ih = h - inset * 2

  // Base: soft diagonal shading, like the IKEA floor symbols.
  const gradient = ctx.createLinearGradient(x, y, x + w, y + h)
  gradient.addColorStop(0, "#f4f4f4")
  gradient.addColorStop(0.55, "#dedede")
  gradient.addColorStop(1, "#bfbfbf")
  ctx.fillStyle = gradient
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = "#7d7d7d"
  ctx.lineWidth = 1
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)

  const drawInner = (fill: string, stroke = "#8a8a8a") => {
    ctx.fillStyle = fill
    ctx.fillRect(x + inset, y + inset, iw, ih)
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.strokeRect(x + inset + 0.5, y + inset + 0.5, iw - 1, ih - 1)
  }

  // Front/back distinction: a soft shaded strip at the back and a doubled,
  // darker front edge where doors and handles face the room.
  ctx.fillStyle = "rgba(0, 0, 0, 0.05)"
  ctx.fillRect(x + inset, y + inset, iw, Math.max(1.5, ih * 0.12))
  const drawFrontEdge = () => {
    ctx.strokeStyle = "#8a8a8a"
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x + inset, y + h - inset)
    ctx.lineTo(x + w - inset, y + h - inset)
    ctx.stroke()
    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + inset, y + h - inset - 2)
    ctx.lineTo(x + w - inset, y + h - inset - 2)
    ctx.stroke()
  }

  const isHob = name.includes("cooktop") || name.includes("hob") || sub.includes("hob")
  const isFridge = name.includes("fridge") || name.includes("freezer") || sub.includes("fridge") || sub.includes("freezer")
  const isSink = name.includes("sink") || sub.includes("sink")
  const isOven = name.includes("oven") || name.includes("microwave") || sub.includes("oven")
  const isDishwasher = name.includes("dishwasher") || name.includes("washer") || sub.includes("dishwasher")
  const isTable = category === "tables" || category === "bar" || name.includes("table") || sub.includes("table")
  const isChair = name.includes("chair") || sub.includes("chair")
  const isStool = name.includes("stool") || sub.includes("stool")
  const isBin = name.includes("bin") || name.includes("waste") || sub.includes("bin")
  const isShelf = name.includes("shel") || sub.includes("shel")
  const isCabinet = category === "base" || category === "wall" || category === "high"

  if (isHob) {
    // Dark glass hob with four burners and inner rings.
    drawInner("#4a4e50", "#2f3234")
    ctx.strokeStyle = "#a9b0b3"
    ctx.lineWidth = Math.max(1, Math.min(iw, ih) * 0.035)
    const bx = x + inset
    const by = y + inset
    ctx.beginPath()
    for (const cx of [0.27, 0.73]) {
      for (const cy of [0.28, 0.72]) {
        const r = Math.min(iw, ih) * 0.15
        ctx.moveTo(bx + iw * cx + r, by + ih * cy)
        ctx.arc(bx + iw * cx, by + ih * cy, r, 0, Math.PI * 2)
      }
    }
    ctx.stroke()
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)"
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const cx of [0.27, 0.73]) {
      for (const cy of [0.28, 0.72]) {
        const r = Math.min(iw, ih) * 0.06
        ctx.moveTo(bx + iw * cx + r, by + ih * cy)
        ctx.arc(bx + iw * cx, by + ih * cy, r, 0, Math.PI * 2)
      }
    }
    ctx.stroke()
    drawFrontEdge()
  } else if (isFridge) {
    drawInner("#e6e6e6")
    // Freezer compartment above a vertical split with two small handles.
    ctx.strokeStyle = "#9a9a9a"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + inset, y + inset + ih * 0.34)
    ctx.lineTo(x + w - inset, y + inset + ih * 0.34)
    ctx.moveTo(x + w * 0.56, y + inset)
    ctx.lineTo(x + w * 0.56, y + h - inset)
    ctx.stroke()
    ctx.fillStyle = "#8f8f8f"
    ctx.fillRect(x + w * 0.52, y + inset + ih * 0.08, Math.max(2, w * 0.035), ih * 0.16)
    ctx.fillRect(x + w * 0.6, y + inset + ih * 0.52, Math.max(2, w * 0.035), ih * 0.16)
    drawFrontEdge()
  } else if (isSink) {
    drawInner("#eeeeee")
    ctx.fillStyle = "#cfcfcf"
    ctx.fillRect(x + inset + iw * 0.15, y + inset + ih * 0.2, iw * 0.7, ih * 0.6)
    ctx.strokeStyle = "#9d9d9d"
    ctx.lineWidth = 1
    ctx.strokeRect(x + inset + iw * 0.15 + 0.5, y + inset + ih * 0.2 + 0.5, iw * 0.7 - 1, ih * 0.6 - 1)
    // Drain in the basin and a faucet marker at the back.
    ctx.beginPath()
    ctx.arc(x + w * 0.5, y + inset + ih * 0.5, Math.max(1.5, iw * 0.06), 0, Math.PI * 2)
    ctx.fillStyle = "#8f8f8f"
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x + w * 0.5, y + inset + ih * 0.1, Math.max(1.5, iw * 0.05), 0, Math.PI * 2)
    ctx.strokeStyle = "#7f7f7f"
    ctx.stroke()
    drawFrontEdge()
  } else if (isOven) {
    drawInner("#d8d8d8")
    ctx.strokeStyle = "#9a9a9a"
    ctx.lineWidth = 1
    // Control panel at the back, door edge and a handle near the front.
    ctx.beginPath()
    ctx.moveTo(x + inset, y + inset + ih * 0.18)
    ctx.lineTo(x + w - inset, y + inset + ih * 0.18)
    ctx.moveTo(x + inset, y + h - inset - ih * 0.16)
    ctx.lineTo(x + w - inset, y + h - inset - ih * 0.16)
    ctx.stroke()
    ctx.fillStyle = "#8f8f8f"
    ctx.fillRect(x + w * 0.34, y + inset + ih * 0.04, w * 0.32, Math.max(2, ih * 0.05))
    drawFrontEdge()
  } else if (isDishwasher) {
    drawInner("#e2e2e2")
    ctx.strokeStyle = "#9a9a9a"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + inset, y + inset + ih * 0.16)
    ctx.lineTo(x + w - inset, y + inset + ih * 0.16)
    ctx.moveTo(x + inset, y + h - inset - ih * 0.12)
    ctx.lineTo(x + w - inset, y + h - inset - ih * 0.12)
    ctx.stroke()
    ctx.fillStyle = "#8f8f8f"
    ctx.fillRect(x + w * 0.3, y + h - inset - ih * 0.2, w * 0.4, Math.max(2, ih * 0.05))
    drawFrontEdge()
  } else if (isChair) {
    drawInner("#e9e5de", "#a9a09a")
    // Seat with a back rest at the top and two small leg hints.
    ctx.strokeStyle = "#a9a09a"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + inset, y + inset + ih * 0.22)
    ctx.lineTo(x + w - inset, y + inset + ih * 0.22)
    ctx.stroke()
    ctx.fillStyle = "#b9b1a7"
    ctx.fillRect(x + inset + iw * 0.2, y + inset + ih * 0.32, Math.max(2, iw * 0.06), ih * 0.16)
    ctx.fillRect(x + inset + iw * 0.74, y + inset + ih * 0.32, Math.max(2, iw * 0.06), ih * 0.16)
    drawFrontEdge()
  } else if (isStool) {
    // Round seat with a thin inner rim.
    ctx.fillStyle = "#e2ded6"
    ctx.strokeStyle = "#8a8a8a"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(0, 0, Math.min(w, h) / 2 - inset, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 0, Math.max(1, Math.min(w, h) / 2 - inset - 3), 0, Math.PI * 2)
    ctx.strokeStyle = "#a8a09a"
    ctx.stroke()
  } else if (isBin) {
    drawInner("#e0e0e0")
    ctx.strokeStyle = "#9a9a9a"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + inset, y + inset + ih * 0.2)
    ctx.lineTo(x + w - inset, y + inset + ih * 0.2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, y + inset + ih * 0.6, Math.min(iw, ih) * 0.18, 0, Math.PI * 2)
    ctx.stroke()
    drawFrontEdge()
  } else if (isShelf) {
    drawInner("#e4ded4", "#a9a09a")
    ctx.strokeStyle = "#a9a09a"
    ctx.lineWidth = 1
    for (let i = 1; i <= 2; i++) {
      const sy = y + inset + (ih * i) / 3
      ctx.beginPath()
      ctx.moveTo(x + inset, sy)
      ctx.lineTo(x + w - inset, sy)
      ctx.stroke()
    }
    drawFrontEdge()
  } else if (isTable) {
    drawInner("#e8e2d8", "#a9a09a")
    ctx.strokeStyle = "rgba(169, 160, 154, 0.7)"
    ctx.lineWidth = 1
    ctx.strokeRect(x + inset + 3.5, y + inset + 3.5, iw - 7, ih - 7)
    drawFrontEdge()
  } else if (isCabinet) {
    // Thin front line, a side division and a small handle mark.
    ctx.strokeStyle = "#a0a0a0"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + inset, y + h - inset)
    ctx.lineTo(x + w - inset, y + h - inset)
    ctx.stroke()
    if (sub.includes("corner")) {
      ctx.beginPath()
      ctx.moveTo(x + w * 0.5, y + inset)
      ctx.lineTo(x + w * 0.5, y + h - inset)
      ctx.stroke()
    } else if (sub.includes("drawer")) {
      for (let i = 1; i <= 3; i++) {
        const dy = y + inset + (ih * i) / 4
        ctx.beginPath()
        ctx.moveTo(x + inset, dy)
        ctx.lineTo(x + w - inset, dy)
        ctx.stroke()
      }
    } else {
      ctx.beginPath()
      ctx.moveTo(x + w * 0.5, y + inset)
      ctx.lineTo(x + w * 0.5, y + inset + ih * 0.28)
      ctx.stroke()
    }
    ctx.fillStyle = "#8f8f8f"
    ctx.fillRect(
      x + w * 0.5 - Math.max(2, w * 0.04),
      y + h - inset - Math.max(2, ih * 0.06),
      Math.max(4, w * 0.08),
      Math.max(2, ih * 0.03),
    )
    drawFrontEdge()
  } else {
    // Default flat symbol: a subtle front edge.
    drawFrontEdge()
  }

  // Door-swing indication when opened.
  if (item.open) {
    ctx.beginPath()
    ctx.strokeStyle = "#00a5a8"
    ctx.lineWidth = 1.5
    ctx.arc(x, y, Math.min(w, h) * 0.9, 0, Math.PI / 2)
    ctx.stroke()
  }
}


export function PlannerCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const modalCanvasRef = useRef<HTMLCanvasElement>(null)
  const [modalCanvasElement, setModalCanvasElement] = useState<HTMLCanvasElement | null>(null)

  const {
    room,
    zoom,
    viewMode,
    showGrid,
    showDimensions,
    placedItems,
    addPlacedItem,
    updatePlacedItem,
    selectedItemId,
    setSelectedItemId,
    removePlacedItem,
    waterSupplies,
    slopedCeilings,
    addSlopedCeiling,
    saveToHistory,
    undo,
    redo,
    updateRoomDimensions,
    activeTool,
    setActiveTool,
    measureMode,
    measureSelection,
    setMeasureMode,
    setMeasureSelection,
  } = usePlannerStore()
  const { showRoomShapeModal, showSuggestionsModal } = usePlannerStore()
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 })
  const [draggedItem, setDraggedItem] = useState<PlacedItem | null>(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })

  // Wall drawing state
  const [isDrawingWall, setIsDrawingWall] = useState(false)
  const [wallStart, setWallStart] = useState<{ x: number; y: number } | null>(null)
  const [wallPreview, setWallPreview] = useState<{ x: number; y: number } | null>(null)
  const [tempWalls, setTempWalls] = useState<Array<{ start: { x: number; y: number }; end: { x: number; y: number } }>>([])
  const [forceRedraw, setForceRedraw] = useState(0)

  const [roomInteraction, setRoomInteraction] = useState<RoomInteraction>("none")
  const [roomOffset, setRoomOffset] = useState({ x: 0, y: 0 })
  const [initialRoomPosition, setInitialRoomPosition] = useState({ x: 0, y: 0 })
  const [initialRoomDimensions, setInitialRoomDimensions] = useState({ width: 0, height: 0 })
  const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 })

  const [activeEdgeIndex, setActiveEdgeIndex] = useState<number>(-1)
  const [activeCornerIndex, setActiveCornerIndex] = useState<number>(-1)
  const [hoveredEdgeIndex, setHoveredEdgeIndex] = useState<number>(-1)
  const [hoveredCornerIndex, setHoveredCornerIndex] = useState<number>(-1)
  const [tempDimensions, setTempDimensions] = useState<{ width: number; height: number } | null>(null)
  const [clickedEdgeIndex, setClickedEdgeIndex] = useState<number>(-1) // Track clicked edge for persistent measurement
  const [hasMouseMoved, setHasMouseMoved] = useState<boolean>(false) // Track if mouse moved during interaction

  const [selectedWallId, setSelectedWallId] = useState<string | null>(null)
  const [floorBgImage, setFloorBgImage] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    const img = new Image()
    img.src = "/floorplan2.jpeg"
    img.onload = () => {
      setFloorBgImage(img)
    }
  }, [])

  // Item Interaction State
  const [itemInteraction, setItemInteraction] = useState<ItemInteraction>("none")
  const [interactionStart, setInteractionStart] = useState<{
    mouse: { x: number; y: number }
    item: PlacedItem
  } | null>(null)

  // Wall-alignment guide shown while an item snaps against a room wall.
  // Coordinates are stored in room millimetres so the guide follows zoom/pan.
  const [dragAlignment, setDragAlignment] = useState<{
    itemId: string
    edge: { start: { x: number; y: number }; end: { x: number; y: number } }
    point: { x: number; y: number }
  } | null>(null)

  // Helper: Rotate a point around a center
  const rotatePoint = (x: number, y: number, cx: number, cy: number, angleDeg: number) => {
    const rad = (angleDeg * Math.PI) / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const dx = x - cx
    const dy = y - cy
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
    }
  }

  // Helper: Get handle positions in canvas coordinates
  const getHandlePositions = (item: PlacedItem, roomX: number, roomY: number, scale: number) => {
    const itemX = roomX + item.x * scale
    const itemY = roomY + item.y * scale
    const w = item.width * scale
    const h = item.height * scale
    const angle = item.rotation

    // Center of the item in canvas coords
    // Note: item.x/y is the top-left corner (unrotated), but rotation happens around center
    // Actually, in the render loop: ctx.translate(itemX + itemWidth / 2, itemY + itemHeight / 2)
    // So the visual center is:
    const cx = itemX + w / 2
    const cy = itemY + h / 2

    // Local offsets from center
    const hw = w / 2
    const hh = h / 2

    // Define handles in local unrotated space relative to center
    const handlesLocal = {
      nw: { x: -hw, y: -hh },
      n: { x: 0, y: -hh },
      ne: { x: hw, y: -hh },
      e: { x: hw, y: 0 },
      se: { x: hw, y: hh },
      s: { x: 0, y: hh },
      sw: { x: -hw, y: hh },
      w: { x: -hw, y: 0 },
      rotateSide: { x: hw + 18, y: 0 }, // circular arrow to the right of the item
    }

    // Rotate all handles
    const handles: Record<string, { x: number; y: number }> = {}
    Object.entries(handlesLocal).forEach(([key, pos]) => {
      handles[key] = rotatePoint(cx + pos.x, cy + pos.y, cx, cy, angle)
    })

    return { handles, cx, cy }
  }

  // Helper: Snap value to grid
  const snapToGrid = (val: number, gridSize: number = 50) => {
    return Math.round(val / gridSize) * gridSize
  }

  const getRelatedEdges = (shape: string, edgeIndex: number): number[] => {
    if (shape === "l-shape") {
      // Edges: 0:Top, 1:CutV, 2:CutH, 3:Right, 4:Bottom, 5:Left
      // Cut is 1 and 2
      if (edgeIndex === 1 || edgeIndex === 2) return [1, 2]
    }
    if (shape === "custom") {
      // Edges: 0:Top, 1:RightUpper, 2:CutH, 3:CutV, 4:Bottom, 5:Left
      // Cut is 2 and 3
      if (edgeIndex === 2 || edgeIndex === 3) return [2, 3]
    }
    return [edgeIndex]
  }

  const getRoomPolygon = (
    roomX: number,
    roomY: number,
    roomWidthPx: number,
    roomHeightPx: number,
    shape: string,
  ): { x: number; y: number }[] => {
    switch (shape) {
      case "square":
      case "rectangle":
      case "open-l":
        return [
          { x: roomX, y: roomY },
          { x: roomX + roomWidthPx, y: roomY },
          { x: roomX + roomWidthPx, y: roomY + roomHeightPx },
          { x: roomX, y: roomY + roomHeightPx },
        ]
      case "l-shape":
        // Default ratios if params not set
        // 50/70 = 0.714 (Main Width ratio), 20/70 = 0.286 (Cut width ratio)
        // 20/70 = 0.286 (Cut height ratio)

        // Calculate scale to convert mm params to pixels
        // We use room.width/height to avoid division by zero if roomWidthPx is 0 (unlikely)
        const rWidth = room?.width ?? 0
        const rHeight = room?.height ?? 0

        const scaleX = rWidth > 0 ? roomWidthPx / rWidth : 1
        const scaleY = rHeight > 0 ? roomHeightPx / rHeight : 1

        const cutWidthMM = room?.params?.cutWidth ?? (rWidth * (20 / 70))
        const cutHeightMM = room?.params?.cutHeight ?? (rHeight * (20 / 70))

        const lCutWidth = cutWidthMM * scaleX
        const lCutHeight = cutHeightMM * scaleY

        return [
          { x: roomX, y: roomY },
          { x: roomX + (roomWidthPx - lCutWidth), y: roomY },
          { x: roomX + (roomWidthPx - lCutWidth), y: roomY + lCutHeight },
          { x: roomX + roomWidthPx, y: roomY + lCutHeight },
          { x: roomX + roomWidthPx, y: roomY + roomHeightPx },
          { x: roomX, y: roomY + roomHeightPx },
        ]
      case "u-shape":
        return [
          { x: roomX, y: roomY },
          { x: roomX + roomWidthPx * 0.85, y: roomY },
          { x: roomX + roomWidthPx, y: roomY + roomHeightPx * 0.15 },
          { x: roomX + roomWidthPx, y: roomY + roomHeightPx },
          { x: roomX, y: roomY + roomHeightPx },
        ]
      case "custom":
        // Matches M 15 15 L 105 15 L 105 50 L 70 50 L 70 105 L 15 105 Z
        // Widths: 15->105 = 90. 15->70 = 55. 55/90 = 0.611
        // Heights: 15->105 = 90. 15->50 = 35. 35/90 = 0.389
        return [
          { x: roomX, y: roomY },
          { x: roomX + roomWidthPx, y: roomY },
          { x: roomX + roomWidthPx, y: roomY + roomHeightPx * (35 / 90) },
          { x: roomX + roomWidthPx * (55 / 90), y: roomY + roomHeightPx * (35 / 90) },
          { x: roomX + roomWidthPx * (55 / 90), y: roomY + roomHeightPx },
          { x: roomX, y: roomY + roomHeightPx },
        ]
      default:
        return [
          { x: roomX, y: roomY },
          { x: roomX + roomWidthPx, y: roomY },
          { x: roomX + roomWidthPx, y: roomY + roomHeightPx },
          { x: roomX, y: roomY + roomHeightPx },
        ]
    }
  }

  // Helper to update room params
  const updateRoomParams = (newParams: { [key: string]: number }) => {
    if (!room) return
    const updatedRoom = { ...room, params: { ...room.params, ...newParams } }
    usePlannerStore.getState().setRoom(updatedRoom)
  }

  const getPolygonEdges = (vertices: { x: number; y: number }[]): PolygonEdge[] => {
    const edges: PolygonEdge[] = []
    for (let i = 0; i < vertices.length; i++) {
      const start = vertices[i]
      const end = vertices[(i + 1) % vertices.length]
      edges.push({ start, end, index: i })
    }
    return edges
  }

  const isNearEdge = (px: number, py: number, edge: PolygonEdge, threshold = 12): boolean => {
    const { start, end } = edge
    const dx = end.x - start.x
    const dy = end.y - start.y
    const length = Math.sqrt(dx * dx + dy * dy)

    if (length === 0) return false

    const t = Math.max(0, Math.min(1, ((px - start.x) * dx + (py - start.y) * dy) / (length * length)))
    const projX = start.x + t * dx
    const projY = start.y + t * dy
    const dist = Math.sqrt((px - projX) ** 2 + (py - projY) ** 2)

    return dist < threshold
  }

  const isNearCorner = (px: number, py: number, corner: { x: number; y: number }, threshold = 12): boolean => {
    const dist = Math.sqrt((px - corner.x) ** 2 + (py - corner.y) ** 2)
    return dist < threshold
  }

  const getEdgeCursor = (edge: PolygonEdge): string => {
    const dx = edge.end.x - edge.start.x
    const dy = edge.end.y - edge.start.y
    const angle = Math.atan2(dy, dx) * (180 / Math.PI)

    // Normalize angle to 0-180
    const normalizedAngle = (angle + 180) % 180

    if (normalizedAngle < 22.5 || normalizedAngle >= 157.5) {
      return "ew-resize" // Horizontal
    } else if (normalizedAngle >= 22.5 && normalizedAngle < 67.5) {
      return "nesw-resize" // Diagonal /
    } else if (normalizedAngle >= 67.5 && normalizedAngle < 112.5) {
      return "ns-resize" // Vertical
    } else {
      return "nwse-resize" // Diagonal \
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const updateSize = () => {
      const parent = canvas.parentElement
      if (!parent) return
      const width = parent.clientWidth
      const height = parent.clientHeight
      setCanvasSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      )
    }

    updateSize()

    // Observe the canvas parent so layout changes (panels/modals) resize the
    // canvas. Also listen to window resize as a fallback. This effect depends
    // on `room` because the canvas is not mounted until a room exists (the
    // store is rehydrated after the first render).
    let ro: ResizeObserver | null = null
    const parent = canvas.parentElement
    if (parent && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateSize)
      ro.observe(parent)
    }
    window.addEventListener("resize", updateSize)

    return () => {
      if (ro) ro.disconnect()
      window.removeEventListener("resize", updateSize)
    }
  }, [room])

  // Reset selected wall when tool changes
  useEffect(() => {
    if (activeTool !== "ceiling") {
      setSelectedWallId(null)
    }
  }, [activeTool])

  useEffect(() => {
    console.debug("[PlannerCanvas] render effect", { room })
    if (!canvasRef.current || !room) {
      if (!room) console.debug("[PlannerCanvas] no room to render")
      return
    }

    const canvas = canvasRef.current
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    canvas.width = canvasSize.width
    canvas.height = canvasSize.height

    // Paint a solid white background to hide any underlying patterned CSS
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // IKEA shows a clean white drawing area — no background grid.

    const scale = 0.15 * zoom
    const displayWidth = tempDimensions?.width || room.width
    const displayHeight = tempDimensions?.height || room.height
    const roomWidthPx = displayWidth * scale
    const roomHeightPx = displayHeight * scale
    const roomX = roomOffset.x || (canvas.width - roomWidthPx) / 2
    const roomY = roomOffset.y || (canvas.height - roomHeightPx) / 2

    const isResizing = roomInteraction === "resize-edge" || roomInteraction === "resize-corner"

    const vertices = getRoomPolygon(roomX, roomY, roomWidthPx, roomHeightPx, room.shape)
    const edges = getPolygonEdges(vertices)

    ctx.beginPath()
    ctx.moveTo(vertices[0].x, vertices[0].y)
    for (let i = 1; i < vertices.length; i++) {
      ctx.lineTo(vertices[i].x, vertices[i].y)
    }
    ctx.closePath()

    // Draw thick gray wall (simulating walls outside the floor)
    ctx.save()
    ctx.strokeStyle = "#787575" // Thick wall color
    ctx.lineWidth = 20
    ctx.lineJoin = "round"
    ctx.stroke()
    ctx.restore()

    // Draw floor fill (covers inner half of the thick wall stroke)
    if (floorBgImage) {
      const pattern = ctx.createPattern(floorBgImage, "repeat")
      ctx.fillStyle = pattern || "rgba(242, 206, 167, 1)"
    } else {
      ctx.fillStyle = "rgba(242, 206, 167, 1)"
    }
    ctx.fill()

    // Draw the inner room edge in an IKEA-style cyan-teal accent. The thick
    // gray wall fill above and the black measurement lines below stay intact
    // so dimensions and the room label remain easy to read.
    ctx.strokeStyle = "#00a5a8"
    ctx.lineWidth = 2
    ctx.stroke()

    // Draw sloped ceilings (hatched bands along their wall).
    drawSlopedCeilings2D(
      ctx,
      vertices,
      scale,
      slopedCeilings,
      activeTool === "ceiling" ? selectedWallId : null,
    )

    edges.forEach((edge, index) => {
      // Highlight edge if it's being resized OR if it was clicked
      if ((index === activeEdgeIndex && isResizing) || index === clickedEdgeIndex) {
        ctx.strokeStyle = "#000000" // Black outline as shown in the reference image
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(edge.start.x, edge.start.y)
        ctx.lineTo(edge.end.x, edge.end.y)
        ctx.stroke()
      }
    })

    if (room.shape === "open-l") {
      ctx.strokeStyle = "#666"
      ctx.lineWidth = 2
      ctx.setLineDash([10, 5])
      ctx.beginPath()
      ctx.moveTo(roomX, roomY + roomHeightPx * 0.5)
      ctx.lineTo(roomX + roomWidthPx, roomY + roomHeightPx * 0.5)
      ctx.stroke()
      ctx.setLineDash([])
    } else if (room.shape === "rectangle") {
      // Matches preview: rect + L-shaped dashed line
      // Horizontal: (15,45) to (45,45) -> (x, y + h*3/7) to (x + w*3/7, y + h*3/7)
      // Vertical: (45,15) to (45,45) -> (x + w*3/7, y) to (x + w*3/7, y + h*3/7)
      const ratio = 30 / 70 // ~0.428

      ctx.strokeStyle = "#666"
      ctx.lineWidth = 2
      ctx.setLineDash([10, 5])

      // Horizontal dashed line
      ctx.beginPath()
      ctx.moveTo(roomX, roomY + roomHeightPx * (45 / 70))
      ctx.lineTo(roomX + roomWidthPx * (30 / 70), roomY + roomHeightPx * (45 / 70))
      ctx.stroke()

      // Vertical dashed line
      ctx.beginPath()
      ctx.moveTo(roomX + roomWidthPx * (30 / 70), roomY)
      ctx.lineTo(roomX + roomWidthPx * (30 / 70), roomY + roomHeightPx * (45 / 70))
      ctx.stroke()

      ctx.setLineDash([])
    } else if (room.shape === "custom") {
      // Matches preview: L-shaped polygon + horizontal dashed line
      // Dashed line: (15, 50) to (105, 50)
      // In polygon coords: y=50 corresponds to the inner corner y (35/90 = 0.389)
      // So line goes from x=0 to x=width at y=height * (35/90)

      ctx.strokeStyle = "#666"
      ctx.lineWidth = 2
      ctx.setLineDash([10, 5])
      ctx.beginPath()
      ctx.moveTo(roomX, roomY + roomHeightPx * (35 / 90))
      ctx.lineTo(roomX + roomWidthPx, roomY + roomHeightPx * (35 / 90))
      ctx.stroke()
      ctx.setLineDash([])
    }

    waterSupplies.forEach((supply) => {
      const supplyX = roomX + supply.x * scale
      const supplyY = roomY + supply.y * scale

      ctx.fillStyle = "#3b82f6"
      ctx.beginPath()
      ctx.arc(supplyX, supplyY, 8, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = "#1e40af"
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.fillStyle = "#fff"
      ctx.font = "bold 10px sans-serif"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText("💧", supplyX, supplyY)
    })

    placedItems.forEach((item) => {
      const itemX = roomX + item.x * scale
      const itemY = roomY + item.y * scale
      const itemWidth = item.width * scale
      const itemHeight = item.height * scale

      ctx.save()

      // For wall segments, use start-point anchoring; for other items, use center
      if (item.type === "wall-segment" || item.type === "separation-line") {
        ctx.translate(itemX, itemY)
        ctx.rotate((item.rotation * Math.PI) / 180)

        if (item.type === "separation-line") {
          // Draw separation line (thin gray)
          ctx.fillStyle = "#9ca3af" // gray-400
          ctx.strokeStyle = item.id === selectedItemId ? "#2563eb" : "#9ca3af"
          ctx.lineWidth = 1
          // Draw a thin line
          ctx.fillRect(0, -1, itemWidth, 2)
        } else {
          // Draw wall as a thick line from origin
          ctx.fillStyle = item.id === selectedItemId ? "#3b82f6" : "#9ca3af"
          ctx.strokeStyle = item.id === selectedItemId ? "#2563eb" : "#6b7280"
          ctx.lineWidth = 3
          ctx.fillRect(0, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(0, -itemHeight / 2, itemWidth, itemHeight)
        }

        // Draw measurement label for wall segment
        if (item.type !== "separation-line") {
          const text = `${Math.round(item.width)} mm`
          ctx.font = "12px sans-serif"
          const metrics = ctx.measureText(text)
          const padding = 4

          // Ensure text is always upright
          ctx.save()
          // Move to center of wall
          ctx.translate(itemWidth / 2, 0)
          // If rotation puts text upside down, flip it
          if (item.rotation > 90 && item.rotation <= 270) {
            ctx.rotate(Math.PI)
          }

          ctx.fillStyle = "#fff"
          ctx.fillRect(-metrics.width / 2 - padding, -10, metrics.width + padding * 2, 20)

          ctx.fillStyle = "#000"
          ctx.textAlign = "center"
          ctx.textBaseline = "middle"
          ctx.fillText(text, 0, 0)
          ctx.restore()
        }

      } else {
        // Regular items use center anchoring
        ctx.translate(itemX + itemWidth / 2, itemY + itemHeight / 2)
        ctx.rotate((item.rotation * Math.PI) / 180)

        const isStructure = ["Box object", "Column square", "Column round"].includes(item.type)
        const isSelected = item.id === selectedItemId

        // Catalog products use a flat top-down symbol, like a real element in a
        // floor plan, instead of a pasted product photo or a generic text box.
        const product = item.productRef ? getProductByRef(item.productRef) : undefined
        const canDrawProduct = Boolean(product || item.productRef)

        if (isStructure) {
          ctx.fillStyle = "#FFFFFF"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"
          ctx.lineWidth = 2
        } else {
          ctx.fillStyle = isSelected ? "#3b82f6" : "#94a3b8"
          ctx.strokeStyle = isSelected ? "#2563eb" : "#64748b"
          ctx.lineWidth = 2
        }

        if (canDrawProduct) {
          drawFloorSymbol(ctx, product, item, itemWidth, itemHeight)
        } else if (item.type === "Column round") {
          ctx.beginPath()
          ctx.arc(0, 0, itemWidth / 2, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        } else if (["Double electric socket", "Double light switch", "Single electric socket", "Single light switch"].includes(item.type)) {
          // Electricity items rendering
          // Base black/dark gray rectangle
          ctx.fillStyle = "#222222"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#222222"
          ctx.lineWidth = 1
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // Minor differences / Details
          ctx.fillStyle = "#888888" // Gray for details

          if (item.type.includes("Double")) {
            if (item.type.includes("socket")) {
              // 1st object style: Double Socket - Two vertical lines/pins
              ctx.fillRect(-itemWidth / 4 - 2, -itemHeight / 2, 4, itemHeight)
              ctx.fillRect(itemWidth / 4 - 2, -itemHeight / 2, 4, itemHeight)
            } else {
              // 2nd object style: Double Switch - Two small button squares
              ctx.fillRect(-itemWidth / 4 - 4, -4, 8, 8)
              ctx.fillRect(itemWidth / 4 - 4, -4, 8, 8)
            }
          } else {
            if (item.type.includes("socket")) {
              // 3rd object style: Single Socket - One vertical line
              ctx.fillRect(-2, -itemHeight / 2, 4, itemHeight)
            } else {
              // 4th object style: Single Switch - One small button square
              ctx.fillRect(-4, -4, 8, 8)
            }
          }
        } else if (item.type === "Radiator") {
          // Radiator rendering: Dark gray thin line/rectangle
          ctx.fillStyle = "#555555"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#333333"
          ctx.lineWidth = 1
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
        } else if (item.type === "Air vent") {
          // Air vent rendering: Box with grille lines
          ctx.fillStyle = "#FFFFFF"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"
          ctx.lineWidth = 1
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // Draw internal grille lines
          ctx.beginPath()
          const lineCount = 3
          const step = itemHeight / (lineCount + 1)
          for (let i = 1; i <= lineCount; i++) {
            const y = -itemHeight / 2 + step * i
            ctx.moveTo(-itemWidth / 2 + 2, y)
            ctx.lineTo(itemWidth / 2 - 2, y)
          }
          ctx.strokeStyle = "#888888"
          ctx.stroke()
        } else if (item.type === "floor drain") {
          // Floor drain: Gray box with circle/X pattern
          ctx.fillStyle = "#BBBBBB"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#555555"
          ctx.lineWidth = 1
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // Drain pattern
          ctx.beginPath()
          ctx.arc(0, 0, itemWidth / 3, 0, Math.PI * 2)
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(-itemWidth / 3, -itemWidth / 3)
          ctx.lineTo(itemWidth / 3, itemWidth / 3)
          ctx.moveTo(itemWidth / 3, -itemWidth / 3)
          ctx.lineTo(-itemWidth / 3, itemWidth / 3)
          ctx.stroke()
        } else if (item.type.toLowerCase().includes("gas pipe")) {
          // Gas pipe: Orange/Gold
          ctx.fillStyle = "#E6B800"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#B38F00"
          ctx.lineWidth = 1
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
        } else if (item.type.toLowerCase().includes("water pipe")) {
          // Water pipe: Copper/Brown "Pi" shape or just distintive pipe
          // Based on image "4th object", it looks like a bracket or U-shape
          ctx.fillStyle = "#CD7F32" // Copper
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#8B4513"
          ctx.lineWidth = 1

          // Draw a "Pi" shape or double-leg shape
          // Horizontal top bar
          const barHeight = itemHeight * 0.4
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, barHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, barHeight)

          // Two vertical legs
          const legWidth = itemWidth * 0.15
          ctx.fillRect(-itemWidth / 4 - legWidth / 2, -itemHeight / 2 + barHeight, legWidth, itemHeight - barHeight)
          ctx.strokeRect(-itemWidth / 4 - legWidth / 2, -itemHeight / 2 + barHeight, legWidth, itemHeight - barHeight)

          ctx.fillRect(itemWidth / 4 - legWidth / 2, -itemHeight / 2 + barHeight, legWidth, itemHeight - barHeight)
          ctx.strokeRect(itemWidth / 4 - legWidth / 2, -itemHeight / 2 + barHeight, legWidth, itemHeight - barHeight)

        } else if (item.type.toLowerCase().includes("pipe")) {
          // Generic pipe (horizontal/vertical pipe): Gray
          ctx.fillStyle = "#999999"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#666666"
          ctx.lineWidth = 1
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
        } else if (item.type === "Double window") {
          // Double Window: White box with two swing arcs (90 degree inward)
          ctx.fillStyle = "#FFFFFF"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"
          ctx.lineWidth = 2
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // Arcs
          ctx.beginPath()
          ctx.strokeStyle = "#000000"
          ctx.lineWidth = 1

          // Left Pane Arc (Center at Top-Left, swinging down-right)
          // Radius is half width
          const r = itemWidth / 2
          ctx.arc(-itemWidth / 2, -itemHeight / 2, r, 0, Math.PI / 2)

          // Right Pane Arc (Center at Top-Right, swinging down-left)
          ctx.moveTo(itemWidth / 2, -itemHeight / 2 + r) // Move to end of arc to avoid line
          ctx.arc(itemWidth / 2, -itemHeight / 2, r, Math.PI / 2, Math.PI)
          ctx.stroke()

          // Draw "open" lines (panes @ 90 degrees)
          ctx.beginPath()
          ctx.moveTo(-itemWidth / 2, -itemHeight / 2)
          ctx.lineTo(-itemWidth / 2, -itemHeight / 2 + r)

          ctx.moveTo(itemWidth / 2, -itemHeight / 2)
          ctx.lineTo(itemWidth / 2, -itemHeight / 2 + r)
          ctx.stroke()

        } else if (item.type === "Single window") {
          // Single Window
          ctx.fillStyle = "#FFFFFF"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"
          ctx.lineWidth = 2
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // Arc
          ctx.beginPath()
          ctx.strokeStyle = "#000000"
          ctx.lineWidth = 1
          const r = itemWidth
          ctx.arc(-itemWidth / 2, -itemHeight / 2, r, 0, Math.PI / 2)
          ctx.stroke()

          // Pane line
          ctx.lineTo(-itemWidth / 2, itemHeight / 2)
          ctx.stroke()

        } else if (item.type === "Non opening window") {
          // Non opening window: Simple box with center glass line + sill
          ctx.fillStyle = "#FFFFFF"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"
          ctx.lineWidth = 1
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // Center glass line
          ctx.beginPath()
          ctx.strokeStyle = "#000000"
          ctx.moveTo(-itemWidth / 2, 0)
          ctx.lineTo(itemWidth / 2, 0)
          ctx.stroke()

          // Sill line (offset slightly)
          ctx.beginPath()
          ctx.strokeStyle = "#888888"
          ctx.moveTo(-itemWidth / 2, itemHeight / 2 + 5)
          ctx.lineTo(itemWidth / 2, itemHeight / 2 + 5)
          ctx.stroke()
        } else if (["Double Interior door", "Patio Door"].includes(item.type)) {
          // Double Door Rendering
          ctx.fillStyle = "#FFFFFF"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"
          ctx.lineWidth = 1
          // Draw minimal frame/threshold
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // 2 Leaves swinging (assuming swing "out" or "in" - let's do "up" relative to item)
          const r = itemWidth / 2
          ctx.beginPath()
          ctx.strokeStyle = "#000000"

          // Left Leaf Arc (hinge at left)
          ctx.moveTo(-itemWidth / 2, -itemHeight / 2)
          ctx.arc(-itemWidth / 2, -itemHeight / 2, r, 0, Math.PI / 2) // 0 to 90

          // Right Leaf Arc (hinge at right)
          // For right hinge, 180 to 90? Or Math.PI to Math.PI/2
          ctx.moveTo(itemWidth / 2, -itemHeight / 2 + r)
          ctx.arc(itemWidth / 2, -itemHeight / 2, r, Math.PI / 2, Math.PI)

          ctx.stroke()

          // Leaf Lines
          ctx.beginPath()
          ctx.moveTo(-itemWidth / 2, -itemHeight / 2)
          ctx.lineTo(-itemWidth / 2, -itemHeight / 2 + r) // open 90deg

          ctx.moveTo(itemWidth / 2, -itemHeight / 2)
          ctx.lineTo(itemWidth / 2, -itemHeight / 2 + r) // open 90deg
          ctx.stroke()

        } else if (item.type === "Simple door") {
          // Simple Door Rendering
          ctx.fillStyle = "#FFFFFF"
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"
          ctx.lineWidth = 1
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // 1 Leaf swinging
          const r = itemWidth
          ctx.beginPath()
          ctx.strokeStyle = "#000000"

          // Left Hinge default
          ctx.moveTo(-itemWidth / 2, -itemHeight / 2)
          ctx.arc(-itemWidth / 2, -itemHeight / 2, r, 0, Math.PI / 2)
          ctx.stroke()

          // Leaf Line
          ctx.beginPath()
          ctx.moveTo(-itemWidth / 2, -itemHeight / 2)
          ctx.lineTo(-itemWidth / 2, -itemHeight / 2 + r)
          ctx.stroke()

        } else if (item.type === "Wall Opening") {
          // Wall Opening: Rectangle with two internal lines (jambs)
          // Look like a long rect with small squares at ends
          ctx.fillStyle = "#F5F5F5" // Very light gray/white
          ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"
          ctx.lineWidth = 1

          // Main box
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)

          // Internal vertical lines
          // The image shows square-ish end sections. Let's use itemHeight as the width of these sections
          // but ensure we don't overlap if width is very small
          const endSectionWidth = Math.min(itemHeight, itemWidth / 3)

          ctx.beginPath()
          // Left internal line
          ctx.moveTo(-itemWidth / 2 + endSectionWidth, -itemHeight / 2)
          ctx.lineTo(-itemWidth / 2 + endSectionWidth, itemHeight / 2)

          // Right internal line
          ctx.moveTo(itemWidth / 2 - endSectionWidth, -itemHeight / 2)
          ctx.lineTo(itemWidth / 2 - endSectionWidth, itemHeight / 2)

          ctx.stroke()

        } else {
          // Box object, Column square, etc.
          ctx.fillRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
          ctx.strokeRect(-itemWidth / 2, -itemHeight / 2, itemWidth, itemHeight)
        }

        // Hide label for specific fittings as well
        const fittings = ["floor drain", "gas pipe", "water pipe", "pipe"]
        const shouldHideLabel = fittings.some(f => item.type.toLowerCase().includes(f)) ||
          ["Double electric socket", "Double light switch", "Single electric socket", "Single light switch", "Radiator", "Air vent", "Double window", "Single window", "Roof Window", "Non opening window", "Double Interior door", "Patio Door", "Simple door", "Wall Opening"].includes(item.type)

        if (!isStructure && !shouldHideLabel && !canDrawProduct) {
          ctx.fillStyle = "#fff"
          ctx.font = "10px sans-serif"
          ctx.textAlign = "center"

          ctx.textBaseline = "middle"
          ctx.fillText(item.type, 0, 0)
        }
      }

      ctx.restore()
    })

    // Measure tool: dashed teal line between the two selected item centres.
    if (measureMode && measureSelection.length === 2) {
      const first = placedItems.find((i) => i.id === measureSelection[0])
      const second = placedItems.find((i) => i.id === measureSelection[1])
      if (first && second) {
        const a = getItemCenterMm(first)
        const b = getItemCenterMm(second)
        const ax = roomX + a.x * scale
        const ay = roomY + a.y * scale
        const bx = roomX + b.x * scale
        const by = roomY + b.y * scale
        const distanceMm = Math.hypot(b.x - a.x, b.y - a.y)

        ctx.save()
        ctx.strokeStyle = "#00a5a8"
        ctx.lineWidth = 2
        ctx.setLineDash([8, 5])
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(bx, by)
        ctx.stroke()
        ctx.setLineDash([])

        // Small centre markers.
        ;[
          [ax, ay],
          [bx, by],
        ].forEach(([px, py]) => {
          ctx.beginPath()
          ctx.arc(px, py, 6, 0, Math.PI * 2)
          ctx.fillStyle = "#ffffff"
          ctx.fill()
          ctx.strokeStyle = "#00a5a8"
          ctx.lineWidth = 2
          ctx.stroke()
        })

        const text = `${Math.round(distanceMm)} mm`
        ctx.font = "bold 12px sans-serif"
        const textWidth = ctx.measureText(text).width
        const midX = (ax + bx) / 2
        const midY = (ay + by) / 2
        ctx.fillStyle = "rgba(255, 255, 255, 0.92)"
        ctx.fillRect(midX - textWidth / 2 - 8, midY - 12, textWidth + 16, 24)
        ctx.strokeStyle = "#00a5a8"
        ctx.lineWidth = 1
        ctx.strokeRect(midX - textWidth / 2 - 8, midY - 12, textWidth + 16, 24)
        ctx.fillStyle = "#00a5a8"
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(text, midX, midY)
        ctx.restore()
      }
    }

    // Wall-alignment guide while dragging an item snaps against a room wall.
    if (dragAlignment && itemInteraction === "drag" && dragAlignment.itemId === selectedItemId) {
      const s = dragAlignment.edge.start
      const e = dragAlignment.edge.end
      const sx = roomX + s.x * scale
      const sy = roomY + s.y * scale
      const ex = roomX + e.x * scale
      const ey = roomY + e.y * scale
      const dx = ex - sx
      const dy = ey - sy
      const len = Math.hypot(dx, dy) || 1
      const ux = dx / len
      const uy = dy / len
      const px = roomX + dragAlignment.point.x * scale
      const py = roomY + dragAlignment.point.y * scale
      const half = Math.min(len / 2, 70)

      ctx.save()
      ctx.strokeStyle = "#00a5a8"
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.beginPath()
      ctx.moveTo(px - ux * half, py - uy * half)
      ctx.lineTo(px + ux * half, py + uy * half)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = "#00a5a8"
      ctx.font = "11px sans-serif"
      ctx.textAlign = "center"
      ctx.textBaseline = "bottom"
      ctx.fillText("Aligned", px, py - 8)
      ctx.restore()
    }

    // Draw Selection Overlay (Bounding Box + Handles)
    if (selectedItemId) {
      const item = placedItems.find((i) => i.id === selectedItemId)
      if (item && item.type !== "wall-segment" && item.type !== "separation-line") {
        const { handles, cx, cy } = getHandlePositions(item, roomX, roomY, scale)
        const w = item.width * scale
        const h = item.height * scale

        ctx.save()

        // Bounding box with small corner brackets (IKEA-style teal)
        ctx.translate(cx, cy)
        ctx.rotate((item.rotation * Math.PI) / 180)
        ctx.strokeStyle = "#00a5a8"
        ctx.lineWidth = 2
        ctx.strokeRect(-w / 2, -h / 2, w, h)

        const bracket = 10
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ;[
          [-w / 2, -h / 2, 1, 1],
          [w / 2, -h / 2, -1, 1],
          [w / 2, h / 2, -1, -1],
          [-w / 2, h / 2, 1, -1],
        ].forEach(([px, py, sx, sy]) => {
          ctx.moveTo(px, py + sy * bracket)
          ctx.lineTo(px, py)
          ctx.lineTo(px + sx * bracket, py)
        })
        ctx.stroke()
        ctx.restore()

        // Move handle: white circle with a four-arrow cross in the middle.
        ctx.beginPath()
        ctx.arc(cx, cy, 15, 0, Math.PI * 2)
        ctx.fillStyle = "#ffffff"
        ctx.fill()
        ctx.strokeStyle = "#00a5a8"
        ctx.lineWidth = 2
        ctx.stroke()

        ctx.beginPath()
        ctx.strokeStyle = "#00a5a8"
        ctx.lineWidth = 2
        ctx.lineCap = "round"
        for (let i = 0; i < 4; i++) {
          const angle = (i * Math.PI) / 2
          const dx = Math.cos(angle)
          const dy = Math.sin(angle)
          ctx.moveTo(cx + dx * 3, cy + dy * 3)
          ctx.lineTo(cx + dx * 9, cy + dy * 9)
          ctx.moveTo(cx + dx * 9, cy + dy * 9)
          ctx.lineTo(cx + dx * 6 + dy * 3, cy + dy * 6 - dx * 3)
          ctx.moveTo(cx + dx * 9, cy + dy * 9)
          ctx.lineTo(cx + dx * 6 - dy * 3, cy + dy * 6 + dx * 3)
        }
        ctx.stroke()
        ctx.lineCap = "butt"

        // Rotate handle: white circle with a curved arrow to the right.
        const rotatePos = handles.rotateSide
        ctx.beginPath()
        ctx.arc(rotatePos.x, rotatePos.y, 12, 0, Math.PI * 2)
        ctx.fillStyle = "#ffffff"
        ctx.fill()
        ctx.strokeStyle = "#00a5a8"
        ctx.lineWidth = 2
        ctx.stroke()

        ctx.beginPath()
        ctx.strokeStyle = "#00a5a8"
        ctx.lineWidth = 2
        ctx.arc(rotatePos.x, rotatePos.y, 6, -Math.PI * 0.75, Math.PI * 0.5)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(rotatePos.x + 5, rotatePos.y + 4)
        ctx.lineTo(rotatePos.x + 9, rotatePos.y + 1)
        ctx.lineTo(rotatePos.x + 4, rotatePos.y - 2)
        ctx.closePath()
        ctx.fillStyle = "#00a5a8"
        ctx.fill()

        // Draw Live Dimensions
        if (itemInteraction.startsWith("resize")) {
          const text = `${Math.round(item.width)} × ${Math.round(item.height)} mm`
          ctx.font = "12px sans-serif"
          const metrics = ctx.measureText(text)
          const padding = 6

          ctx.fillStyle = "#1e293b"
          ctx.fillRect(cx - metrics.width / 2 - padding, cy + h / 2 + 20, metrics.width + padding * 2, 24)

          ctx.fillStyle = "#ffffff"
          ctx.textAlign = "center"
          ctx.textBaseline = "middle"
          ctx.fillText(text, cx, cy + h / 2 + 32)
        }
      }
    }

    // Draw temporary walls (the ones user is drawing before confirming)
    if (activeTool === "wall" || activeTool === "separation") {
      const isSeparation = activeTool === "separation"
      ctx.strokeStyle = isSeparation ? "#9ca3af" : "#9ca3af"
      ctx.lineWidth = isSeparation ? 2 : 8
      ctx.lineCap = "round"
      tempWalls.forEach((seg) => {
        const sx = roomX + seg.start.x * scale
        const sy = roomY + seg.start.y * scale
        const ex = roomX + seg.end.x * scale
        const ey = roomY + seg.end.y * scale

        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(ex, ey)
        ctx.stroke()

        // Draw wall end points
        ctx.fillStyle = "#9ca3af"
        ctx.beginPath()
        ctx.arc(sx, sy, 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(ex, ey, 5, 0, Math.PI * 2)
        ctx.fill()
      })

      // Draw wall start point if currently drawing
      if (wallStart && isDrawingWall) {
        const sx = roomX + wallStart.x * scale
        const sy = roomY + wallStart.y * scale
        ctx.fillStyle = isSeparation ? "#9ca3af" : "#60a5fa"
        ctx.beginPath()
        ctx.arc(sx, sy, 6, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = "#fff"
        ctx.lineWidth = 2
        ctx.stroke()
      }

      // preview segment under cursor
      if (wallStart && wallPreview) {
        const sx = roomX + wallStart.x * scale
        const sy = roomY + wallStart.y * scale
        const ex = roomX + wallPreview.x * scale
        const ey = roomY + wallPreview.y * scale

        ctx.save()
        ctx.strokeStyle = isSeparation ? "#9ca3af" : "#60a5fa"
        ctx.lineWidth = isSeparation ? 2 : 8
        ctx.lineCap = "butt"
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(ex, ey)
        ctx.stroke()
        ctx.restore()

        // Draw preview end point
        ctx.fillStyle = isSeparation ? "#9ca3af" : "#60a5fa"
        ctx.beginPath()
        ctx.arc(ex, ey, 4, 0, Math.PI * 2)
        ctx.fill()

        // Draw measurements
        if (!isSeparation) {
          const dx = ex - sx
          const dy = ey - sy
          const lengthPx = Math.sqrt(dx * dx + dy * dy)
          const lengthMm = Math.sqrt(Math.pow(wallPreview.x - wallStart.x, 2) + Math.pow(wallPreview.y - wallStart.y, 2))

          if (lengthPx > 20) {
            const angle = Math.atan2(dy, dx)
            const offset = 30

            ctx.save()
            ctx.translate(sx, sy)
            ctx.rotate(angle)

            ctx.strokeStyle = "#333"
            ctx.lineWidth = 1
            ctx.fillStyle = "#333"
            ctx.font = "12px sans-serif"
            ctx.textAlign = "center"

            // Top measurement
            ctx.textBaseline = "bottom"
            ctx.beginPath()
            ctx.moveTo(0, -offset)
            ctx.lineTo(lengthPx, -offset)
            ctx.moveTo(0, -offset + 5)
            ctx.lineTo(0, -offset - 5)
            ctx.moveTo(lengthPx, -offset + 5)
            ctx.lineTo(lengthPx, -offset - 5)
            ctx.stroke()

            const text = `${Math.round(lengthMm)} mm`
            const textWidth = ctx.measureText(text).width
            ctx.fillStyle = "rgba(255, 255, 255, 0.8)"
            ctx.fillRect(lengthPx / 2 - textWidth / 2 - 2, -offset - 14, textWidth + 4, 14)
            ctx.fillStyle = "#333"
            ctx.fillText(text, lengthPx / 2, -offset - 2)

            // Bottom measurement
            ctx.textBaseline = "top"
            ctx.beginPath()
            ctx.moveTo(0, offset)
            ctx.lineTo(lengthPx, offset)
            ctx.moveTo(0, offset - 5)
            ctx.lineTo(0, offset + 5)
            ctx.moveTo(lengthPx, offset - 5)
            ctx.lineTo(lengthPx, offset + 5)
            ctx.stroke()

            ctx.fillStyle = "rgba(255, 255, 255, 0.8)"
            ctx.fillRect(lengthPx / 2 - textWidth / 2 - 2, offset + 2, textWidth + 4, 14)
            ctx.fillStyle = "#333"
            ctx.fillText(text, lengthPx / 2, offset + 2)

            ctx.restore()
          }
        }
      }
    }

    // Calculate and draw sub-areas if walls exist
    const walls = placedItems.filter(i => i.type === 'wall-segment' || i.type === 'separation-line');
    let subAreasDrawn = false;

    if (walls.length > 0) {
      // Grid resolution in mm (larger = faster but less accurate)
      const resolution = 25; // Increased resolution (smaller cells) for better accuracy
      const cols = Math.ceil(room.width / resolution);
      const rows = Math.ceil(room.height / resolution);
      const grid = new Int8Array(cols * rows).fill(0); // 0: unknown, 1: wall/outside, 2+: area id

      // Initialize grid: mark outside as 1
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const px = x * resolution + resolution / 2;
          const py = y * resolution + resolution / 2;
          // We need to check if this point is inside the room polygon
          // We can reuse isPointInRoom but we need to adapt it to work with raw coordinates
          // Or simpler: just check bounding box for now, but for L-shape we need polygon check.
          // Let's use the getRoomPolygon helper which returns vertices
          const vertices = getRoomPolygon(0, 0, room.width, room.height, room.shape);

          // Point in polygon check
          let inside = false;
          for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
            const xi = vertices[i].x, yi = vertices[i].y;
            const xj = vertices[j].x, yj = vertices[j].y;
            const intersect = ((yi > py) !== (yj > py)) &&
              (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
          }

          if (!inside) {
            grid[y * cols + x] = 1; // Outside
          }
        }
      }

      // Mark walls
      walls.forEach(wall => {
        const x0 = wall.x / resolution;
        const y0 = wall.y / resolution;
        const angle = wall.rotation * Math.PI / 180;
        const len = wall.width / resolution;
        const x1 = x0 + Math.cos(angle) * len;
        const y1 = y0 + Math.sin(angle) * len;

        const steps = Math.ceil(len * 2); // Ensure no gaps
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const cx = Math.floor(x0 + (x1 - x0) * t);
          const cy = Math.floor(y0 + (y1 - y0) * t);
          if (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
            grid[cy * cols + cx] = 1; // Wall
          }
        }
      });

      // Flood fill
      const areas: { id: number, count: number, sumX: number, sumY: number }[] = [];
      let currentId = 2;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (grid[y * cols + x] === 0) {
            const stack = [[x, y]];
            grid[y * cols + x] = currentId;
            let count = 0;
            let sumX = 0;
            let sumY = 0;

            while (stack.length > 0) {
              const [cx, cy] = stack.pop()!;
              count++;
              sumX += cx;
              sumY += cy;

              const neighbors = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
              for (const [nx, ny] of neighbors) {
                if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && grid[ny * cols + nx] === 0) {
                  grid[ny * cols + nx] = currentId;
                  stack.push([nx, ny]);
                }
              }
            }

            // Filter small noise areas (< 0.01 m2) - Lowered threshold to catch smaller areas
            if (count * resolution * resolution / 1000000 > 0.01) {
              areas.push({ id: currentId, count, sumX, sumY });
              currentId++;
            }
          }
        }
      }

      // Draw area labels
      if (areas.length > 0) {
        subAreasDrawn = true;
        areas.forEach((area, index) => {
          const areaM2 = (area.count * resolution * resolution) / 1000000;
          const centerX = (area.sumX / area.count) * resolution;
          const centerY = (area.sumY / area.count) * resolution;

          const labelX = roomX + centerX * scale;
          const labelY = roomY + centerY * scale;

          ctx.fillStyle = "#000";
          ctx.font = "14px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(`Area ${index + 1}`, labelX, labelY - 10);
          ctx.fillText(`${areaM2.toFixed(1)} m²`, labelX, labelY + 10);
        });
      }
    }

    if (!subAreasDrawn) {
      ctx.fillStyle = "#000"
      ctx.font = "14px sans-serif"
      ctx.textAlign = "center"
      ctx.fillText(room.name, roomX + roomWidthPx / 2, roomY + roomHeightPx / 2 - 10)
      ctx.fillText(`${room.area.toFixed(1)} m²`, roomX + roomWidthPx / 2, roomY + roomHeightPx / 2 + 10)
    }

    // Show measurements:
    // 1. Idle: Show all
    // 2. Resizing: Show only active/related/clicked
    // 3. Dragging Room: Show none
    if (roomInteraction !== 'drag') {
      const measurementOffset = 35 // Reduced offset to be closer to shape
      const lineExtension = 15

      ctx.strokeStyle = "#666"
      ctx.fillStyle = "#000"
      ctx.lineWidth = 1
      ctx.font = "12px sans-serif"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"

      edges.forEach((edge, index) => {
        const midX = (edge.start.x + edge.end.x) / 2
        const midY = (edge.start.y + edge.end.y) / 2
        const dx = edge.end.x - edge.start.x
        const dy = edge.end.y - edge.start.y
        const length = Math.sqrt(dx * dx + dy * dy)
        const lengthMM = Math.round(length / scale)

        // Calculate perpendicular direction (outwards for clockwise polygon)
        const perpX = dy / length
        const perpY = -dx / length

        // Filter: Only show measurements on UP (perpY < 0) and LEFT (perpX < 0) sides
        // unless the edge is actively being interacted with
        const isFacingUpOrLeft = perpY < -0.001 || perpX < -0.001

        // Show measurement if edge is active, clicked, or showDimensions is on
        // Also check for related edges (e.g. both sides of a corner/cut)
        const relatedEdges = clickedEdgeIndex >= 0 ? getRelatedEdges(room.shape, clickedEdgeIndex) : []
        const isRelated = relatedEdges.includes(index)

        const isIdle = roomInteraction === 'none';
        const isTargeted = index === activeEdgeIndex || index === clickedEdgeIndex || isRelated;

        // Apply direction filter only if not specifically targeted
        if (!isFacingUpOrLeft && !isTargeted) return

        if (isIdle || (isResizing && isTargeted) || showDimensions) {
          // Draw measurement line parallel to edge
          const offsetX = perpX * measurementOffset
          const offsetY = perpY * measurementOffset

          ctx.beginPath()
          ctx.moveTo(edge.start.x + offsetX, edge.start.y + offsetY)
          ctx.lineTo(edge.end.x + offsetX, edge.end.y + offsetY)
          ctx.strokeStyle = "#000" // Black lines as shown in reference image
          ctx.stroke()

          // Draw end caps (tick marks)
          ctx.beginPath()
          ctx.moveTo(
            edge.start.x + offsetX - (perpY * lineExtension) / 2,
            edge.start.y + offsetY + (perpX * lineExtension) / 2,
          )
          ctx.lineTo(
            edge.start.x + offsetX + (perpY * lineExtension) / 2,
            edge.start.y + offsetY - (perpX * lineExtension) / 2,
          )
          ctx.stroke()

          ctx.beginPath()
          ctx.moveTo(
            edge.end.x + offsetX - (perpY * lineExtension) / 2,
            edge.end.y + offsetY + (perpX * lineExtension) / 2,
          )
          ctx.lineTo(
            edge.end.x + offsetX + (perpY * lineExtension) / 2,
            edge.end.y + offsetY - (perpX * lineExtension) / 2,
          )
          ctx.stroke()

          // Extension lines removed to match requested style


          // Draw text
          const text = `${lengthMM} mm`
          const textMetrics = ctx.measureText(text)
          const padding = 6

          ctx.save()
          ctx.translate(midX + offsetX, midY + offsetY)
          const angle = Math.atan2(dy, dx)

          // Keep text upright
          if (angle > Math.PI / 2 || angle < -Math.PI / 2) {
            ctx.rotate(angle + Math.PI)
          } else {
            ctx.rotate(angle)
          }

          // White box with border
          ctx.fillStyle = "#fff"
          ctx.strokeStyle = "#000" // Black border for clicked edges
          ctx.lineWidth = 1
          ctx.fillRect(-textMetrics.width / 2 - padding, -12, textMetrics.width + padding * 2, 24)
          ctx.strokeRect(-textMetrics.width / 2 - padding, -12, textMetrics.width + padding * 2, 24)

          ctx.fillStyle = index === clickedEdgeIndex ? "#000" : (index === activeEdgeIndex ? "#0051BA" : "#111")
          ctx.font = (index === activeEdgeIndex || index === clickedEdgeIndex) ? "bold 12px sans-serif" : "12px sans-serif"
          ctx.fillText(text, 0, 0)

          ctx.restore()
        }
      })
    }
  }, [
    room,
    zoom,
    showGrid,
    showDimensions,
    canvasSize,
    placedItems,
    selectedItemId,
    waterSupplies,
    roomOffset,
    roomInteraction,
    activeEdgeIndex,
    activeCornerIndex,
    hoveredEdgeIndex,
    hoveredCornerIndex,
    tempDimensions,
    clickedEdgeIndex,
    slopedCeilings,
    activeTool,
    selectedWallId,
    tempWalls,
    wallStart,
    wallPreview,
    isDrawingWall,
    floorBgImage,
    itemInteraction,
    measureMode,
    measureSelection,
    dragAlignment,
  ])

  // Draw a simplified preview into the modal canvas (if present)
  useEffect(() => {
    if (activeTool !== "wall" && activeTool !== "separation" && activeTool !== "ceiling") return // Only draw when wall, separation or ceiling tool is active

    const modal = modalCanvasElement || modalCanvasRef.current
    if (!modal || !room) return

    // Draw immediately for smooth performance
    const ctx = modal.getContext("2d")
    if (!ctx) return

    const w = modal.clientWidth || modal.offsetWidth || 800
    const h = modal.clientHeight || modal.offsetHeight || 560

    if (w === 0 || h === 0) return

    modal.width = w
    modal.height = h

    // clear
    ctx.fillStyle = "#f7f7f7"
    ctx.fillRect(0, 0, w, h)

    // Calculate a fixed scale that makes the room fit nicely in the canvas
    // regardless of actual room dimensions (auto-fit with padding)
    const padding = 100 // pixels padding around the room
    const availableWidth = w - padding * 2
    const availableHeight = h - padding * 2

    const scaleX = availableWidth / room.width
    const scaleY = availableHeight / room.height
    const scale = Math.min(scaleX, scaleY, 0.25) // Cap at 0.25 max scale

    const roomWidthPx = room.width * scale
    const roomHeightPx = room.height * scale

    // Center position
    const roomX = (w - roomWidthPx) / 2
    const roomY = (h - roomHeightPx) / 2

    // Draw room shape with proper polygon
    const vertices = getRoomPolygon(roomX, roomY, roomWidthPx, roomHeightPx, room.shape)

    ctx.fillStyle = "#f5dcc4"
    ctx.strokeStyle = "#b0b0b0"
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(vertices[0].x, vertices[0].y)
    for (let i = 1; i < vertices.length; i++) {
      ctx.lineTo(vertices[i].x, vertices[i].y)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Draw subtle grid inside the room shape for better visual reference
    ctx.save()
    ctx.clip() // Clip to room shape
    ctx.strokeStyle = "rgba(0, 0, 0, 0.05)"
    ctx.lineWidth = 1
    const gridSpacing = 50 // pixels
    for (let x = roomX; x <= roomX + roomWidthPx; x += gridSpacing) {
      ctx.beginPath()
      ctx.moveTo(x, roomY)
      ctx.lineTo(x, roomY + roomHeightPx)
      ctx.stroke()
    }
    for (let y = roomY; y <= roomY + roomHeightPx; y += gridSpacing) {
      ctx.beginPath()
      ctx.moveTo(roomX, y)
      ctx.lineTo(roomX + roomWidthPx, y)
      ctx.stroke()
    }
    ctx.restore()

    // Draw sloped ceiling bands / preview in the modal canvas.
    drawSlopedCeilings2D(
      ctx,
      vertices,
      scale,
      slopedCeilings,
      activeTool === "ceiling" ? selectedWallId : null,
    )

    // Draw Indicators (Circles) - ONLY when tool is active
    if (activeTool === "ceiling") {
      // Highlight Selected Wall
      if (selectedWallId) {
        const idx = parseInt(selectedWallId)
        if (!isNaN(idx) && idx >= 0 && idx < vertices.length) {
          const p1 = vertices[idx]
          const p2 = vertices[(idx + 1) % vertices.length]

          ctx.strokeStyle = "#3b82f6" // Blue
          ctx.lineWidth = 4
          ctx.beginPath()
          ctx.moveTo(p1.x, p1.y)
          ctx.lineTo(p2.x, p2.y)
          ctx.stroke()
        }
      }

      // Draw Indicators (Circles) on each wall edge
      vertices.forEach((p1, i) => {
        const p2 = vertices[(i + 1) % vertices.length]
        const midX = (p1.x + p2.x) / 2
        const midY = (p1.y + p2.y) / 2

        // Draw circle shadow/border
        ctx.beginPath()
        ctx.arc(midX, midY, 12, 0, Math.PI * 2)
        ctx.fillStyle = "rgba(0, 0, 0, 0.1)"
        ctx.fill()

        // Draw white circle
        ctx.beginPath()
        ctx.arc(midX, midY, 10, 0, Math.PI * 2)
        ctx.fillStyle = "#ffffff"
        ctx.fill()
        ctx.strokeStyle = "#e5e7eb" // Light gray border
        ctx.lineWidth = 1
        ctx.stroke()
      })
    }

    // Draw existing walls (placedItems of type 'wall-segment')
    const existingWalls = placedItems.filter(item => item.type === 'wall-segment');
    existingWalls.forEach(wall => {
      const wallX = roomX + wall.x * scale;
      const wallY = roomY + wall.y * scale;
      const wallWidth = wall.width * scale;
      const wallHeight = wall.height * scale;

      ctx.save();
      ctx.translate(wallX, wallY);
      ctx.rotate((wall.rotation * Math.PI) / 180);

      // Draw wall
      ctx.fillStyle = "#9ca3af";
      ctx.strokeStyle = "#6b7280";
      ctx.lineWidth = 3;
      ctx.fillRect(0, -wallHeight / 2, wallWidth, wallHeight);
      ctx.strokeRect(0, -wallHeight / 2, wallWidth, wallHeight);

      ctx.restore();
    });

    // Calculate and draw sub-areas if walls exist (including temp walls)
    const allWalls = [...existingWalls];
    // Add temp walls to calculation if needed, but temp walls are just lines, not placedItems yet.
    // For accurate preview, we should ideally include temp walls in the area calculation, 
    // but let's start with existing walls to match the main view.

    let subAreasDrawn = false;

    if (allWalls.length > 0) {
      // Grid resolution in mm (larger = faster but less accurate)
      const resolution = 50;
      const cols = Math.ceil(room.width / resolution);
      const rows = Math.ceil(room.height / resolution);
      const grid = new Int8Array(cols * rows).fill(0); // 0: unknown, 1: wall/outside, 2+: area id

      // Initialize grid: mark outside as 1
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const px = x * resolution + resolution / 2;
          const py = y * resolution + resolution / 2;

          const vertices = getRoomPolygon(0, 0, room.width, room.height, room.shape);

          // Point in polygon check
          let inside = false;
          for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
            const xi = vertices[i].x, yi = vertices[i].y;
            const xj = vertices[j].x, yj = vertices[j].y;
            const intersect = ((yi > py) !== (yj > py)) &&
              (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
          }

          if (!inside) {
            grid[y * cols + x] = 1; // Outside
          }
        }
      }

      // Mark walls
      allWalls.forEach(wall => {
        const x0 = wall.x / resolution;
        const y0 = wall.y / resolution;
        const angle = wall.rotation * Math.PI / 180;
        const len = wall.width / resolution;
        const x1 = x0 + Math.cos(angle) * len;
        const y1 = y0 + Math.sin(angle) * len;

        const steps = Math.ceil(len * 2); // Ensure no gaps
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const cx = Math.floor(x0 + (x1 - x0) * t);
          const cy = Math.floor(y0 + (y1 - y0) * t);
          if (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
            grid[cy * cols + cx] = 1; // Wall
          }
        }
      });

      // Flood fill
      const areas: { id: number, count: number, sumX: number, sumY: number }[] = [];
      let currentId = 2;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (grid[y * cols + x] === 0) {
            const stack = [[x, y]];
            grid[y * cols + x] = currentId;
            let count = 0;
            let sumX = 0;
            let sumY = 0;

            while (stack.length > 0) {
              const [cx, cy] = stack.pop()!;
              count++;
              sumX += cx;
              sumY += cy;

              const neighbors = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
              for (const [nx, ny] of neighbors) {
                if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && grid[ny * cols + nx] === 0) {
                  grid[ny * cols + nx] = currentId;
                  stack.push([nx, ny]);
                }
              }
            }

            // Filter small noise areas (< 0.1 m2)
            if (count * resolution * resolution / 1000000 > 0.1) {
              areas.push({ id: currentId, count, sumX, sumY });
              currentId++;
            }
          }
        }
      }

      // Draw area labels
      if (areas.length > 0) {
        subAreasDrawn = true;
        areas.forEach((area, index) => {
          const areaM2 = (area.count * resolution * resolution) / 1000000;
          const centerX = (area.sumX / area.count) * resolution;
          const centerY = (area.sumY / area.count) * resolution;

          const labelX = roomX + centerX * scale;
          const labelY = roomY + centerY * scale;

          ctx.fillStyle = "#000";
          ctx.font = "14px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(`Area ${index + 1}`, labelX, labelY - 10);
          ctx.fillText(`${areaM2.toFixed(1)} m²`, labelX, labelY + 10);
        });
      }
    }

    if (!subAreasDrawn) {
      // Draw room label (Area name and size)
      ctx.fillStyle = "#111"
      ctx.font = "14px system-ui, -apple-system, sans-serif"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      const areaText = room.name || "Area 1"
      const areaSize = `${Math.round(room.area)} m²`
      ctx.fillText(areaText, roomX + roomWidthPx / 2, roomY + roomHeightPx / 2 - 10)
      ctx.fillText(areaSize, roomX + roomWidthPx / 2, roomY + roomHeightPx / 2 + 10)
    }

    // Draw interior lines for specific shapes
    if (room.shape === "open-l") {
      ctx.strokeStyle = "#666"
      ctx.lineWidth = 2
      ctx.setLineDash([10, 5])
      ctx.beginPath()
      ctx.moveTo(roomX, roomY + roomHeightPx * 0.5)
      ctx.lineTo(roomX + roomWidthPx, roomY + roomHeightPx * 0.5)
      ctx.stroke()
      ctx.setLineDash([])
    } else if (room.shape === "rectangle") {
      ctx.strokeStyle = "#666"
      ctx.lineWidth = 2
      ctx.setLineDash([10, 5])
      ctx.beginPath()
      ctx.moveTo(roomX + roomWidthPx * 0.5, roomY)
      ctx.lineTo(roomX + roomWidthPx * 0.5, roomY + roomHeightPx)
      ctx.stroke()
      ctx.setLineDash([])
    }



    // Draw water supplies if any
    waterSupplies.forEach((supply) => {
      const supplyX = roomX + supply.x * scale
      const supplyY = roomY + supply.y * scale
      ctx.fillStyle = "#3b82f6"
      ctx.beginPath()
      ctx.arc(supplyX, supplyY, 4, 0, Math.PI * 2)
      ctx.fill()
    })

    // Draw clickable corner points for visual reference
    vertices.forEach((vertex, idx) => {
      ctx.fillStyle = "#999"
      ctx.beginPath()
      ctx.arc(vertex.x, vertex.y, 4, 0, Math.PI * 2)
      ctx.fill()
    })

    // draw temp walls scaled with proper wall thickness
    if (tempWalls.length > 0) {
      const isSeparation = activeTool === "separation"
      ctx.strokeStyle = isSeparation ? "#9ca3af" : "#9ca3af"
      ctx.lineWidth = isSeparation ? 2 : 8
      ctx.lineCap = "round"
      tempWalls.forEach((seg, index) => {
        const sx = roomX + seg.start.x * scale
        const sy = roomY + seg.start.y * scale
        const ex = roomX + seg.end.x * scale
        const ey = roomY + seg.end.y * scale
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(ex, ey)
        ctx.stroke()

        // Draw wall end points
        ctx.fillStyle = "#9ca3af"
        ctx.beginPath()
        ctx.arc(sx, sy, 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(ex, ey, 5, 0, Math.PI * 2)
        ctx.fill()
      })
    }

    // Draw wall start point if currently drawing
    if (wallStart && isDrawingWall) {
      const isSeparation = activeTool === "separation"
      const sx = roomX + wallStart.x * scale
      const sy = roomY + wallStart.y * scale
      ctx.fillStyle = isSeparation ? "#9ca3af" : "#60a5fa"
      ctx.beginPath()
      ctx.arc(sx, sy, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = "#fff"
      ctx.lineWidth = 2
      ctx.stroke()
    }

    // preview
    if (wallStart && wallPreview) {
      const isSeparation = activeTool === "separation"
      const sx = roomX + wallStart.x * scale
      const sy = roomY + wallStart.y * scale
      const ex = roomX + wallPreview.x * scale
      const ey = roomY + wallPreview.y * scale

      ctx.save()
      ctx.strokeStyle = isSeparation ? "#9ca3af" : "#60a5fa"
      ctx.lineWidth = isSeparation ? 2 : 8
      ctx.lineCap = "butt"
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(ex, ey)
      ctx.stroke()
      ctx.restore()

      // Draw preview end point
      ctx.fillStyle = isSeparation ? "#9ca3af" : "#60a5fa"
      ctx.beginPath()
      ctx.arc(ex, ey, 4, 0, Math.PI * 2)
      ctx.fill()

      // Draw measurements
      // Show measurements for both walls and separation lines during drawing
      if (true) {
        const dx = ex - sx
        const dy = ey - sy
        const lengthPx = Math.sqrt(dx * dx + dy * dy)
        const lengthMm = Math.sqrt(Math.pow(wallPreview.x - wallStart.x, 2) + Math.pow(wallPreview.y - wallStart.y, 2))

        if (lengthPx > 20) {
          const angle = Math.atan2(dy, dx)
          const offset = 30

          ctx.save()
          ctx.translate(sx, sy)
          ctx.rotate(angle)

          ctx.strokeStyle = "#333"
          ctx.lineWidth = 1
          ctx.fillStyle = "#333"
          ctx.font = "12px sans-serif"
          ctx.textAlign = "center"

          // Top measurement
          ctx.textBaseline = "bottom"
          ctx.beginPath()
          ctx.moveTo(0, -offset)
          ctx.lineTo(lengthPx, -offset)
          ctx.moveTo(0, -offset + 5)
          ctx.lineTo(0, -offset - 5)
          ctx.moveTo(lengthPx, -offset + 5)
          ctx.lineTo(lengthPx, -offset - 5)
          ctx.stroke()

          const text = `${Math.round(lengthMm)} mm`
          const textWidth = ctx.measureText(text).width
          ctx.fillStyle = "rgba(255, 255, 255, 0.8)"
          ctx.fillRect(lengthPx / 2 - textWidth / 2 - 2, -offset - 14, textWidth + 4, 14)
          ctx.fillStyle = "#333"
          ctx.fillText(text, lengthPx / 2, -offset - 2)

          // Bottom measurement
          ctx.textBaseline = "top"
          ctx.beginPath()
          ctx.moveTo(0, offset)
          ctx.lineTo(lengthPx, offset)
          ctx.moveTo(0, offset - 5)
          ctx.lineTo(0, offset + 5)
          ctx.moveTo(lengthPx, offset - 5)
          ctx.lineTo(lengthPx, offset + 5)
          ctx.stroke()

          ctx.fillStyle = "rgba(255, 255, 255, 0.8)"
          ctx.fillRect(lengthPx / 2 - textWidth / 2 - 2, offset + 2, textWidth + 4, 14)
          ctx.fillStyle = "#333"
          ctx.fillText(text, lengthPx / 2, offset + 2)

          ctx.restore()
        }
      }
    }

  }, [room, tempWalls, wallStart, wallPreview, isDrawingWall, waterSupplies, slopedCeilings, activeTool, forceRedraw, modalCanvasElement, selectedWallId])

  // Force redraw when activeTool changes to "wall"
  useEffect(() => {
    if (activeTool === "wall" || activeTool === "separation") {
      setForceRedraw(prev => prev + 1)
    }
  }, [activeTool])

  // Helper function to check if a point is inside the room polygon
  const isPointInRoom = (
    px: number,
    py: number,
    roomX: number,
    roomY: number,
    roomWidthPx: number,
    roomHeightPx: number,
    shape: string
  ): boolean => {
    const vertices = getRoomPolygon(roomX, roomY, roomWidthPx, roomHeightPx, shape)

    // First check if point is strictly inside using ray casting
    let inside = false
    for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
      const xi = vertices[i].x, yi = vertices[i].y
      const xj = vertices[j].x, yj = vertices[j].y

      const intersect = ((yi > py) !== (yj > py)) &&
        (px < (xj - xi) * (py - yi) / (yj - yi) + xi)
      if (intersect) inside = !inside
    }

    // If inside, return true
    if (inside) return true

    // Also check if point is near any edge (within 15 pixels) - allows clicking on edges
    const edgeThreshold = 15
    for (let i = 0; i < vertices.length; i++) {
      const start = vertices[i]
      const end = vertices[(i + 1) % vertices.length]

      const dx = end.x - start.x
      const dy = end.y - start.y
      const length = Math.sqrt(dx * dx + dy * dy)

      if (length === 0) continue

      // Calculate distance from point to line segment
      const t = Math.max(0, Math.min(1, ((px - start.x) * dx + (py - start.y) * dy) / (length * length)))
      const projX = start.x + t * dx
      const projY = start.y + t * dy
      const dist = Math.sqrt((px - projX) ** 2 + (py - projY) ** 2)

      if (dist < edgeThreshold) return true
    }

    return false
  }

  // Attach interaction handlers to the modal canvas so users can click-to-start
  // and click-to-end wall segments inside the Add Wall modal. This keeps the
  // wall state centralized in this component (tempWalls, wallStart, etc.).
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to cancel current wall drawing
      if (e.key === 'Escape' && isDrawingWall) {
        setIsDrawingWall(false)
        setWallStart(null)
        setWallPreview(null)
      }
      // Escape also leaves the measure tool and clears its selection.
      if (e.key === 'Escape' && measureMode) {
        setMeasureMode(false)
        setMeasureSelection([])
      }
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isDrawingWall, measureMode, setMeasureMode, setMeasureSelection])

  const getRoomInteractionType = (
    x: number,
    y: number,
    roomX: number,
    roomY: number,
    roomWidthPx: number,
    roomHeightPx: number,
  ): RoomInteraction => {
    const handleSize = 12

    if (Math.abs(x - roomX) < handleSize && Math.abs(y - roomY) < handleSize) return "resize-top-left"
    if (Math.abs(x - (roomX + roomWidthPx)) < handleSize && Math.abs(y - roomY) < handleSize) return "resize-top-right"
    if (Math.abs(x - roomX) < handleSize && Math.abs(y - (roomY + roomHeightPx)) < handleSize)
      return "resize-bottom-left"
    if (Math.abs(x - (roomX + roomWidthPx)) < handleSize && Math.abs(y - (roomY + roomHeightPx)) < handleSize)
      return "resize-bottom-right"

    if (Math.abs(y - roomY) < handleSize && x > roomX && x < roomX + roomWidthPx) return "resize-top"
    if (Math.abs(x - (roomX + roomWidthPx)) < handleSize && y > roomY && y < roomY + roomHeightPx) return "resize-right"
    if (Math.abs(y - (roomY + roomHeightPx)) < handleSize && x > roomX && x < roomX + roomWidthPx)
      return "resize-bottom"
    if (Math.abs(x - roomX) < handleSize && y > roomY && y < roomY + roomHeightPx) return "resize-left"

    if (x >= roomX && x <= roomX + roomWidthPx && y >= roomY && y <= roomY + roomHeightPx) return "drag"

    return "none"
  }

  const getCursor = (interaction: RoomInteraction): string => {
    // If wall drawing tool is active, prefer a pencil-style cursor (fallback to crosshair)
    const tool = usePlannerStore.getState().activeTool || ""
    if (tool === "wall" || tool === "separation") return "crosshair"

    // For resize interactions, we need to check the active edge/corner to return the correct cursor
    // This is a bit tricky because interaction state doesn't carry the index, but we have activeEdgeIndex/activeCornerIndex in state

    if (interaction === "resize-edge" && activeEdgeIndex >= 0 && room) {
      const direction = getEdgeResizeDirection(room.shape, activeEdgeIndex)
      if (direction === 'top' || direction === 'bottom') return "ns-resize"
      if (direction === 'left' || direction === 'right') return "ew-resize"
      if (direction === 'top-right') return "nesw-resize"
      return "default"
    }

    if (interaction === "resize-corner" && activeCornerIndex >= 0 && room) {
      const direction = getCornerResizeDirection(room.shape, activeCornerIndex)
      if (direction === 'tl' || direction === 'br') return "nwse-resize"
      if (direction === 'tr' || direction === 'bl') return "nesw-resize"
      return "default"
    }

    switch (interaction) {
      case "drag":
        return "move"
      case "resize-top":
      case "resize-bottom":
        return "ns-resize"
      case "resize-left":
      case "resize-right":
        return "ew-resize"
      case "resize-top-left":
      case "resize-bottom-right":
        return "nwse-resize"
      case "resize-top-right":
      case "resize-bottom-left":
        return "nesw-resize"
      default:
        return "crosshair"
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    if (!room || !canvasRef.current) return

    const itemType = e.dataTransfer.getData("itemType")
    if (!itemType) return

    // A roof window only makes sense on a sloped ceiling. Block the drop even
    // if the drag data came from somewhere other than the Openings panel.
    if (itemType.toLowerCase().includes("roof window") && slopedCeilings.length === 0) {
      return
    }

    // Cabinets carry their own footprint and catalog reference when dragged.
    const requestedWidth = Number.parseFloat(e.dataTransfer.getData("itemWidth"))
    const requestedHeight = Number.parseFloat(e.dataTransfer.getData("itemHeight"))
    const productRef = e.dataTransfer.getData("itemRef") || undefined

    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    const scale = 0.15 * zoom
    const roomWidthPx = room.width * scale
    const roomHeightPx = room.height * scale
    const roomX = (canvas.width - roomWidthPx) / 2
    const roomY = (canvas.height - roomHeightPx) / 2

    const roomRelX = (x - roomX) / scale
    const roomRelY = (y - roomY) / scale

    if (roomRelX < 0 || roomRelX > room.width || roomRelY < 0 || roomRelY > room.height) {
      return
    }

    const snapSize = 50 // Better snap for furniture
    const snappedX = Math.round(roomRelX / snapSize) * snapSize
    const snappedY = Math.round(roomRelY / snapSize) * snapSize

    let width = 600
    let height = 600

    if (itemType === "Box object") {
      width = 1500 // Big white square (approx large furniture/island)
      height = 1000
    } else if (itemType === "Column square") {
      width = 300 // Small square
      height = 300
    } else if (itemType === "Column round") {
      width = 300 // Small circle
      height = 300
    } else if (itemType === "Double electric socket" || itemType === "Double light switch") {
      width = 120
      height = 20
    } else if (itemType === "Single electric socket" || itemType === "Single light switch") {
      width = 60
      height = 20
    } else if (itemType === "Radiator") {
      width = 800
      height = 30
    } else if (itemType === "Air vent") {
      width = 300
      height = 50
    } else if (itemType === "floor drain") {
      width = 200
      height = 200
    } else if (itemType.toLowerCase().includes("gas pipe")) {
      width = 1000
      height = 40
      // If it's explicitly vertical, we could rotate it, but usually width/height swap is better for visual consistency if rotation is 0
      if (itemType.toLowerCase().includes("vertical")) {
        // Swap for vertical defaults? Or just rely on user rotating?
        // Let's swap to be helpful
        const temp = width; width = height; height = temp;
      }
    } else if (itemType.toLowerCase().includes("water pipe")) {
      width = 300
      height = 150
    } else if (itemType.toLowerCase().includes("pipe")) {
      // Generic pipe
      width = 1000
      height = 30
      if (itemType.toLowerCase().includes("vertical")) {
        const temp = width; width = height; height = temp;
      }
    } else if (itemType === "Double window") {
      width = 1200
      height = 200 // Wall thickness
    } else if (itemType === "Single window") {
      width = 800
      height = 200
    } else if (itemType === "Roof Window") {
      width = 1200
      height = 200
    } else if (itemType === "Non opening window") {
      width = 1000
      height = 200
    } else if (["Double Interior door", "Patio Door"].includes(itemType)) {
      width = 1600
      height = 200
    } else if (itemType === "Simple door") {
      width = 900
      height = 200
    }

    if (Number.isFinite(requestedWidth) && requestedWidth > 0) width = requestedWidth
    if (Number.isFinite(requestedHeight) && requestedHeight > 0) height = requestedHeight

    const newItem: PlacedItem = {
      id: `item-${Date.now()}`,
      type: itemType,
      x: snappedX,
      y: snappedY,
      rotation: 0,
      width,
      height,
      productRef,
    }

    // Keep furniture inside the room and snap cabinets to the nearest wall.
    const isStructural =
      newItem.type === "wall-segment" || newItem.type === "separation-line" || isOpeningItem(newItem)
    const placedItem = isStructural
      ? newItem
      : {
          ...newItem,
          ...getPlacementForItem(room, newItem, placedItems, { x: roomRelX, y: roomRelY }),
        }

    addPlacedItem(placedItem)
    setSelectedItemId(placedItem.id)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "copy"
  }

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (!room || !canvasRef.current) return

    setDragAlignment(null)

    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    const scale = 0.15 * zoom
    const roomWidthPx = room.width * scale
    const roomHeightPx = room.height * scale
    const roomX = roomOffset.x || (canvas.width - roomWidthPx) / 2
    const roomY = roomOffset.y || (canvas.height - roomHeightPx) / 2

    // Measure tool: clicks pick items instead of starting a drag, resize or
    // wall interaction. A third pick replaces the oldest of the two points.
    if (measureMode) {
      let hitId: string | null = null
      for (let i = placedItems.length - 1; i >= 0; i--) {
        const item = placedItems[i]
        const itemX = roomX + item.x * scale
        const itemY = roomY + item.y * scale
        const itemWidth = item.width * scale
        const itemHeight = item.height * scale
        let isHit = false

        if (item.type === "wall-segment" || item.type === "separation-line") {
          const angle = (item.rotation * Math.PI) / 180
          const dx = x - itemX
          const dy = y - itemY
          const localX = dx * Math.cos(-angle) - dy * Math.sin(-angle)
          const localY = dx * Math.sin(-angle) + dy * Math.cos(-angle)
          isHit = localX >= -10 && localX <= itemWidth + 10 &&
            localY >= -itemHeight / 2 - 10 && localY <= itemHeight / 2 + 10
        } else {
          const cx = itemX + itemWidth / 2
          const cy = itemY + itemHeight / 2
          const p = rotatePoint(x, y, cx, cy, -item.rotation)
          isHit = Math.abs(p.x - cx) <= itemWidth / 2 && Math.abs(p.y - cy) <= itemHeight / 2
        }

        if (isHit) {
          hitId = item.id
          break
        }
      }

      if (hitId) {
        setMeasureSelection(
          measureSelection.includes(hitId)
            ? measureSelection.filter((id) => id !== hitId)
            : [...measureSelection, hitId].slice(-2),
        )
      } else {
        setMeasureSelection([])
      }
      return
    }

    const vertices = getRoomPolygon(roomX, roomY, roomWidthPx, roomHeightPx, room.shape)
    const edges = getPolygonEdges(vertices)

    for (let i = 0; i < vertices.length; i++) {
      if (isNearCorner(x, y, vertices[i])) {
        setRoomInteraction("resize-corner")
        setActiveCornerIndex(i)
        setCursorPosition({ x, y })
        setInitialRoomPosition({ x: roomX, y: roomY })
        setInitialRoomDimensions({ width: room.width, height: room.height })
        setSelectedItemId(null)
        // setClickedEdgeIndex(-1) // Keep clicked edge selected so we can see measurements while resizing corner
        setHasMouseMoved(false) // Reset mouse moved flag
        return
      }
    }

    for (const edge of edges) {
      if (isNearEdge(x, y, edge)) {
        // Set clicked edge to show measurement
        setClickedEdgeIndex(edge.index)

        // Also prepare for potential resize
        setRoomInteraction("resize-edge")
        setActiveEdgeIndex(edge.index)
        setCursorPosition({ x, y })
        setInitialRoomPosition({ x: roomX, y: roomY })
        setInitialRoomDimensions({ width: room.width, height: room.height })
        setSelectedItemId(null)
        setHasMouseMoved(false) // Reset mouse moved flag
        return
      }
    }

    // Check for Item Handles first (if item selected)
    if (selectedItemId) {
      const item = placedItems.find((i) => i.id === selectedItemId)
      if (item && item.type !== "wall-segment" && item.type !== "separation-line") {
        const { handles } = getHandlePositions(item, roomX, roomY, scale)
        const handleRadius = 8

        // Check rotation handle (circular arrow to the right of the item)
        const rotDist = Math.sqrt((x - handles.rotateSide.x) ** 2 + (y - handles.rotateSide.y) ** 2)
        if (rotDist <= handleRadius + 4) {
          setItemInteraction("rotate")
          setInteractionStart({ mouse: { x, y }, item: { ...item } })
          return
        }

        // Check resize handles
        for (const [key, pos] of Object.entries(handles)) {
          if (key === "rotateSide") continue
          const dist = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2)
          if (dist <= handleRadius) {
            setItemInteraction(`resize-${key}` as ItemInteraction)
            setInteractionStart({ mouse: { x, y }, item: { ...item } })
            return
          }
        }
      }
    }

    for (let i = placedItems.length - 1; i >= 0; i--) {
      const item = placedItems[i]
      const itemX = roomX + item.x * scale
      const itemY = roomY + item.y * scale
      const itemWidth = item.width * scale
      const itemHeight = item.height * scale

      let isHit = false

      if (item.type === "wall-segment" || item.type === "separation-line") {
        // For wall segments, check if click is near the rotated line
        const angle = (item.rotation * Math.PI) / 180
        const dx = x - itemX
        const dy = y - itemY

        // Rotate click point to wall's local coordinate system
        const localX = dx * Math.cos(-angle) - dy * Math.sin(-angle)
        const localY = dx * Math.sin(-angle) + dy * Math.cos(-angle)

        // Check if click is within wall bounds (extending from origin)
        isHit = localX >= -10 && localX <= itemWidth + 10 &&
          localY >= -itemHeight / 2 - 10 && localY <= itemHeight / 2 + 10
      } else {
        // Regular rectangular hit detection for other items
        // We need to check rotated bounds for accurate selection
        const cx = itemX + itemWidth / 2
        const cy = itemY + itemHeight / 2
        const p = rotatePoint(x, y, cx, cy, -item.rotation)

        // In local unrotated space, item is centered at cx, cy with width/height
        isHit = Math.abs(p.x - cx) <= itemWidth / 2 && Math.abs(p.y - cy) <= itemHeight / 2
      }

      if (isHit) {
        const currentTool = usePlannerStore.getState().activeTool
        if (currentTool === "wall" || currentTool === "separation") {
          continue
        }

        setSelectedItemId(item.id)
        // Start Dragging
        setItemInteraction("drag")
        setInteractionStart({ mouse: { x, y }, item: { ...item } })
        setClickedEdgeIndex(-1) // Clear clicked edge when selecting an item
        return
      }
    }

    const ctx = canvas.getContext("2d")
    if (ctx) {
      ctx.beginPath()
      ctx.moveTo(vertices[0].x, vertices[0].y)
      for (let i = 1; i < vertices.length; i++) {
        ctx.lineTo(vertices[i].x, vertices[i].y)
      }
      ctx.closePath()

      if (ctx.isPointInPath(x, y)) {
        // If wall tool is active, start a drawing sequence
        const currentTool = usePlannerStore.getState().activeTool
        if (currentTool === "wall" || currentTool === "separation") {
          const roomRelX = (x - roomX) / (0.15 * zoom)
          const roomRelY = (y - roomY) / (0.15 * zoom)
          setIsDrawingWall(true)
          setWallStart({ x: Math.max(0, Math.min(room.width, Math.round(roomRelX))), y: Math.max(0, Math.min(room.height, Math.round(roomRelY))) })
          setWallPreview(null)
          setSelectedItemId(null)
          setClickedEdgeIndex(-1) // Clear clicked edge when drawing walls
          return
        }

        // Only deselect if we clicked empty space in room and weren't interacting with an item
        if (!selectedItemId) {
          setRoomInteraction("drag")
          setCursorPosition({ x, y })
          setInitialRoomPosition({ x: roomX, y: roomY })
          setClickedEdgeIndex(-1) // Clear clicked edge when clicking empty space
        } else {
          // Deselect if clicked on room background away from item
          setSelectedItemId(null)
          setClickedEdgeIndex(-1) // Clear clicked edge when deselecting
        }
        return
      }
    }

    setSelectedItemId(null)
    setClickedEdgeIndex(-1) // Clear clicked edge when clicking outside room
  }

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!room || !canvasRef.current) return

    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    const scale = 0.15 * zoom
    const displayWidth = tempDimensions?.width || room.width
    const displayHeight = tempDimensions?.height || room.height
    const roomWidthPx = displayWidth * scale
    const roomHeightPx = displayHeight * scale
    const roomX = roomOffset.x || (canvas.width - roomWidthPx) / 2
    const roomY = roomOffset.y || (canvas.height - roomHeightPx) / 2

    // Handle Item Interaction
    if (itemInteraction !== "none" && interactionStart && selectedItemId) {
      const item = interactionStart.item
      const dx = x - interactionStart.mouse.x
      const dy = y - interactionStart.mouse.y
      const scaleInverse = 1 / scale

      if (itemInteraction === "drag") {
        const newX = item.x + dx * scaleInverse
        const newY = item.y + dy * scaleInverse
        const constrained = clampItemToRoom(room, item, ROOM_WALL_MARGIN_MM, snapToGrid(newX), snapToGrid(newY))

        updatePlacedItem(item.id, constrained)

        // Detect when the item is flush against a room wall so the renderer
        // can show a subtle dashed alignment guide.
        const mmVertices = getRoomPolygon(0, 0, room.width, room.height, room.shape)
        const mmEdges = getPolygonEdges(mmVertices)
        const centerX = constrained.x + item.width / 2
        const centerY = constrained.y + item.height / 2
        const rad = (item.rotation * Math.PI) / 180
        const cos = Math.cos(rad)
        const sin = Math.sin(rad)
        const hw = item.width / 2
        const hh = item.height / 2
        const corners = [
          [-hw, -hh],
          [hw, -hh],
          [hw, hh],
          [-hw, hh],
        ].map(([lx, ly]) => ({
          x: centerX + lx * cos - ly * sin,
          y: centerY + lx * sin + ly * cos,
        }))
        const threshold = ROOM_WALL_MARGIN_MM * 1.5

        let aligned: {
          itemId: string
          edge: { start: { x: number; y: number }; end: { x: number; y: number } }
          point: { x: number; y: number }
        } | null = null
        let bestScore = Infinity

        for (const edge of mmEdges) {
          const edgeDx = edge.end.x - edge.start.x
          const edgeDy = edge.end.y - edge.start.y
          const length = Math.hypot(edgeDx, edgeDy)
          if (length === 0) continue

          const dists = corners.map((corner) => {
            const t = Math.max(
              0,
              Math.min(
                1,
                ((corner.x - edge.start.x) * edgeDx + (corner.y - edge.start.y) * edgeDy) / (length * length),
              ),
            )
            return Math.hypot(
              corner.x - (edge.start.x + t * edgeDx),
              corner.y - (edge.start.y + t * edgeDy),
            )
          })

          // Two adjacent footprint corners near the wall means one side is flush.
          const isFlush = [0, 1, 2, 3].some(
            (i) => dists[i] <= threshold && dists[(i + 1) % 4] <= threshold,
          )
          if (!isFlush) continue

          const score = Math.min(...dists)
          if (score < bestScore) {
            bestScore = score
            const t = Math.max(
              0,
              Math.min(1, ((centerX - edge.start.x) * edgeDx + (centerY - edge.start.y) * edgeDy) / (length * length)),
            )
            aligned = {
              itemId: item.id,
              edge: { start: { ...edge.start }, end: { ...edge.end } },
              point: { x: edge.start.x + t * edgeDx, y: edge.start.y + t * edgeDy },
            }
          }
        }
        setDragAlignment(aligned)
      } else if (itemInteraction === "rotate") {
        const itemCx = roomX + (item.x + item.width / 2) * scale
        const itemCy = roomY + (item.y + item.height / 2) * scale

        const angle = Math.atan2(y - itemCy, x - itemCx) * (180 / Math.PI) + 90
        const snappedAngle = Math.round(angle / 15) * 15
        const rotation = (snappedAngle + 360) % 360
        const constrained = clampItemToRoom(room, { ...item, rotation }, ROOM_WALL_MARGIN_MM, item.x, item.y)

        updatePlacedItem(item.id, { rotation, ...constrained })
      } else if (itemInteraction.startsWith("resize")) {
        // Convert delta to local space
        const rad = -(item.rotation * Math.PI) / 180
        const localDx = (dx * Math.cos(rad) - dy * Math.sin(rad)) * scaleInverse
        const localDy = (dx * Math.sin(rad) + dy * Math.cos(rad)) * scaleInverse

        let newW = item.width
        let newH = item.height
        let newX = item.x
        let newY = item.y

        // Calculate new dimensions and position based on handle
        // Note: item.x/y is top-left. When resizing, we may need to shift x/y to keep opposite side fixed.
        // But since we rotate around center, it's easier to think about center shift.
        // Let's calculate change in width/height first.

        const type = itemInteraction.replace("resize-", "")

        let dW = 0
        let dH = 0
        let shiftX = 0 // Local shift
        let shiftY = 0 // Local shift

        if (type.includes("e")) { dW = localDx; shiftX = localDx / 2 }
        if (type.includes("w")) { dW = -localDx; shiftX = -localDx / 2 }
        if (type.includes("s")) { dH = localDy; shiftY = localDy / 2 }
        if (type.includes("n")) { dH = -localDy; shiftY = -localDy / 2 }

        // Proportional resizing for corners
        if (type.length === 2) { // ne, nw, se, sw
          // TODO: Implement strict proportional if needed, for now free resize is often better for furniture
          // Unless user holds shift? The prompt says "Corner handles must resize proportionally"
          // Let's enforce aspect ratio
          const ratio = item.width / item.height
          if (Math.abs(dW) > Math.abs(dH)) {
            dH = dW / ratio
          } else {
            dW = dH * ratio
          }

          // Re-calculate shifts based on enforced dW/dH
          shiftX = 0; shiftY = 0
          if (type.includes("e")) shiftX = dW / 2
          if (type.includes("w")) shiftX = -dW / 2
          if (type.includes("s")) shiftY = dH / 2
          if (type.includes("n")) shiftY = -dH / 2
        }

        newW = Math.max(100, item.width + dW)
        newH = Math.max(100, item.height + dH)

        // Snap dimensions
        newW = snapToGrid(newW)
        newH = snapToGrid(newH)
        newW = Math.min(newW, Math.max(100, room.width - ROOM_WALL_MARGIN_MM * 2))
        newH = Math.min(newH, Math.max(100, room.height - ROOM_WALL_MARGIN_MM * 2))

        // Re-calculate actual delta after snapping
        const finalDW = newW - item.width
        const finalDH = newH - item.height

        // Apply position shift (rotated back to global)
        // We need to shift the center by (shiftX, shiftY)
        // But shiftX/Y were based on dW/dH. Let's recompute based on finalDW/finalDH
        let finalShiftX = 0
        let finalShiftY = 0

        if (type.includes("e")) finalShiftX = finalDW / 2
        if (type.includes("w")) finalShiftX = -finalDW / 2
        if (type.includes("s")) finalShiftY = finalDH / 2
        if (type.includes("n")) finalShiftY = -finalDH / 2

        // Rotate shift vector back to global
        const rot = (item.rotation * Math.PI) / 180
        const globalShiftX = finalShiftX * Math.cos(rot) - finalShiftY * Math.sin(rot)
        const globalShiftY = finalShiftX * Math.sin(rot) + finalShiftY * Math.cos(rot)

        const draft = {
          ...item,
          width: newW,
          height: newH,
          x: item.x + globalShiftX,
          y: item.y + globalShiftY,
        }
        const constrained = clampItemToRoom(room, draft, ROOM_WALL_MARGIN_MM, draft.x, draft.y)

        updatePlacedItem(item.id, {
          width: newW,
          height: newH,
          ...constrained,
        })
      }
      return
    }

    if (roomInteraction === "drag") {
      const deltaX = x - cursorPosition.x
      const deltaY = y - cursorPosition.y
      setRoomOffset({ x: roomX + deltaX, y: roomY + deltaY })
      setCursorPosition({ x, y })
      return
    }

    // Wall drawing mouse move: update preview point while drawing
    if (isDrawingWall && wallStart) {
      const roomRelX = (x - roomX) / (0.15 * zoom)
      const roomRelY = (y - roomY) / (0.15 * zoom)
      setWallPreview({ x: Math.max(0, Math.min(room.width, Math.round(roomRelX))), y: Math.max(0, Math.min(room.height, Math.round(roomRelY))) })
      return
    }

    if (roomInteraction === "resize-edge" && activeEdgeIndex >= 0 && room.shape === "l-shape") {
      // Handle L-Shape specific edge resizing (Edge 1 and 2)
      if (activeEdgeIndex === 1 || activeEdgeIndex === 2) {
        setHasMouseMoved(true)
        const deltaX = x - cursorPosition.x
        const deltaY = y - cursorPosition.y
        const scaleInverse = 1 / (0.15 * zoom)

        // Default params if not set
        const currentCutWidth = room.params?.cutWidth ?? (room.width * (20 / 70))
        const currentCutHeight = room.params?.cutHeight ?? (room.height * (20 / 70))

        if (activeEdgeIndex === 1) {
          // Vertical Cut Edge (moving left/right)
          // Moving right (positive deltaX) decreases cutWidth (increases top wall width)
          // Moving left (negative deltaX) increases cutWidth
          const newCutWidth = Math.max(100, Math.min(room.width - 100, currentCutWidth - deltaX * scaleInverse))
          updateRoomParams({ cutWidth: Math.round(newCutWidth) })
          setCursorPosition({ x, y }) // Update cursor pos to avoid jump
          return
        }

        if (activeEdgeIndex === 2) {
          // Horizontal Cut Edge (moving up/down)
          // Moving down (positive deltaY) increases cutHeight
          // Moving up (negative deltaY) decreases cutHeight
          const newCutHeight = Math.max(100, Math.min(room.height - 100, currentCutHeight + deltaY * scaleInverse))
          updateRoomParams({ cutHeight: Math.round(newCutHeight) })
          setCursorPosition({ x, y }) // Update cursor pos to avoid jump
          return
        }
      }
    }

    if (roomInteraction === "resize-edge" && activeEdgeIndex >= 0) {
      setHasMouseMoved(true) // Mark that mouse has moved during resize
      const deltaX = x - cursorPosition.x
      const deltaY = y - cursorPosition.y
      const scaleInverse = 1 / (0.15 * zoom)

      let newWidth = room.width
      let newHeight = room.height
      let nextRoomX = initialRoomPosition.x
      let nextRoomY = initialRoomPosition.y

      const direction = getEdgeResizeDirection(room.shape, activeEdgeIndex)

      if (direction === 'top') {
        // Top edge
        newHeight = Math.max(1000, initialRoomDimensions.height - deltaY * scaleInverse)
        nextRoomY = initialRoomPosition.y + deltaY

        if (newHeight <= 1000) {
          newHeight = 1000
          nextRoomY = (initialRoomPosition.y + initialRoomDimensions.height * scale) - (1000 * scale)
        }
      } else if (direction === 'right') {
        // Right edge
        newWidth = Math.max(1000, initialRoomDimensions.width + deltaX * scaleInverse)
      } else if (direction === 'bottom') {
        // Bottom edge
        newHeight = Math.max(1000, initialRoomDimensions.height + deltaY * scaleInverse)
      } else if (direction === 'left') {
        // Left edge
        newWidth = Math.max(1000, initialRoomDimensions.width - deltaX * scaleInverse)
        nextRoomX = initialRoomPosition.x + deltaX

        if (newWidth <= 1000) {
          newWidth = 1000
          nextRoomX = (initialRoomPosition.x + initialRoomDimensions.width * scale) - (1000 * scale)
        }
      } else if (direction === 'top-right') {
        // Top-right diagonal edge
        newWidth = Math.max(1000, initialRoomDimensions.width + deltaX * scaleInverse)
        newHeight = Math.max(1000, initialRoomDimensions.height - deltaY * scaleInverse)
        nextRoomY = initialRoomPosition.y + deltaY

        if (newHeight <= 1000) {
          newHeight = 1000
          nextRoomY = (initialRoomPosition.y + initialRoomDimensions.height * scale) - (1000 * scale)
        }
      }

      newWidth = Math.round(newWidth / 100) * 100
      newHeight = Math.round(newHeight / 100) * 100

      setTempDimensions({ width: newWidth, height: newHeight })
      updateRoomDimensions(newWidth, newHeight)

      if (nextRoomX !== initialRoomPosition.x || nextRoomY !== initialRoomPosition.y) {
        setRoomOffset({ x: nextRoomX, y: nextRoomY })
      }
      return
    }

    if (roomInteraction === "resize-corner" && activeCornerIndex >= 0) {
      setHasMouseMoved(true) // Mark that mouse has moved during resize
      const deltaX = x - cursorPosition.x
      const deltaY = y - cursorPosition.y
      const scaleInverse = 1 / (0.15 * zoom)

      let newWidth = room.width
      let newHeight = room.height
      let nextRoomX = initialRoomPosition.x
      let nextRoomY = initialRoomPosition.y

      const direction = getCornerResizeDirection(room.shape, activeCornerIndex)

      // Adjust based on which corner
      if (direction === 'tl') {
        // Top-left
        newWidth = Math.max(1000, initialRoomDimensions.width - deltaX * scaleInverse)
        newHeight = Math.max(1000, initialRoomDimensions.height - deltaY * scaleInverse)
        nextRoomX = initialRoomPosition.x + deltaX
        nextRoomY = initialRoomPosition.y + deltaY

        if (newWidth <= 1000) {
          newWidth = 1000
          nextRoomX = (initialRoomPosition.x + initialRoomDimensions.width * scale) - (1000 * scale)
        }
        if (newHeight <= 1000) {
          newHeight = 1000
          nextRoomY = (initialRoomPosition.y + initialRoomDimensions.height * scale) - (1000 * scale)
        }
      } else if (direction === 'tr') {
        // Top-right
        newWidth = Math.max(1000, initialRoomDimensions.width + deltaX * scaleInverse)
        newHeight = Math.max(1000, initialRoomDimensions.height - deltaY * scaleInverse)
        nextRoomY = initialRoomPosition.y + deltaY

        if (newHeight <= 1000) {
          newHeight = 1000
          nextRoomY = (initialRoomPosition.y + initialRoomDimensions.height * scale) - (1000 * scale)
        }
      } else if (direction === 'br') {
        // Bottom-right
        newWidth = Math.max(1000, initialRoomDimensions.width + deltaX * scaleInverse)
        newHeight = Math.max(1000, initialRoomDimensions.height + deltaY * scaleInverse)
      } else if (direction === 'bl') {
        // Bottom-left
        newWidth = Math.max(1000, initialRoomDimensions.width - deltaX * scaleInverse)
        newHeight = Math.max(1000, initialRoomDimensions.height + deltaY * scaleInverse)
        nextRoomX = initialRoomPosition.x + deltaX

        if (newWidth <= 1000) {
          newWidth = 1000
          nextRoomX = (initialRoomPosition.x + initialRoomDimensions.width * scale) - (1000 * scale)
        }
      }

      newWidth = Math.round(newWidth / 100) * 100
      newHeight = Math.round(newHeight / 100) * 100

      setTempDimensions({ width: newWidth, height: newHeight })
      updateRoomDimensions(newWidth, newHeight)

      if (nextRoomX !== initialRoomPosition.x || nextRoomY !== initialRoomPosition.y) {
        setRoomOffset({ x: nextRoomX, y: nextRoomY })
      }
      return
    }

    if (roomInteraction === "none" && !draggedItem) {
      // Check handles first for cursor update
      if (selectedItemId) {
        const item = placedItems.find(i => i.id === selectedItemId)
        if (item && item.type !== "wall-segment" && item.type !== "separation-line") {
          const { handles } = getHandlePositions(item, roomX, roomY, scale)
          const handleRadius = 8

          let cursor = ""
          // Check rotation
          if (Math.sqrt((x - handles.rotateSide.x) ** 2 + (y - handles.rotateSide.y) ** 2) <= handleRadius + 4) {
            cursor = "grab"
          } else {
            // Check resize
            for (const [key, pos] of Object.entries(handles)) {
              if (key === "rotateSide") continue
              if (Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2) <= handleRadius) {
                // Map handle to cursor based on rotation
                // This is tricky because "n" handle might be pointing east if rotated 90deg
                // But standard UI usually keeps the cursor relative to the handle's function or screen direction?
                // Usually it's screen direction.
                // Let's approximate:
                if (key === 'n' || key === 's') cursor = "ns-resize"
                else if (key === 'e' || key === 'w') cursor = "ew-resize"
                else if (key === 'ne' || key === 'sw') cursor = "nesw-resize"
                else if (key === 'nw' || key === 'se') cursor = "nwse-resize"

                // Better: Rotate the cursor direction by the item rotation
                // But standard CSS cursors are fixed.
                // Let's stick to local semantics for now or simple mapping.
                break
              }
            }
          }

          if (cursor) {
            canvas.style.cursor = cursor
            return
          }
        }
      }

      const vertices = getRoomPolygon(roomX, roomY, roomWidthPx, roomHeightPx, room.shape)
      const edges = getPolygonEdges(vertices)

      // Check corners
      let foundCorner = false
      for (let i = 0; i < vertices.length; i++) {
        if (isNearCorner(x, y, vertices[i])) {
          setHoveredCornerIndex(i)
          setHoveredEdgeIndex(-1)
          if (activeTool !== "wall") canvas.style.cursor = "nwse-resize"
          foundCorner = true
          break
        }
      }

      if (!foundCorner) {
        setHoveredCornerIndex(-1)

        let foundEdge = false
        for (const edge of edges) {
          if (isNearEdge(x, y, edge)) {
            setHoveredEdgeIndex(edge.index)
            if (activeTool !== "wall") canvas.style.cursor = getEdgeCursor(edge)
            foundEdge = true
            break
          }
        }

        if (!foundEdge) {
          setHoveredEdgeIndex(-1)

          // Check if inside room
          const ctx = canvas.getContext("2d")
          if (ctx) {
            ctx.beginPath()
            ctx.moveTo(vertices[0].x, vertices[0].y)
            for (let i = 1; i < vertices.length; i++) {
              ctx.lineTo(vertices[i].x, vertices[i].y)
            }
            ctx.closePath()

            if (ctx.isPointInPath(x, y)) {
              if (activeTool !== "wall") canvas.style.cursor = "move"
            } else {
              if (activeTool !== "wall") canvas.style.cursor = "crosshair"
            }
          }
        } else {
          // Found edge, set cursor based on mapped direction
          if (activeTool !== "wall") {
            const direction = getEdgeResizeDirection(room.shape, hoveredEdgeIndex)
            if (direction === 'top' || direction === 'bottom') canvas.style.cursor = "ns-resize"
            else if (direction === 'left' || direction === 'right') canvas.style.cursor = "ew-resize"
            else if (direction === 'top-right') canvas.style.cursor = "nesw-resize"
            else canvas.style.cursor = "default"
          }
        }
      } else {
        // Found corner, set cursor based on mapped direction
        if (activeTool !== "wall") {
          const direction = getCornerResizeDirection(room.shape, hoveredCornerIndex)
          if (direction === 'tl' || direction === 'br') canvas.style.cursor = "nwse-resize"
          else if (direction === 'tr' || direction === 'bl') canvas.style.cursor = "nesw-resize"
          else canvas.style.cursor = "default"
        }
      }
    }

    if (draggedItem) {
      const roomRelX = (x - dragOffset.x - roomX) / scale
      const roomRelY = (y - dragOffset.y - roomY) / scale

      const snapSize = 100
      const snappedX = Math.round(roomRelX / snapSize) * snapSize
      const snappedY = Math.round(roomRelY / snapSize) * snapSize

      // For wall segments, don't constrain by width (they extend from start point)
      if (draggedItem.type === "wall-segment") {
        const constrainedX = Math.max(0, Math.min(room.width, snappedX))
        const constrainedY = Math.max(0, Math.min(room.height, snappedY))
        updatePlacedItem(draggedItem.id, {
          x: constrainedX,
          y: constrainedY,
        })
      } else {
        const constrained = clampItemToRoom(room, draggedItem, ROOM_WALL_MARGIN_MM, snappedX, snappedY)
        updatePlacedItem(draggedItem.id, constrained)
      }
    }
  }

  const handleCanvasMouseUp = () => {
    setDragAlignment(null)

    if (itemInteraction !== "none") {
      saveToHistory()
      setItemInteraction("none")
      setInteractionStart(null)
    }

    if (roomInteraction !== "none") {
      saveToHistory()
      setRoomInteraction("none")
      setActiveEdgeIndex(-1)
      setActiveCornerIndex(-1)
      setTempDimensions(null)

      // Only clear clicked edge if user actually dragged to resize
      if (hasMouseMoved) {
        setClickedEdgeIndex(-1)
      }
      setHasMouseMoved(false)
    }

    if (draggedItem) {
      saveToHistory()
    }
    setDraggedItem(null)

    // Finish wall segment on mouse up - end drawing after second click
    if (isDrawingWall && wallStart && wallPreview) {
      setTempWalls((prev) => [...prev, { start: wallStart, end: wallPreview }])
      // End drawing after second click
      setIsDrawingWall(false)
      setWallStart(null)
      setWallPreview(null)
    }
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault()
        undo()
        return
      }

      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault()
        redo()
        return
      }

      if (!selectedItemId) return

      const selectedItem = placedItems.find((item) => item.id === selectedItemId)
      if (!selectedItem) return

      if (e.key === "Delete" || e.key === "Backspace") {
        removePlacedItem(selectedItemId)
        setSelectedItemId(null)
      } else if (e.key === "r" || e.key === "R") {
        updatePlacedItem(selectedItemId, {
          rotation: (selectedItem.rotation + 90) % 360,
        })
        saveToHistory()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [selectedItemId, placedItems, updatePlacedItem, removePlacedItem, setSelectedItemId, saveToHistory, undo, redo])

  const handleRotateSelected = () => {
    if (!selectedItemId) return
    const selectedItem = placedItems.find((item) => item.id === selectedItemId)
    if (!selectedItem) return
    updatePlacedItem(selectedItemId, {
      rotation: (selectedItem.rotation + 90) % 360,
    })
    saveToHistory()
  }

  // Wall-drawing controls
  const handleWallUndo = () => {
    if (tempWalls.length > 0) {
      setTempWalls((prev) => prev.slice(0, -1))
      setWallStart((prev) => (prev && prev !== null ? prev : null))
    } else {
      undo()
    }
  }

  const handleWallRedo = () => {
    redo()
  }

  const handleWallCancel = () => {
    setTempWalls([])
    setIsDrawingWall(false)
    setWallStart(null)
    setWallPreview(null)
    setActiveTool("select")
  }

  const handleWallOk = () => {
    // Convert temp walls into placedItems (simple rectangular segments)
    tempWalls.forEach((seg, i) => {
      const dx = seg.end.x - seg.start.x
      const dy = seg.end.y - seg.start.y
      const length = Math.sqrt(dx * dx + dy * dy)

      // Use the START point as anchor, not center - this maintains proper positioning
      const rotation = (Math.atan2(dy, dx) * 180) / Math.PI

      const isSeparation = activeTool === "separation"

      const newItem: PlacedItem = {
        id: `${isSeparation ? 'sep' : 'wall'}-${Date.now()}-${i}`,
        type: isSeparation ? "separation-line" : "wall-segment",
        x: Math.round(seg.start.x), // Use start point directly
        y: Math.round(seg.start.y), // Use start point directly
        rotation: Math.round(rotation),
        width: Math.round(length),
        height: isSeparation ? 2 : 50, // Wall thickness (reduced from 100)
      }

      addPlacedItem(newItem)
      setSelectedItemId(newItem.id)
    })

    setTempWalls([])
    setIsDrawingWall(false)
    setWallStart(null)
    setWallPreview(null)
    setActiveTool("select")
  }

  const handleModalMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!room || !modalCanvasElement) return

    const canvas = modalCanvasElement
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    const w = canvas.width
    const h = canvas.height
    const padding = 100
    const availableWidth = w - padding * 2
    const availableHeight = h - padding * 2
    const scaleX = availableWidth / room.width
    const scaleY = availableHeight / room.height
    const scale = Math.min(scaleX, scaleY, 0.25)
    const roomWidthPx = room.width * scale
    const roomHeightPx = room.height * scale
    const roomX = (w - roomWidthPx) / 2
    const roomY = (h - roomHeightPx) / 2

    // Check if click is inside the room shape
    if (isPointInRoom(x, y, roomX, roomY, roomWidthPx, roomHeightPx, room.shape)) {
      const roomRelX = (x - roomX) / scale
      const roomRelY = (y - roomY) / scale

      if (isDrawingWall && wallStart) {
        // Finish this wall
        setTempWalls((prev) => [...prev, { start: wallStart, end: { x: Math.round(roomRelX), y: Math.round(roomRelY) } }])
        setIsDrawingWall(false)
        setWallStart(null)
        setWallPreview(null)
      } else {
        // Start a new wall
        setIsDrawingWall(true)
        setWallStart({ x: Math.max(0, Math.min(room.width, Math.round(roomRelX))), y: Math.max(0, Math.min(room.height, Math.round(roomRelY))) })
        setWallPreview(null)
        setSelectedItemId(null)
      }
    }
  }

  const handleModalMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!room || !modalCanvasElement || !isDrawingWall || !wallStart) return

    const canvas = modalCanvasElement
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    const w = canvas.width
    const h = canvas.height
    const padding = 100
    const availableWidth = w - padding * 2
    const availableHeight = h - padding * 2
    const scaleX = availableWidth / room.width
    const scaleY = availableHeight / room.height
    const scale = Math.min(scaleX, scaleY, 0.25)
    const roomWidthPx = room.width * scale
    const roomHeightPx = room.height * scale
    const roomX = (w - roomWidthPx) / 2
    const roomY = (h - roomHeightPx) / 2

    const roomRelX = (x - roomX) / scale
    const roomRelY = (y - roomY) / scale

    if (isPointInRoom(x, y, roomX, roomY, roomWidthPx, roomHeightPx, room.shape)) {
      setWallPreview({ x: Math.max(0, Math.min(room.width, Math.round(roomRelX))), y: Math.max(0, Math.min(room.height, Math.round(roomRelY))) })
    } else {
      setWallPreview(null)
    }
  }

  const handleSlopedCeilingMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!room || !modalCanvasElement) return

    const canvas = modalCanvasElement
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    const w = canvas.width
    const h = canvas.height
    const padding = 100
    const availableWidth = w - padding * 2
    const availableHeight = h - padding * 2
    const scaleX = availableWidth / room.width
    const scaleY = availableHeight / room.height
    const scale = Math.min(scaleX, scaleY, 0.25)
    const roomWidthPx = room.width * scale
    const roomHeightPx = room.height * scale
    const roomX = (w - roomWidthPx) / 2
    const roomY = (h - roomHeightPx) / 2

    const vertices = getRoomPolygon(roomX, roomY, roomWidthPx, roomHeightPx, room.shape)

    // Check distance to edges
    let bestDist = Infinity
    let bestEdgeIndex = -1

    for (let i = 0; i < vertices.length; i++) {
      const p1 = vertices[i]
      const p2 = vertices[(i + 1) % vertices.length]

      // Distance from point (x,y) to line segment p1-p2
      const A = x - p1.x
      const B = y - p1.y
      const C = p2.x - p1.x
      const D = p2.y - p1.y

      const dot = A * C + B * D
      const lenSq = C * C + D * D
      let param = -1
      if (lenSq !== 0) // in case of 0 length line
        param = dot / lenSq

      let xx, yy

      if (param < 0) {
        xx = p1.x
        yy = p1.y
      }
      else if (param > 1) {
        xx = p2.x
        yy = p2.y
      }
      else {
        xx = p1.x + param * C
        yy = p1.y + param * D
      }

      const dx = x - xx
      const dy = y - yy
      const dist = Math.sqrt(dx * dx + dy * dy)

      if (dist < bestDist) {
        bestDist = dist
        bestEdgeIndex = i
      }
    }

    if (bestDist < 20) { // 20px threshold
      const wallId = bestEdgeIndex.toString()
      setSelectedWallId(wallId)

      // Auto-add slope if not exists
      const existingSlope = slopedCeilings.find(s => s.wallId === wallId)
      if (!existingSlope) {
        addSlopedCeiling({
          id: Math.random().toString(36).substr(2, 9),
          wallId: wallId,
          a: 1300,
          b: 1400,
          c: 0,
        })
      }
    } else {
      setSelectedWallId(null)
    }
  }

  const handleModalMouseUp = () => {
    // No-op, handled in MouseDown
  }

  const handleDeleteSelected = () => {
    if (!selectedItemId) return
    removePlacedItem(selectedItemId)
    setSelectedItemId(null)
  }

  if (!room) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">Select a room shape to begin</div>
    )
  }

  const is3D = viewMode !== "2d"

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full cursor-crosshair ${is3D ? "pointer-events-none opacity-0" : ""}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseUp}
      />

      <WallCursor enabled={activeTool === "wall" || activeTool === "separation"} targetRef={canvasRef} />

      {is3D && (
        <div className="absolute inset-0 z-[1]">
          <PlannerScene3D />
        </div>
      )}

      {activeTool === "wall" && (
        <>
          <AddWallModal
            visible={true}
            onCancel={handleWallCancel}
            onOk={handleWallOk}
            onUndo={handleWallUndo}
            onRedo={handleWallRedo}
            canvasRef={modalCanvasRef}
            onCanvasMount={setModalCanvasElement}
            onMouseDown={handleModalMouseDown}
            onMouseMove={handleModalMouseMove}
            onMouseUp={handleModalMouseUp}
          />
        </>
      )}

      {activeTool === "separation" && (
        <>
          <AreaSeparationModal
            visible={true}
            onCancel={handleWallCancel}
            onOk={handleWallOk}
            onUndo={handleWallUndo}
            onRedo={handleWallRedo}
            canvasRef={modalCanvasRef}
            onCanvasMount={setModalCanvasElement}
            onMouseDown={handleModalMouseDown}
            onMouseMove={handleModalMouseMove}
            onMouseUp={handleModalMouseUp}
          />
        </>
      )}

      {activeTool === "ceiling" && (
        <SlopedCeilingModal
          visible={true}
          onCancel={() => setActiveTool("select")}
          onOk={() => setActiveTool("select")}
          onUndo={undo}
          onRedo={redo}
          canvasRef={modalCanvasRef}
          onCanvasMount={setModalCanvasElement}
          onMouseDown={handleSlopedCeilingMouseDown}
          selectedWallId={selectedWallId}
          onCloseSidebar={() => setSelectedWallId(null)}
        />
      )}

      {selectedItemId && !is3D && (
        <div className="absolute right-4 top-4 flex gap-2 rounded-lg bg-white p-2 shadow-lg">
          <Button variant="outline" size="sm" onClick={handleRotateSelected}>
            Rotate (R)
          </Button>
          <Button variant="outline" size="sm" onClick={handleDeleteSelected}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}

      <ViewControls />
    </div>
  )
}

const getEdgeResizeDirection = (shape: string, edgeIndex: number): 'top' | 'right' | 'bottom' | 'left' | 'top-right' | null => {
  if (shape === "l-shape" || shape === "custom") {
    // L-shape and Custom have 6 edges: map each to a cardinal direction
    if (edgeIndex === 0) return 'top'     // Top edge
    if (edgeIndex === 1) return 'right'   // Right edge (upper part)
    if (edgeIndex === 2) return 'bottom'  // Inner Horizontal edge
    if (edgeIndex === 3) return 'right'   // Inner Vertical edge
    if (edgeIndex === 4) return 'bottom'  // Bottom edge
    if (edgeIndex === 5) return 'left'    // Left edge
    return 'right' // Fallback
  }
  if (shape === "u-shape") {
    // U-shape has 5 edges: map each to a cardinal direction
    if (edgeIndex === 0) return 'top'     // Top edge (left part)
    if (edgeIndex === 1) return 'top-right' // Top edge (diagonal)
    if (edgeIndex === 2) return 'right'   // Right edge
    if (edgeIndex === 3) return 'bottom'  // Bottom edge
    if (edgeIndex === 4) return 'left'    // Left edge
    return 'right' // Fallback
  }
  // Default for square/rectangle/open-l (4 sides)
  if (edgeIndex === 0) return 'top'
  if (edgeIndex === 1) return 'right'
  if (edgeIndex === 2) return 'bottom'
  if (edgeIndex === 3) return 'left'
  return 'top' // Fallback
}

const getCornerResizeDirection = (shape: string, cornerIndex: number): 'tl' | 'tr' | 'br' | 'bl' | null => {
  if (shape === "l-shape" || shape === "custom") {
    // L-shape and Custom have 6 corners
    if (cornerIndex === 0) return 'tl'  // Top-left corner
    if (cornerIndex === 1) return 'tr'  // Top-right corner
    if (cornerIndex === 2) return 'tr'  // Inner corner (treat as top-right)
    if (cornerIndex === 3) return 'br'  // Inner corner (treat as bottom-right)
    if (cornerIndex === 4) return 'br'  // Bottom-right
    if (cornerIndex === 5) return 'bl'  // Bottom-left corner
    return 'tl' // Fallback
  }
  if (shape === "u-shape") {
    // U-shape has 5 corners
    if (cornerIndex === 0) return 'tl'  // Top-left corner
    if (cornerIndex === 1) return 'tr'  // Top inner corner
    if (cornerIndex === 2) return 'tr'  // Top-right corner
    if (cornerIndex === 3) return 'br'  // Bottom-right corner
    if (cornerIndex === 4) return 'bl'  // Bottom-left corner
    return 'tl' // Fallback
  }
  // Default for square/rectangle/open-l (4 corners)
  if (cornerIndex === 0) return 'tl'
  if (cornerIndex === 1) return 'tr'
  if (cornerIndex === 2) return 'br'
  if (cornerIndex === 3) return 'bl'
  return 'tl' // Fallback
}
