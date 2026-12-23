"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import { Edges, Line, OrbitControls, useTexture } from "@react-three/drei"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"
import * as THREE from "three"
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Focus,
  Move,
  RotateCcw,
  Scan,
  Trash2,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  usePlannerStore,
  type CameraAction,
  type PlacedItem,
  type Room,
  type SlopedCeiling,
  type ViewMode,
  type WaterSupply,
} from "@/lib/planner-store"
import {
  getRoomEdgesMm,
  getRoomPolygonMm,
  pointInPolygonMm,
  resolveSlopeEdge,
  slopeDistanceMm,
  slopeStripPolygonMm,
  snap,
  wallTopProfileMm,
  type EdgeMm,
  type PointMm,
} from "@/lib/room-geometry"
import {
  getDefaultElevationMm,
  getItemHeightMm,
  isOpeningItem,
} from "@/lib/product-lookup"
import {
  ROOM_WALL_MARGIN_MM,
  getPlacementForItem,
  resolveFreePlacement,
} from "@/lib/placement"
import { FurnitureItem } from "@/components/planner/furniture-3d"
import { ItemHandles } from "@/components/planner/item-handles-3d"

const WALL_THICKNESS_M = 0.12
const EYE_HEIGHT_M = 1.6

function itemCenterMm(item: PlacedItem): PointMm {
  if (item.type === "wall-segment" || item.type === "separation-line") {
    const angle = (item.rotation * Math.PI) / 180
    return {
      x: item.x + (Math.cos(angle) * item.width) / 2,
      y: item.y + (Math.sin(angle) * item.width) / 2,
    }
  }
  return { x: item.x + item.width / 2, y: item.y + item.height / 2 }
}

function wallAngle(edge: EdgeMm): number {
  const dx = (edge.end.x - edge.start.x) / 1000
  const dz = (edge.end.y - edge.start.y) / 1000
  return Math.atan2(-dz, dx)
}

function nearestEdge(point: PointMm, edges: EdgeMm[]): { edge: EdgeMm; t: number; distance: number } {
  let best = { edge: edges[0], t: 0, distance: Number.POSITIVE_INFINITY }
  for (const edge of edges) {
    const dx = edge.end.x - edge.start.x
    const dy = edge.end.y - edge.start.y
    const t = Math.max(0, Math.min(1, ((point.x - edge.start.x) * dx + (point.y - edge.start.y) * dy) / (edge.length * edge.length)))
    const px = edge.start.x + t * dx
    const py = edge.start.y + t * dy
    const distance = Math.hypot(point.x - px, point.y - py)
    if (distance < best.distance) best = { edge, t, distance }
  }
  return best
}

/* ---------------------------------------------------------------- room --- */

function RoomFloor({ room }: { room: Room }) {
  const texture = useTexture("/floorplan2.jpeg")

  useMemo(() => {
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(0.75, 0.75)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.needsUpdate = true
  }, [texture])

  const geometry = useMemo(() => {
    const shape = new THREE.Shape()
    getRoomPolygonMm(room).forEach((p, index) => {
      const x = p.x / 1000
      const y = p.y / 1000
      if (index === 0) shape.moveTo(x, y)
      else shape.lineTo(x, y)
    })
    shape.closePath()
    const floor = new THREE.ShapeGeometry(shape)
    floor.computeVertexNormals()
    return floor
  }, [room])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh
      geometry={geometry}
      rotation={[Math.PI / 2, 0, 0]}
      position={[0, 0.002, 0]}
      receiveShadow
      frustumCulled={false}
    >
      <meshStandardMaterial map={texture} side={THREE.DoubleSide} roughness={1} />
    </mesh>
  )
}

function WallMesh({
  edge,
  edges,
  room,
  ceilings,
}: {
  edge: EdgeMm
  edges: EdgeMm[]
  room: Room
  ceilings: SlopedCeiling[]
}) {
  const group = useRef<THREE.Group>(null)
  const { camera } = useThree()
  const length = edge.length / 1000
  const mx = (edge.start.x + edge.end.x) / 2000
  const mz = (edge.start.y + edge.end.y) / 2000
  const wallHeight = Math.max(0.4, (room.ceilingHeight ?? 2500) / 1000)
  const hasSlope = ceilings.length > 0

  // With a sloped ceiling the wall follows the roof line: the wall under the
  // slope is just a knee wall and the adjacent walls are cut diagonally where
  // the slope rises to the full ceiling height.
  const geometry = useMemo(() => {
    if (!hasSlope) return null
    const ceilingHeight = Math.max(400, room.ceilingHeight ?? 2500)
    const profile = wallTopProfileMm(
      edge,
      edges,
      ceilings,
      ceilingHeight,
      WALL_THICKNESS_M * 1000,
    )
    const shape = new THREE.Shape()
    shape.moveTo(-length / 2, 0)
    for (const point of profile) {
      shape.lineTo(-length / 2 + point.t * length, Math.max(0.05, point.height / 1000))
    }
    shape.lineTo(length / 2, 0)
    shape.closePath()
    const extruded = new THREE.ExtrudeGeometry(shape, {
      depth: WALL_THICKNESS_M,
      bevelEnabled: false,
      curveSegments: 1,
    })
    extruded.translate(0, 0, -WALL_THICKNESS_M / 2)
    return extruded
  }, [hasSlope, edge, edges, ceilings, room.ceilingHeight, length])

  useEffect(() => () => geometry?.dispose(), [geometry])

  // IKEA hides walls that sit between the camera and the room, so the
  // interior stays visible from every orbit angle.
  useFrame(() => {
    if (!group.current) return
    const dot = (camera.position.x - mx) * edge.nx + (camera.position.z - mz) * edge.ny
    group.current.visible = dot > -0.08
  })

  return (
    <group ref={group} position={[mx, 0, mz]} rotation={[0, wallAngle(edge), 0]}>
      {geometry ? (
        <mesh geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color="#cfcfcf" roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
      ) : (
        <mesh position={[0, wallHeight / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[length, wallHeight, WALL_THICKNESS_M]} />
          <meshStandardMaterial color="#cfcfcf" roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh position={[0, 0.06, WALL_THICKNESS_M / 2 + 0.012]}>
        <boxGeometry args={[length, 0.12, 0.024]} />
        <meshStandardMaterial color="#b8b8b8" roughness={0.9} />
      </mesh>
    </group>
  )
}

function RoomWalls({ room, edges }: { room: Room; edges: EdgeMm[] }) {
  const ceilings = usePlannerStore((state) => state.slopedCeilings)
  return (
    <>
      {edges.map((edge) => (
        <WallMesh key={edge.index} edge={edge} edges={edges} room={room} ceilings={ceilings} />
      ))}
    </>
  )
}

type OpeningKind =
  | "double-window"
  | "single-window"
  | "fixed-window"
  | "roof-window"
  | "double-door"
  | "patio-door"
  | "simple-door"
  | "wall-opening"

const OPENING_FRAME = new THREE.MeshStandardMaterial({ color: "#f5f4f0", roughness: 0.6 })
const OPENING_LEAF = new THREE.MeshStandardMaterial({ color: "#ece9e2", roughness: 0.5 })
const OPENING_GLASS = new THREE.MeshPhysicalMaterial({
  color: "#cfe3ef",
  transparent: true,
  opacity: 0.62,
  roughness: 0.08,
  metalness: 0.02,
  depthWrite: false,
})
const OPENING_HANDLE = new THREE.MeshStandardMaterial({ color: "#9aa0a4", metalness: 0.8, roughness: 0.3 })
const OPENING_ARC = "#a0a8ad"

function openingKind(type: string): OpeningKind {
  const label = type.toLowerCase()
  if (label.includes("roof")) return "roof-window"
  if (label.includes("window")) {
    if (label.includes("non") || label.includes("fixed")) return "fixed-window"
    if (label.includes("double")) return "double-window"
    return "single-window"
  }
  if (label.includes("door")) {
    if (label.includes("double")) return "double-door"
    if (label.includes("patio")) return "patio-door"
    return "simple-door"
  }
  return "wall-opening"
}

function FrameBars({
  width,
  height,
  bar,
  bottom = true,
}: {
  width: number
  height: number
  bar: number
  bottom?: boolean
}) {
  const z = 0.026
  return (
    <group>
      <mesh position={[-width / 2 + bar / 2, 0, z]} material={OPENING_FRAME} castShadow>
        <boxGeometry args={[bar, height, 0.045]} />
      </mesh>
      <mesh position={[width / 2 - bar / 2, 0, z]} material={OPENING_FRAME} castShadow>
        <boxGeometry args={[bar, height, 0.045]} />
      </mesh>
      <mesh position={[0, height / 2 - bar / 2, z]} material={OPENING_FRAME} castShadow>
        <boxGeometry args={[width, bar, 0.045]} />
      </mesh>
      {bottom && (
        <mesh position={[0, -height / 2 + bar / 2, z]} material={OPENING_FRAME} castShadow>
          <boxGeometry args={[width, bar, 0.045]} />
        </mesh>
      )}
    </group>
  )
}

function GlassPane({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  return (
    <mesh position={[x, y, 0.012]} material={OPENING_GLASS}>
      <boxGeometry args={[width, height, 0.012]} />
    </mesh>
  )
}

function SwingArc({
  hingeX,
  hingeY,
  radius,
  flip = false,
}: {
  hingeX: number
  hingeY: number
  radius: number
  flip?: boolean
}) {
  const dir = flip ? -1 : 1
  const z = 0.055
  const points: [number, number, number][] = Array.from({ length: 17 }, (_, index) => {
    const angle = (index / 16) * (Math.PI / 2)
    return [hingeX + dir * Math.cos(angle) * radius, hingeY + Math.sin(angle) * radius, z]
  })
  return (
    <group>
      <Line points={points} color={OPENING_ARC} lineWidth={1} />
      <Line points={[[hingeX, hingeY, z], [hingeX + dir * radius, hingeY, z]]} color={OPENING_ARC} lineWidth={1} />
      <Line points={[[hingeX, hingeY, z], [hingeX, hingeY + radius, z]]} color={OPENING_ARC} lineWidth={1} />
    </group>
  )
}

function DoorLeaf({ x, width, height }: { x: number; width: number; height: number }) {
  return (
    <group position={[x, 0, 0.026]}>
      <mesh material={OPENING_LEAF} castShadow receiveShadow>
        <boxGeometry args={[width, height - 0.02, 0.03]} />
      </mesh>
      <mesh position={[0, height * 0.06, 0.018]} material={OPENING_FRAME}>
        <boxGeometry args={[width * 0.78, height * 0.5, 0.004]} />
      </mesh>
      <mesh position={[width * 0.36, 0, 0.024]} material={OPENING_HANDLE} castShadow>
        <boxGeometry args={[0.022, 0.1, 0.018]} />
      </mesh>
    </group>
  )
}

function OpeningBody({ kind, width, height }: { kind: OpeningKind; width: number; height: number }) {
  const bar = 0.055
  const innerWidth = Math.max(0.06, width - bar * 2)
  const innerHeight = Math.max(0.06, height - bar * 2)

  if (kind === "wall-opening") {
    return <FrameBars width={width} height={height} bar={bar} bottom={false} />
  }

  if (kind === "double-window") {
    const paneWidth = Math.max(0.03, (innerWidth - bar) / 2)
    const offset = (paneWidth + bar) / 2
    return (
      <group>
        <FrameBars width={width} height={height} bar={bar} />
        <mesh position={[0, 0, 0.026]} material={OPENING_FRAME} castShadow>
          <boxGeometry args={[bar, innerHeight, 0.045]} />
        </mesh>
        <GlassPane x={-offset} y={0} width={paneWidth} height={innerHeight} />
        <GlassPane x={offset} y={0} width={paneWidth} height={innerHeight} />
        <SwingArc hingeX={-innerWidth / 2} hingeY={-innerHeight / 2} radius={paneWidth} />
        <SwingArc hingeX={bar / 2} hingeY={-innerHeight / 2} radius={paneWidth} />
      </group>
    )
  }

  if (kind === "double-door") {
    const leafWidth = innerWidth / 2
    return (
      <group>
        <FrameBars width={width} height={height} bar={bar} bottom={false} />
        <DoorLeaf x={-leafWidth / 2} width={leafWidth} height={innerHeight} />
        <DoorLeaf x={leafWidth / 2} width={leafWidth} height={innerHeight} />
        <SwingArc hingeX={-innerWidth / 2} hingeY={-innerHeight / 2} radius={leafWidth} />
        <SwingArc hingeX={innerWidth / 2} hingeY={-innerHeight / 2} radius={leafWidth} flip />
      </group>
    )
  }

  if (kind === "patio-door") {
    const paneWidth = Math.max(0.03, (innerWidth - bar) / 2)
    const offset = (paneWidth + bar) / 2
    return (
      <group>
        <FrameBars width={width} height={height} bar={bar} bottom={false} />
        <mesh position={[0, 0, 0.026]} material={OPENING_FRAME} castShadow>
          <boxGeometry args={[bar, innerHeight, 0.045]} />
        </mesh>
        <GlassPane x={-offset} y={0} width={paneWidth} height={innerHeight} />
        <GlassPane x={offset} y={0} width={paneWidth} height={innerHeight} />
        <mesh position={[-bar / 2, 0, 0.026]} material={OPENING_HANDLE} castShadow>
          <boxGeometry args={[0.016, 0.28, 0.02]} />
        </mesh>
        <SwingArc hingeX={innerWidth / 2} hingeY={-innerHeight / 2} radius={innerWidth} flip />
      </group>
    )
  }

  const isFixed = kind === "fixed-window"
  return (
    <group>
      <FrameBars width={width} height={height} bar={bar} bottom={kind.includes("window")} />
      <GlassPane x={0} y={0} width={innerWidth} height={innerHeight} />
      {kind === "roof-window" && (
        <mesh position={[0, 0, 0.026]} material={OPENING_FRAME} castShadow>
          <boxGeometry args={[innerWidth, bar * 0.6, 0.04]} />
        </mesh>
      )}
      {kind === "simple-door" && <DoorLeaf x={0} width={innerWidth} height={innerHeight} />}
      {!isFixed && <SwingArc hingeX={-innerWidth / 2} hingeY={-innerHeight / 2} radius={innerWidth} />}
    </group>
  )
}

interface RoomOpeningsProps {
  items: PlacedItem[]
  edges: EdgeMm[]
  selectedItemId: string | null
  onBeginDrag: (item: PlacedItem, event: ThreeEvent<PointerEvent>) => void
}

function RoomOpenings({ items, edges, selectedItemId, onBeginDrag }: RoomOpeningsProps) {
  const openings = items.filter(isOpeningItem)

  return (
    <>
      {openings.map((item) => {
        const center = itemCenterMm(item)
        const { edge, t } = nearestEdge(center, edges)
        const along = edge.start.x + (edge.end.x - edge.start.x) * t
        const across = edge.start.y + (edge.end.y - edge.start.y) * t
        const offset = WALL_THICKNESS_M / 2 + 0.02
        const px = along / 1000 + edge.nx * offset
        const pz = across / 1000 + edge.ny * offset
        const width = Math.max(0.05, item.width / 1000)
        const height = Math.max(0.05, getItemHeightMm(item) / 1000)
        const elevation = getDefaultElevationMm(item) / 1000
        const kind = openingKind(item.type)

        return (
          <group
            key={item.id}
            position={[px, elevation + height / 2, pz]}
            rotation={[0, wallAngle(edge), 0]}
            onPointerDown={(event) => {
              event.stopPropagation()
              onBeginDrag(item, event)
            }}
          >
            <OpeningBody kind={kind} width={width} height={height} />
            <mesh>
              <boxGeometry args={[width, height, 0.06]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              {selectedItemId === item.id && <Edges scale={1.004} color="#00a5a8" />}
            </mesh>
          </group>
        )
      })}
    </>
  )
}

/* ------------------------------------------------- structural elements --- */

const SEGMENT_WALL = new THREE.MeshStandardMaterial({ color: "#cfcfcf", roughness: 0.95 })
const SEGMENT_LINE = new THREE.MeshStandardMaterial({ color: "#9ca3af", roughness: 0.9 })
const WATER_MARKER = new THREE.MeshStandardMaterial({ color: "#2f80ed", roughness: 0.4, metalness: 0.1 })
const SLOPE_SURFACE = new THREE.MeshStandardMaterial({
  color: "#e4e2dc",
  roughness: 0.9,
  side: THREE.DoubleSide,
})

function StructuralSegments({ items, room }: { items: PlacedItem[]; room: Room }) {
  const segments = items.filter((item) => item.type === "wall-segment" || item.type === "separation-line")
  const wallHeight = Math.max(0.4, (room.ceilingHeight ?? 2500) / 1000)

  return (
    <group>
      {segments.map((item) => {
        const isWall = item.type === "wall-segment"
        const length = Math.max(0.01, item.width / 1000)
        const height = isWall ? wallHeight : 0.02
        const thickness = isWall ? WALL_THICKNESS_M : 0.02
        return (
          <mesh
            key={item.id}
            position={[item.x / 1000, height / 2, item.y / 1000]}
            rotation={[0, (-item.rotation * Math.PI) / 180, 0]}
            material={isWall ? SEGMENT_WALL : SEGMENT_LINE}
            castShadow={isWall}
            receiveShadow
          >
            <boxGeometry args={[length, height, thickness]} />
          </mesh>
        )
      })}
    </group>
  )
}

function WaterSupplyMarkers() {
  const waterSupplies = usePlannerStore((state) => state.waterSupplies)
  return (
    <group>
      {waterSupplies.map((supply: WaterSupply) => (
        <group key={supply.id} position={[supply.x / 1000, 0.09, supply.y / 1000]}>
          <mesh material={WATER_MARKER} castShadow>
            <cylinderGeometry args={[0.035, 0.045, 0.18, 16]} />
          </mesh>
          <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} material={WATER_MARKER}>
            <torusGeometry args={[0.05, 0.008, 8, 20]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function SlopedCeilingMesh({
  ceiling,
  edges,
  polygon,
  room,
}: {
  ceiling: SlopedCeiling
  edges: EdgeMm[]
  polygon: PointMm[]
  room: Room
}) {
  const geometry = useMemo(() => {
    const edge = resolveSlopeEdge(edges, ceiling.wallId)
    if (!edge) return null

    const ceilingHeight = Math.max(400, room.ceilingHeight ?? 2500)
    const a = THREE.MathUtils.clamp(
      Number.isFinite(Number(ceiling.a)) ? Number(ceiling.a) : ceilingHeight - 600,
      200,
      ceilingHeight,
    )
    const b = Math.max(100, Number.isFinite(Number(ceiling.b)) ? Number(ceiling.b) : 1400)
    const strip = slopeStripPolygonMm(polygon, edges, ceiling.wallId, b)
    if (strip.length < 3) return null

    // Roof surface covering the strip between the knee wall and the offset
    // line `b` inside the room, rising from `a` at the wall to the full
    // ceiling height at distance `b`.
    const shape = new THREE.Shape()
    strip.forEach((point, index) => {
      if (index === 0) shape.moveTo(point.x / 1000, point.y / 1000)
      else shape.lineTo(point.x / 1000, point.y / 1000)
    })
    shape.closePath()
    const slope = new THREE.ShapeGeometry(shape)
    slope.rotateX(Math.PI / 2)
    const position = slope.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < position.count; i++) {
      const point = { x: position.getX(i) * 1000, y: position.getZ(i) * 1000 }
      const distance = slopeDistanceMm(edge, point)
      const t = THREE.MathUtils.clamp(distance / b, 0, 1)
      position.setY(i, (a + t * (ceilingHeight - a)) / 1000)
    }
    position.needsUpdate = true
    slope.computeVertexNormals()
    return slope
  }, [ceiling, edges, polygon, room.ceilingHeight])

  useEffect(() => () => geometry?.dispose(), [geometry])

  // Hide the roof strip together with its wall when the camera sits outside
  // that wall, so the interior stays visible from every orbit angle (same
  // rule the walls use). Without this a slope on the near wall would cover
  // the whole room like a lid.
  const group = useRef<THREE.Group>(null)
  const { camera } = useThree()
  const slopeEdge = useMemo(() => resolveSlopeEdge(edges, ceiling.wallId), [edges, ceiling.wallId])
  const midX = slopeEdge ? (slopeEdge.start.x + slopeEdge.end.x) / 2000 : 0
  const midZ = slopeEdge ? (slopeEdge.start.y + slopeEdge.end.y) / 2000 : 0
  useFrame(() => {
    if (!group.current || !slopeEdge) return
    const dot = (camera.position.x - midX) * slopeEdge.nx + (camera.position.z - midZ) * slopeEdge.ny
    group.current.visible = dot > -0.08
  })

  if (!geometry) return null
  return (
    <group ref={group}>
      <mesh geometry={geometry} material={SLOPE_SURFACE} receiveShadow />
    </group>
  )
}

function SlopedCeilings({ edges, room }: { edges: EdgeMm[]; room: Room }) {
  const slopedCeilings = usePlannerStore((state) => state.slopedCeilings)
  const polygon = useMemo(() => getRoomPolygonMm(room), [room])
  return (
    <group>
      {slopedCeilings.map((ceiling) => (
        <SlopedCeilingMesh
          key={ceiling.id}
          ceiling={ceiling}
          edges={edges}
          polygon={polygon}
          room={room}
        />
      ))}
    </group>
  )
}

/* -------------------------------------------------------------- camera --- */

interface CameraRigProps {
  viewMode: ViewMode
  room: Room
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>
  selectedItem: PlacedItem | undefined
  cameraAction: CameraAction | null
  dragging: boolean
}

function CameraRig({ viewMode, room, controlsRef, selectedItem, cameraAction, dragging }: CameraRigProps) {
  const { camera, size, gl } = useThree()
  const polygon = useMemo(() => getRoomPolygonMm(room), [room])
  const appliedAction = useRef<number | null>(null)
  const look = useRef({ yaw: 0, pitch: -0.08 })
  const keys = useRef<Record<string, boolean>>({})

  const setDefaultCamera = useCallback(() => {
    const w = room.width / 1000
    const d = room.height / 1000
    const cx = w / 2
    const cz = d / 2

    if (camera instanceof THREE.PerspectiveCamera) {
      const fov = viewMode === "wireframe" ? 68 : 45
      if (camera.fov !== fov) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
    }

    if (viewMode === "wireframe") {
      const x = w * 0.18
      const z = d * 0.84
      const yaw = Math.atan2(-(cx - x), -(cz - z))
      camera.position.set(x, EYE_HEIGHT_M, z)
      look.current = { yaw, pitch: -0.12 }
      camera.rotation.set(-0.12, yaw, 0, "YXZ")
    } else if (viewMode === "2.5d") {
      camera.position.set(cx, 1.55, -Math.max(w, d) * 1.4)
      camera.lookAt(cx, 1.2, cz)
      if (camera instanceof THREE.OrthographicCamera) {
        camera.zoom = Math.max(20, Math.min(size.width / (w * 1.25), size.height / (d * 1.3)))
        camera.updateProjectionMatrix()
      }
    } else {
      const distance = Math.max(w, d) * 1.35
      camera.position.set(cx + distance * 0.72, distance * 0.82, cz + distance * 0.98)
      camera.lookAt(cx, 0.9, cz)
    }
    camera.updateProjectionMatrix()
    if (controlsRef.current) controlsRef.current.target.set(cx, 0.9, cz)
  }, [camera, controlsRef, room, size.height, size.width, viewMode])

  useEffect(() => {
    setDefaultCamera()
  }, [setDefaultCamera])

  useEffect(() => {
    if (!cameraAction || appliedAction.current === cameraAction.id) return
    appliedAction.current = cameraAction.id
    const target = controlsRef.current?.target ?? new THREE.Vector3(room.width / 2000, 0.9, room.height / 2000)

    const zoomBy = (factor: number) => {
      if (camera instanceof THREE.OrthographicCamera) {
        camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, 8, 400)
        camera.updateProjectionMatrix()
      } else {
        const offset = camera.position.clone().sub(target)
        camera.position.copy(target).add(offset.multiplyScalar(factor))
      }
    }

    if (cameraAction.type === "zoom-in") zoomBy(0.82)
    if (cameraAction.type === "zoom-out") zoomBy(1.22)
    if (cameraAction.type === "reset") setDefaultCamera()

    if (cameraAction.type === "focus" && selectedItem) {
      const center = itemCenterMm(selectedItem)
      const focusTarget = new THREE.Vector3(
        center.x / 1000,
        (getDefaultElevationMm(selectedItem) + getItemHeightMm(selectedItem) / 2) / 1000,
        center.y / 1000,
      )
      if (controlsRef.current) controlsRef.current.target.copy(focusTarget)
      const itemSpan = Math.max(selectedItem.width, selectedItem.height, getItemHeightMm(selectedItem)) / 1000
      if (camera instanceof THREE.OrthographicCamera) {
        camera.zoom = Math.min(size.width / (itemSpan * 2.4), size.height / (itemSpan * 2.4))
        camera.updateProjectionMatrix()
        const direction = camera.position.clone().sub(focusTarget).normalize()
        camera.position.copy(focusTarget).add(direction.multiplyScalar(Math.max(2, itemSpan * 3)))
        if (controlsRef.current) controlsRef.current.update()
      } else {
        const distance = Math.max(0.9, Math.max(selectedItem.width, selectedItem.height) / 1000 * 2.6)
        const direction = camera.position.clone().sub(focusTarget).normalize()
        camera.position.copy(focusTarget).add(direction.multiplyScalar(distance))
      }
    }

    if (cameraAction.type === "front" && selectedItem) {
      const center = itemCenterMm(selectedItem)
      const focusTarget = new THREE.Vector3(
        center.x / 1000,
        (getDefaultElevationMm(selectedItem) + getItemHeightMm(selectedItem) / 2) / 1000,
        center.y / 1000,
      )
      const angle = (selectedItem.rotation * Math.PI) / 180
      const front = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).normalize()
      const widthM = Math.max(selectedItem.width, 400) / 1000
      const heightM = Math.max(getItemHeightMm(selectedItem), 400) / 1000
      const distance = Math.max(1.1, Math.max(widthM, heightM) * 1.7)

      camera.position.copy(focusTarget).add(front.multiplyScalar(distance))
      camera.lookAt(focusTarget)
      if (camera instanceof THREE.OrthographicCamera) {
        camera.zoom = Math.min(size.width / (widthM * 2.3), size.height / (heightM * 2.5))
        camera.updateProjectionMatrix()
      }
      if (controlsRef.current) {
        controlsRef.current.target.copy(focusTarget)
        controlsRef.current.update()
      }
    }
  }, [camera, cameraAction, controlsRef, room, selectedItem, setDefaultCamera, size.height, size.width])

  useEffect(() => {
    if (viewMode !== "wireframe") return
    let draggingLook = false
    let lastX = 0
    let lastY = 0

    const onDown = (event: PointerEvent) => {
      draggingLook = true
      lastX = event.clientX
      lastY = event.clientY
    }
    const onUp = () => { draggingLook = false }
    const onMove = (event: PointerEvent) => {
      if (!draggingLook) return
      look.current.yaw -= (event.clientX - lastX) * 0.004
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch - (event.clientY - lastY) * 0.004, -1.2, 1.2)
      lastX = event.clientX
      lastY = event.clientY
    }
    const onKeyDown = (event: KeyboardEvent) => { keys.current[event.key.toLowerCase()] = true }
    const onKeyUp = (event: KeyboardEvent) => { keys.current[event.key.toLowerCase()] = false }

    gl.domElement.addEventListener("pointerdown", onDown)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)

    return () => {
      gl.domElement.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
      keys.current = {}
    }
  }, [gl, viewMode])

  useFrame(() => {
    if (viewMode !== "wireframe") return
    camera.rotation.set(look.current.pitch, look.current.yaw, 0, "YXZ")

    const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, look.current.yaw, 0, "YXZ"))
    const right = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, look.current.yaw, 0, "YXZ"))
    const movement = new THREE.Vector3()
    if (keys.current["w"] || keys.current["arrowup"]) movement.add(forward)
    if (keys.current["s"] || keys.current["arrowdown"]) movement.sub(forward)
    if (keys.current["d"] || keys.current["arrowright"]) movement.add(right)
    if (keys.current["a"] || keys.current["arrowleft"]) movement.sub(right)
    if (movement.lengthSq() === 0) return

    movement.normalize().multiplyScalar(0.055)
    const next = camera.position.clone().add(movement)
    next.y = EYE_HEIGHT_M
    if (pointInPolygonMm({ x: next.x * 1000, y: next.z * 1000 }, polygon)) camera.position.copy(next)
  })

  const w = room.width / 1000
  const d = room.height / 1000

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={viewMode !== "wireframe" && !dragging}
      enableRotate={viewMode === "3d"}
      enablePan={viewMode !== "2.5d"}
      enableDamping
      dampingFactor={0.12}
      minDistance={0.4}
      maxDistance={Math.max(w, d) * 5}
      maxPolarAngle={Math.PI / 2.02}
      target={[w / 2, 0.9, d / 2]}
    />
  )
}

/* --------------------------------------------------------------- scene --- */

interface SceneContentProps {
  viewMode: ViewMode
  room: Room
  selectedItem: PlacedItem | undefined
  cameraAction: CameraAction | null
}

function SceneContent({ viewMode, room, selectedItem, cameraAction }: SceneContentProps) {
  const { camera, gl } = useThree()
  const placedItems = usePlannerStore((state) => state.placedItems)
  const selectedItemId = usePlannerStore((state) => state.selectedItemId)
  const setSelectedItemId = usePlannerStore((state) => state.setSelectedItemId)
  const updatePlacedItem = usePlannerStore((state) => state.updatePlacedItem)
  const saveToHistory = usePlannerStore((state) => state.saveToHistory)

  const edges = useMemo(() => getRoomEdgesMm(getRoomPolygonMm(room)), [room])
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const raycaster = useMemo(() => new THREE.Raycaster(), [])
  const floorPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), [])

  const beginDrag = (item: PlacedItem, event: ThreeEvent<PointerEvent>) => {
    setSelectedItemId(item.id)
    if (viewMode === "wireframe") return
    event.stopPropagation()
    if (controlsRef.current) controlsRef.current.enabled = false
    setDraggingId(item.id)
  }

  useEffect(() => {
    if (!draggingId) return
    const item = placedItems.find((candidate) => candidate.id === draggingId)
    if (!item) return

    floorPlane.constant = -getDefaultElevationMm(item) / 1000

    const handleMove = (event: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect()
      const pointer = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
      const point = new THREE.Vector3()
      if (!raycaster.ray.intersectPlane(floorPlane, point)) return
      const isSegment = item.type === "wall-segment" || item.type === "separation-line"
      if (isSegment) {
        updatePlacedItem(item.id, {
          x: snap(point.x * 1000),
          y: snap(point.z * 1000),
        })
        return
      }
      const desiredX = snap(point.x * 1000 - item.width / 2)
      const desiredY = snap(point.z * 1000 - item.height / 2)
      const clamped = resolveFreePlacement(room, item, placedItems, desiredX, desiredY)
      updatePlacedItem(item.id, clamped)
    }
    const handleUp = () => {
      saveToHistory()
      setDraggingId(null)
      if (controlsRef.current) controlsRef.current.enabled = viewMode !== "wireframe"
    }

    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", handleUp)
    return () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", handleUp)
    }
  }, [camera, draggingId, floorPlane, gl, placedItems, raycaster, room, saveToHistory, updatePlacedItem, viewMode])

  // Drag products from the catalog straight into the 3D room.
  useEffect(() => {
    const canvas = gl.domElement
    const onDragOver = (event: DragEvent) => event.preventDefault()
    const onDrop = (event: DragEvent) => {
      event.preventDefault()
      const type = event.dataTransfer?.getData("itemType")
      if (!type) return
      if (type.toLowerCase().includes("roof window") && usePlannerStore.getState().slopedCeilings.length === 0) return
      const rect = canvas.getBoundingClientRect()
      const pointer = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
      const point = new THREE.Vector3()
      if (!raycaster.ray.intersectPlane(floorPlane, point)) return
      const width = Number(event.dataTransfer?.getData("itemWidth")) || 600
      const depth = Number(event.dataTransfer?.getData("itemHeight")) || 600
      const productRef = event.dataTransfer?.getData("itemRef") || undefined
      const candidate: PlacedItem = {
        id: `item-${Date.now()}`,
        type,
        x: 0,
        y: 0,
        rotation: 0,
        width,
        height: depth,
        productRef,
      }
      const placement = getPlacementForItem(
        room,
        candidate,
        usePlannerStore.getState().placedItems,
        { x: point.x * 1000, y: point.z * 1000 },
      )
      usePlannerStore.getState().addPlacedItem({ ...candidate, ...placement })
      usePlannerStore.getState().setSelectedItemId(candidate.id)
    }
    canvas.addEventListener("dragover", onDragOver)
    canvas.addEventListener("drop", onDrop)
    return () => {
      canvas.removeEventListener("dragover", onDragOver)
      canvas.removeEventListener("drop", onDrop)
    }
  }, [camera, floorPlane, gl, raycaster, room])

  const rotateItem = (itemId: string, rotation: number) => {
    const current = usePlannerStore.getState().placedItems.find((candidate) => candidate.id === itemId)
    if (!current) return
    const rotated = { ...current, rotation }
    const clamped = resolveFreePlacement(room, rotated, placedItems, current.x, current.y)
    updatePlacedItem(itemId, clamped)
  }

  return (
    <>
      <CameraRig
        viewMode={viewMode}
        room={room}
        controlsRef={controlsRef}
        selectedItem={selectedItem}
        cameraAction={cameraAction}
        dragging={Boolean(draggingId)}
      />

      <Suspense fallback={null}>
        <RoomFloor room={room} />
        <RoomWalls room={room} edges={edges} />
        <RoomOpenings
          items={placedItems}
          edges={edges}
          selectedItemId={selectedItemId}
          onBeginDrag={beginDrag}
        />
        <StructuralSegments items={placedItems} room={room} />
        <WaterSupplyMarkers />
        <SlopedCeilings edges={edges} room={room} />
        {placedItems
          .filter((item) => !isOpeningItem(item) && item.type !== "wall-segment" && item.type !== "separation-line")
          .map((item) => (
            <FurnitureItem
              key={item.id}
              item={item}
              selected={selectedItemId === item.id}
              onBeginDrag={beginDrag}
            />
          ))}
        {selectedItem && viewMode !== "wireframe" && !draggingId && (
          <ItemHandles
            item={selectedItem}
            onBeginDrag={beginDrag}
            onRotate={rotateItem}
            onRotateEnd={saveToHistory}
          />
        )}
      </Suspense>
    </>
  )
}

/* ----------------------------------------------------------- toolbar --- */

function SelectionToolbar({ item }: { item: PlacedItem }) {
  const room = usePlannerStore((state) => state.room)
  const updatePlacedItem = usePlannerStore((state) => state.updatePlacedItem)
  const removePlacedItem = usePlannerStore((state) => state.removePlacedItem)
  const addPlacedItem = usePlannerStore((state) => state.addPlacedItem)
  const setSelectedItemId = usePlannerStore((state) => state.setSelectedItemId)
  const requestCameraAction = usePlannerStore((state) => state.requestCameraAction)
  const setViewMode = usePlannerStore((state) => state.setViewMode)
  const saveToHistory = usePlannerStore((state) => state.saveToHistory)

  const elevation = getDefaultElevationMm(item)
  const height = getItemHeightMm(item)
  const ceiling = room?.ceilingHeight ?? 2500

  const changeElevation = (delta: number) => {
    const next = THREE.MathUtils.clamp(elevation + delta, 0, Math.max(0, ceiling - height - 50))
    updatePlacedItem(item.id, { elevationMm: next })
    saveToHistory()
  }

  return (
    <div className="absolute bottom-[92px] left-1/2 z-10 flex -translate-x-1/2 items-center justify-center gap-1 rounded-lg border border-[#dfdfdf] bg-white p-2 shadow-lg">
      <span className="mr-1 flex items-center gap-1 whitespace-nowrap border-r border-[#e5e5e5] pr-2 text-[11px] font-semibold text-[#484848]">
        <Move className="h-4 w-4" />
        Drag to move
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="h-9 gap-1.5 text-xs"
        title="Rotate 15 degrees"
        onClick={() => {
          updatePlacedItem(item.id, { rotation: (item.rotation + 15) % 360 })
          saveToHistory()
        }}
      >
        <RotateCcw className="h-4 w-4" /> Rotate
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-9 gap-1.5 text-xs"
        title="Straight-on front elevation of this item"
        onClick={() => {
          setViewMode("2.5d")
          requestCameraAction("front", item.id)
        }}
      >
        <Scan className="h-4 w-4" /> Front view
      </Button>
      <Button variant="ghost" size="icon" className="h-9 w-9" title="Elevate" onClick={() => changeElevation(100)}>
        <ArrowUp className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="h-9 w-9" title="Lower" onClick={() => changeElevation(-100)}>
        <ArrowDown className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-9 gap-1.5 text-xs"
        onClick={() => requestCameraAction("focus", item.id)}
      >
        <Focus className="h-4 w-4" /> Zoom to
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-9 gap-1.5 text-xs"
        onClick={() => {
          if (!room) return
          const duplicate = { ...item, id: `item-${Date.now()}`, x: item.x + 150, y: item.y + 150 }
          const clamped = resolveFreePlacement(
            room,
            duplicate,
            usePlannerStore.getState().placedItems,
            duplicate.x,
            duplicate.y,
          )
          addPlacedItem({ ...duplicate, ...clamped })
          setSelectedItemId(duplicate.id)
        }}
      >
        <Copy className="h-4 w-4" /> Duplicate
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 text-[#c40027]"
        title="Remove"
        onClick={() => {
          removePlacedItem(item.id)
          setSelectedItemId(null)
        }}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="h-9 w-9" title="Deselect" onClick={() => setSelectedItemId(null)}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------ export --- */

export default function PlannerScene3D() {
  const room = usePlannerStore((state) => state.room)
  const viewMode = usePlannerStore((state) => state.viewMode)
  const selectedItemId = usePlannerStore((state) => state.selectedItemId)
  const placedItems = usePlannerStore((state) => state.placedItems)
  const cameraAction = usePlannerStore((state) => state.cameraAction)
  const setViewMode = usePlannerStore((state) => state.setViewMode)

  const selectedItem = placedItems.find((item) => item.id === selectedItemId)
  const isWalkthrough = viewMode === "wireframe"
  const span = Math.max(room?.width ?? 4000, room?.height ?? 4000) / 1000
  const cx = (room?.width ?? 4000) / 2000
  const cz = (room?.height ?? 4000) / 2000

  if (!room) return null

  return (
    <div className="planner-3d-canvas absolute inset-0 h-full w-full bg-[#f2f0eb]">
      <Canvas
        key={viewMode}
        shadows
        orthographic={viewMode === "2.5d"}
        camera={{ fov: 45, near: 0.01, far: 1000, position: [4, 4, 6] }}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          gl.shadowMap.type = THREE.PCFSoftShadowMap
        }}
        onPointerMissed={() => usePlannerStore.getState().setSelectedItemId(null)}
      >
        <color attach="background" args={["#f2f0eb"]} />
        <ambientLight intensity={0.55} />
        <hemisphereLight args={["#ffffff", "#b7b1a6", 0.8]} />
        <directionalLight
          position={[cx + span * 0.55, span * 1.8, cz + span * 0.65]}
          intensity={2.2}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.00035}
          shadow-camera-left={-span}
          shadow-camera-right={span}
          shadow-camera-top={span}
          shadow-camera-bottom={-span}
          shadow-camera-near={0.1}
          shadow-camera-far={span * 6}
        />
        <directionalLight position={[cx - span * 0.7, span * 1.1, cz - span * 0.5]} intensity={0.45} color="#e3ecf6" />
        <SceneContent
          viewMode={viewMode}
          room={room}
          selectedItem={selectedItem}
          cameraAction={cameraAction}
        />
      </Canvas>

      {isWalkthrough && (
        <div className="absolute left-4 top-4 z-10 flex items-center gap-3 rounded-lg border border-[#dfdfdf] bg-white px-4 py-2 text-xs text-[#484848] shadow-md">
          <span><strong>Virtual visit</strong> — drag to look around, use W/A/S/D or arrow keys to walk.</span>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setViewMode("3d")}>
            Exit visit
          </Button>
        </div>
      )}

      {!isWalkthrough && selectedItem && <SelectionToolbar item={selectedItem} />}
    </div>
  )
}
