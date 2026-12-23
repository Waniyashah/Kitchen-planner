"use client"

import { useEffect, useMemo } from "react"
import * as THREE from "three"
import { Edges, RoundedBox } from "@react-three/drei"
import type { ThreeEvent } from "@react-three/fiber"
import type { PlacedItem } from "@/lib/planner-store"
import { getDefaultElevationMm, getItemHeightMm, getProductByRef } from "@/lib/product-lookup"
import { getItemCenterMm } from "@/lib/placement"

/* ------------------------------------------------------------ materials --- */

const MATERIALS = {
  carcass: new THREE.MeshStandardMaterial({ color: "#f3f0ea", roughness: 0.62, metalness: 0.02 }),
  door: new THREE.MeshStandardMaterial({ color: "#f8f6f1", roughness: 0.4, metalness: 0.015 }),
  doorShade: new THREE.MeshStandardMaterial({ color: "#e9e5de", roughness: 0.5, metalness: 0.01 }),
  worktop: new THREE.MeshStandardMaterial({ color: "#b7b4ac", roughness: 0.34, metalness: 0.06 }),
  worktopDark: new THREE.MeshStandardMaterial({ color: "#4b4a47", roughness: 0.38, metalness: 0.12 }),
  plinth: new THREE.MeshStandardMaterial({ color: "#8d8983", roughness: 0.82 }),
  metal: new THREE.MeshStandardMaterial({ color: "#9aa0a4", metalness: 0.82, roughness: 0.26 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: "#5c6165", metalness: 0.75, roughness: 0.32 }),
  blackGlass: new THREE.MeshStandardMaterial({ color: "#15181b", roughness: 0.16, metalness: 0.4 }),
  stainless: new THREE.MeshStandardMaterial({ color: "#b9bec2", metalness: 0.85, roughness: 0.28 }),
  glass: new THREE.MeshPhysicalMaterial({
    color: "#d6e6ea",
    transparent: true,
    opacity: 0.32,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
  }),
  wood: new THREE.MeshStandardMaterial({ color: "#c6a273", roughness: 0.58, metalness: 0.02 }),
  woodLight: new THREE.MeshStandardMaterial({ color: "#ddc39a", roughness: 0.62 }),
  fabric: new THREE.MeshStandardMaterial({ color: "#a9a399", roughness: 0.95 }),
  white: new THREE.MeshStandardMaterial({ color: "#f4f2ed", roughness: 0.55 }),
  outline: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }),
  gasGold: new THREE.MeshStandardMaterial({ color: "#d8a521", metalness: 0.62, roughness: 0.32 }),
  waterCopper: new THREE.MeshStandardMaterial({ color: "#b87333", metalness: 0.6, roughness: 0.34 }),
  pipeGray: new THREE.MeshStandardMaterial({ color: "#8c9196", metalness: 0.5, roughness: 0.4 }),
  plasticDark: new THREE.MeshStandardMaterial({ color: "#24272a", metalness: 0.12, roughness: 0.52 }),
  plasticLight: new THREE.MeshStandardMaterial({ color: "#e7e5df", roughness: 0.5 }),
  plateBlack: new THREE.MeshStandardMaterial({ color: "#2b2c2e", roughness: 0.62, metalness: 0.02 }),
  rockerBlack: new THREE.MeshStandardMaterial({ color: "#1c1d1f", roughness: 0.48, metalness: 0.03 }),
  socketHole: new THREE.MeshStandardMaterial({ color: "#0d0e10", roughness: 0.85 }),
  socketMetal: new THREE.MeshStandardMaterial({ color: "#c8c6bf", metalness: 0.78, roughness: 0.28 }),
  radiatorBody: new THREE.MeshStandardMaterial({ color: "#191a1b", roughness: 0.64, metalness: 0.05 }),
  radiatorRib: new THREE.MeshStandardMaterial({ color: "#2c2d2f", roughness: 0.58, metalness: 0.08 }),
  copperPipe: new THREE.MeshStandardMaterial({ color: "#df8c4e", metalness: 0.72, roughness: 0.26 }),
  copperOrange: new THREE.MeshStandardMaterial({ color: "#e8943f", metalness: 0.65, roughness: 0.3 }),
  pipeSilver: new THREE.MeshStandardMaterial({ color: "#a4a9ad", metalness: 0.32, roughness: 0.52 }),
  pipeCap: new THREE.MeshStandardMaterial({ color: "#dfe4e7", metalness: 0.05, roughness: 0.18, transparent: true, opacity: 0.78 }),
}

const PANEL_THICKNESS = 0.018
const PANEL_GAP = 0.0035
const SIDE_INSET = 0.003
const PLINTH_HEIGHT = 0.1
const WORKTOP_THICKNESS = 0.03
const SELECTION_COLOR = "#00a5a8"

/* --------------------------------------------------------------- helpers --- */

interface PanelColumn {
  x0: number
  x1: number
}

interface PanelRow {
  y0: number
  y1: number
}

type PanelKind = "door" | "drawer" | "glass" | "steel"

function columns(width: number, count: number): PanelColumn[] {
  const usable = width - SIDE_INSET * 2 - PANEL_GAP * (count - 1)
  const columnWidth = usable / count
  return Array.from({ length: count }, (_, index) => {
    const x0 = -width / 2 + SIDE_INSET + index * (columnWidth + PANEL_GAP)
    return { x0, x1: x0 + columnWidth }
  })
}

function rows(bottom: number, top: number, fractions: number[]): PanelRow[] {
  const usable = top - bottom - PANEL_GAP * (fractions.length - 1)
  let y = top
  return fractions.map((fraction) => {
    const height = usable * fraction
    const y1 = y
    const y0 = y1 - height
    y = y0 - PANEL_GAP
    return { y0, y1 }
  })
}

function Handle({
  position,
  length,
  vertical = true,
  material = MATERIALS.metal,
}: {
  position: [number, number, number]
  length: number
  vertical?: boolean
  material?: THREE.Material
}) {
  return (
    <mesh position={position} material={material} castShadow>
      <boxGeometry args={vertical ? [0.012, length, 0.016] : [length, 0.012, 0.016]} />
    </mesh>
  )
}

function DoorPanel({
  column,
  row,
  z,
  kind,
  material,
}: {
  column: PanelColumn
  row: PanelRow
  z: number
  kind: PanelKind
  material: THREE.Material
}) {
  const width = Math.max(0.02, column.x1 - column.x0)
  const height = Math.max(0.02, row.y1 - row.y0)
  const x = (column.x0 + column.x1) / 2
  const y = (row.y0 + row.y1) / 2

  return (
    <group position={[x, y, z]}>
      <RoundedBox args={[width, height, PANEL_THICKNESS]} radius={0.0016} smoothness={2} material={material} castShadow receiveShadow />
      {kind === "glass" && (
        <>
          <RoundedBox
            args={[Math.max(0.04, width - 0.07), Math.max(0.04, height - 0.07), 0.005]}
            radius={0.001}
            smoothness={1}
            position={[0, 0, PANEL_THICKNESS / 2 + 0.002]}
            material={MATERIALS.glass}
          />
          <mesh position={[0, 0, -PANEL_THICKNESS / 2 - 0.002]} material={MATERIALS.doorShade}>
            <boxGeometry args={[width - 0.02, height - 0.02, 0.004]} />
          </mesh>
        </>
      )}
    </group>
  )
}

/* --------------------------------------------------------------- cabinet --- */

interface CabinetGeometryProps {
  width: number
  depth: number
  height: number
  category: "base" | "wall" | "high"
  subcategory: string
  name: string
}

function cabinetFrontLayout(
  subcategory: string,
  width: number,
  bottom: number,
  top: number,
): Array<{ column: PanelColumn; row: PanelRow; kind: PanelKind }> {
  const label = subcategory.toLowerCase()

  if (label.includes("dishwasher")) {
    return [{ column: columns(width, 1)[0], row: rows(bottom, top, [1])[0], kind: "steel" }]
  }

  if (label.includes("drawers") && !label.includes("door")) {
    const cols = columns(width, 1)
    return rows(bottom, top, [0.18, 0.36, 0.46]).map((row, index) => ({
      column: cols[0],
      row,
      kind: index === 1 ? "drawer" : "drawer",
    }))
  }

  if (label.includes("door & drawer")) {
    const cols = columns(width, 1)
    const [drawerRow, doorRow] = rows(bottom, top, [0.18, 0.82])
    return [
      { column: cols[0], row: drawerRow, kind: "drawer" },
      { column: cols[0], row: doorRow, kind: "door" },
    ]
  }

  if (label.includes("open")) return []

  if (label.includes("glass")) {
    const count = width > 0.72 ? 2 : 1
    const panelRows = rows(bottom, top, [1])[0]
    return columns(width, count).map((column) => ({ column, row: panelRows, kind: "glass" }))
  }

  const count = width > 0.72 ? 2 : 1
  const panelRows = rows(bottom, top, [1])[0]
  return columns(width, count).map((column) => ({ column, row: panelRows, kind: "door" }))
}

function BaseCabinet({ width, depth, height, subcategory, name }: Omit<CabinetGeometryProps, "category">) {
  const bodyBottom = PLINTH_HEIGHT
  const bodyTop = height - WORKTOP_THICKNESS
  const bodyHeight = Math.max(0.1, bodyTop - bodyBottom)
  const bodyDepth = Math.max(0.08, depth - 0.02)
  const frontZ = depth / 2 - PANEL_THICKNESS / 2
  const label = subcategory.toLowerCase()
  const fronts = cabinetFrontLayout(subcategory, width, bodyBottom, bodyTop)

  return (
    <group>
      {/* recessed plinth */}
      <mesh position={[0, PLINTH_HEIGHT / 2, -0.02]} material={MATERIALS.plinth} receiveShadow castShadow>
        <boxGeometry args={[Math.max(0.05, width - 0.05), PLINTH_HEIGHT, Math.max(0.05, depth - 0.06)]} />
      </mesh>

      {/* carcass */}
      <mesh position={[0, bodyBottom + bodyHeight / 2, -0.01]} material={MATERIALS.carcass} castShadow receiveShadow>
        <boxGeometry args={[width, bodyHeight, bodyDepth]} />
      </mesh>

      {/* door and drawer fronts */}
      {fronts.map((front, index) => (
        <DoorPanel
          key={index}
          column={front.column}
          row={front.row}
          z={frontZ}
          kind={front.kind}
          material={front.kind === "steel" ? MATERIALS.stainless : MATERIALS.door}
        />
      ))}

      {/* handles */}
      {fronts.map((front, index) => {
        const width_ = front.column.x1 - front.column.x0
        if (front.kind === "drawer") {
          return (
            <Handle
              key={`h-${index}`}
              position={[(front.column.x0 + front.column.x1) / 2, front.row.y1 - 0.035, depth / 2 + 0.012]}
              length={Math.min(0.16, width_ * 0.45)}
              vertical={false}
            />
          )
        }
        if (front.kind === "steel") {
          return (
            <Handle
              key={`h-${index}`}
              position={[(front.column.x0 + front.column.x1) / 2, front.row.y1 - 0.075, depth / 2 + 0.014]}
              length={width_ * 0.7}
              vertical={false}
            />
          )
        }
        if (front.kind === "glass") return null
        const handleX =
          fronts.length > 1
            ? front.column.x0 > 0
              ? front.column.x0 + 0.045
              : front.column.x1 - 0.045
            : front.column.x1 - 0.05
        return (
          <Handle
            key={`h-${index}`}
            position={[handleX, front.row.y1 - 0.075, depth / 2 + 0.012]}
            length={0.14}
          />
        )
      })}

      {/* worktop with a small front overhang */}
      <mesh
        position={[0, height - WORKTOP_THICKNESS / 2, 0.012]}
        material={label.includes("dark") || name.toLowerCase().includes("black") ? MATERIALS.worktopDark : MATERIALS.worktop}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width + 0.018, WORKTOP_THICKNESS, depth + 0.024]} />
      </mesh>

      {label.includes("sink") && <SinkDetails width={width} depth={depth} height={height} />}
      {label.includes("hob") && !label.includes("oven") && <HobDetails width={width} depth={depth} height={height} />}
      {label.includes("oven") && <BaseOvenDetails width={width} depth={depth} height={height} />}
    </group>
  )
}

function SinkDetails({ width, depth, height }: { width: number; depth: number; height: number }) {
  const sinkWidth = Math.min(0.56, width * 0.72)
  const sinkDepth = Math.min(0.42, depth * 0.66)
  return (
    <group position={[0, height, 0.01]}>
      <mesh position={[0, 0.004, 0]} material={MATERIALS.stainless} castShadow receiveShadow>
        <boxGeometry args={[sinkWidth, 0.008, sinkDepth]} />
      </mesh>
      <mesh position={[0, 0.009, 0]} material={MATERIALS.darkMetal}>
        <boxGeometry args={[sinkWidth - 0.05, 0.004, sinkDepth - 0.05]} />
      </mesh>
      <mesh position={[0, 0.008, -depth / 2 + 0.13]} material={MATERIALS.stainless} castShadow>
        <cylinderGeometry args={[0.014, 0.016, 0.28, 16]} />
      </mesh>
      <mesh position={[0, 0.28, -depth / 2 + 0.2]} rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.stainless} castShadow>
        <cylinderGeometry args={[0.011, 0.011, 0.16, 16]} />
      </mesh>
    </group>
  )
}

function HobDetails({ width, depth, height }: { width: number; depth: number; height: number }) {
  const hobWidth = Math.min(0.56, width * 0.82)
  const hobDepth = Math.min(0.48, depth * 0.76)
  const radius = Math.min(hobWidth, hobDepth) * 0.11
  const positions: Array<[number, number]> = [
    [-hobWidth * 0.25, -hobDepth * 0.24],
    [hobWidth * 0.25, -hobDepth * 0.24],
    [-hobWidth * 0.25, hobDepth * 0.24],
    [hobWidth * 0.25, hobDepth * 0.24],
  ]
  return (
    <group position={[0, height, 0.01]}>
      <mesh position={[0, 0.005, 0]} material={MATERIALS.blackGlass} castShadow>
        <boxGeometry args={[hobWidth, 0.01, hobDepth]} />
      </mesh>
      {positions.map(([x, z], index) => (
        <mesh key={index} position={[x, 0.011, z]} rotation={[-Math.PI / 2, 0, 0]} material={MATERIALS.darkMetal}>
          <ringGeometry args={[radius * 0.72, radius, 28]} />
        </mesh>
      ))}
    </group>
  )
}

function BaseOvenDetails({ width, depth, height }: { width: number; depth: number; height: number }) {
  return (
    <group position={[0, height - WORKTOP_THICKNESS - 0.26, depth / 2 + 0.002]}>
      <mesh material={MATERIALS.blackGlass} castShadow>
        <boxGeometry args={[width * 0.78, 0.46, 0.014]} />
      </mesh>
      <mesh position={[0, 0.18, 0.02]} material={MATERIALS.metal} castShadow>
        <boxGeometry args={[width * 0.62, 0.014, 0.02]} />
      </mesh>
    </group>
  )
}

function WallCabinet({ width, depth, height, subcategory }: Omit<CabinetGeometryProps, "category">) {
  const bodyDepth = Math.max(0.06, depth - 0.01)
  const frontZ = depth / 2 - PANEL_THICKNESS / 2
  const fronts = cabinetFrontLayout(subcategory, width, 0, height)
  const label = subcategory.toLowerCase()

  return (
    <group>
      <mesh position={[0, height / 2, -0.005]} material={MATERIALS.carcass} castShadow receiveShadow>
        <boxGeometry args={[width, height, bodyDepth]} />
      </mesh>
      {fronts.map((front, index) => (
        <DoorPanel
          key={index}
          column={front.column}
          row={front.row}
          z={frontZ}
          kind={front.kind}
          material={front.kind === "steel" ? MATERIALS.stainless : MATERIALS.door}
        />
      ))}
      {fronts.map((front, index) => {
        if (front.kind === "glass" || front.kind === "steel") return null
        const width_ = front.column.x1 - front.column.x0
        if (front.kind === "drawer") {
          return (
            <Handle
              key={`h-${index}`}
              position={[(front.column.x0 + front.column.x1) / 2, front.row.y1 - 0.035, depth / 2 + 0.012]}
              length={Math.min(0.16, width_ * 0.45)}
              vertical={false}
            />
          )
        }
        const handleX =
          fronts.length > 1
            ? front.column.x0 > 0
              ? front.column.x0 + 0.045
              : front.column.x1 - 0.045
            : front.column.x1 - 0.05
        return (
          <Handle
            key={`h-${index}`}
            position={[handleX, front.row.y0 + 0.075, depth / 2 + 0.012]}
            length={0.14}
          />
        )
      })}
      {label.includes("shelf") && (
        <mesh position={[0, 0, 0.02]} material={MATERIALS.woodLight}>
          <boxGeometry args={[Math.max(0.05, width - 0.08), 0.018, Math.max(0.05, depth - 0.08)]} />
        </mesh>
      )}
    </group>
  )
}

function HighCabinet({ width, depth, height, subcategory }: Omit<CabinetGeometryProps, "category">) {
  const bodyBottom = PLINTH_HEIGHT
  const bodyHeight = Math.max(0.1, height - PLINTH_HEIGHT)
  const bodyDepth = Math.max(0.08, depth - 0.02)
  const frontZ = depth / 2 - PANEL_THICKNESS / 2
  const label = subcategory.toLowerCase()
  const fronts = cabinetFrontLayout(subcategory, width, bodyBottom, height)
  const tallHandle = height > 1.7

  return (
    <group>
      <mesh position={[0, PLINTH_HEIGHT / 2, -0.02]} material={MATERIALS.plinth} castShadow receiveShadow>
        <boxGeometry args={[Math.max(0.05, width - 0.05), PLINTH_HEIGHT, Math.max(0.05, depth - 0.06)]} />
      </mesh>
      <mesh position={[0, bodyBottom + bodyHeight / 2, -0.01]} material={MATERIALS.carcass} castShadow receiveShadow>
        <boxGeometry args={[width, bodyHeight, bodyDepth]} />
      </mesh>
      {fronts.map((front, index) => (
        <DoorPanel
          key={index}
          column={front.column}
          row={front.row}
          z={frontZ}
          kind={front.kind}
          material={front.kind === "steel" ? MATERIALS.stainless : MATERIALS.door}
        />
      ))}
      {fronts.map((front, index) => {
        if (front.kind === "glass" || front.kind === "steel") return null
        const width_ = front.column.x1 - front.column.x0
        if (front.kind === "drawer") {
          return (
            <Handle
              key={`h-${index}`}
              position={[(front.column.x0 + front.column.x1) / 2, front.row.y1 - 0.035, depth / 2 + 0.012]}
              length={Math.min(0.16, width_ * 0.45)}
              vertical={false}
            />
          )
        }
        const handleX =
          fronts.length > 1
            ? front.column.x0 > 0
              ? front.column.x0 + 0.045
              : front.column.x1 - 0.045
            : front.column.x1 - 0.05
        return (
          <Handle
            key={`h-${index}`}
            position={[handleX, front.row.y1 - (tallHandle ? 0.12 : 0.075), depth / 2 + 0.012]}
            length={tallHandle ? 0.34 : 0.14}
          />
        )
      })}

      {(label.includes("oven") || label.includes("microwave")) && (
        <OvenDetails width={width} depth={depth} height={height} subcategory={subcategory} />
      )}
    </group>
  )
}

function OvenDetails({ width, depth, subcategory, height }: { width: number; depth: number; height: number; subcategory: string }) {
  const label = subcategory.toLowerCase()
  const panels: Array<{ y: number; h: number }> = []
  if (label.includes("microwave") && !label.includes("oven &")) panels.push({ y: 1.52, h: 0.36 })
  if (label.includes("oven")) panels.push({ y: 0.98, h: 0.6 })
  if (label.includes("oven &")) panels.push({ y: 1.55, h: 0.36 })

  return (
    <group position={[0, 0, depth / 2 + 0.002]}>
      {panels.map((panel, index) => (
        <group key={index} position={[0, Math.min(panel.y, height - panel.h - 0.1), 0]}>
          <mesh material={MATERIALS.blackGlass} castShadow>
            <boxGeometry args={[width * 0.76, panel.h, 0.014]} />
          </mesh>
          <mesh position={[0, panel.h / 2 - 0.07, 0.02]} material={MATERIALS.metal} castShadow>
            <boxGeometry args={[width * 0.6, 0.014, 0.02]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* ---------------------------------------------------------------- corner --- */

function chamferShape(width: number, depth: number, cut: number): THREE.Shape {
  const shape = new THREE.Shape()
  shape.moveTo(-width / 2, -depth / 2)
  shape.lineTo(width / 2, -depth / 2)
  shape.lineTo(width / 2, depth / 2 - cut)
  shape.lineTo(width / 2 - cut, depth / 2)
  shape.lineTo(-width / 2, depth / 2)
  shape.closePath()
  return shape
}

function ChamferedShell({
  width,
  depth,
  height,
  cut,
  y,
  material,
}: {
  width: number
  depth: number
  height: number
  cut: number
  y: number
  material: THREE.Material
}) {
  const geometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(chamferShape(width, depth, cut), { depth: height, bevelEnabled: false })
    geometry.computeVertexNormals()
    return geometry
  }, [width, depth, height, cut])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh
      geometry={geometry}
      rotation={[Math.PI / 2, 0, 0]}
      position={[0, y + height, 0]}
      material={material}
      castShadow
      receiveShadow
    />
  )
}

function CornerCabinet({
  width,
  depth,
  height,
  category,
  subcategory,
}: CabinetGeometryProps) {
  const cut = Math.min(width * 0.42, depth * 0.62)
  const isBase = category === "base"
  const bodyBottom = isBase ? PLINTH_HEIGHT : 0
  const bodyTop = isBase ? height - WORKTOP_THICKNESS : height
  const bodyHeight = Math.max(0.1, bodyTop - bodyBottom)
  const tunnelWidth = cut * Math.SQRT2

  return (
    <group>
      {isBase && (
        <ChamferedShell
          width={Math.max(0.05, width - 0.05)}
          depth={Math.max(0.05, depth - 0.06)}
          height={PLINTH_HEIGHT}
          cut={Math.max(0.02, cut - 0.03)}
          y={0}
          material={MATERIALS.plinth}
        />
      )}
      <ChamferedShell width={width} depth={depth} height={bodyHeight} cut={cut} y={bodyBottom} material={MATERIALS.carcass} />

      <group
        position={[width / 2 - cut / 2 + 0.009 * Math.SQRT1_2, bodyBottom + bodyHeight / 2, depth / 2 - cut / 2 + 0.009 * Math.SQRT1_2]}
        rotation={[0, Math.PI / 4, 0]}
      >
        <RoundedBox
          args={[tunnelWidth, bodyHeight - 0.01, PANEL_THICKNESS]}
          radius={0.0016}
          smoothness={2}
          material={MATERIALS.door}
          castShadow
          receiveShadow
        />
      </group>

      <Handle
        position={[width / 2 - cut / 2 + 0.05 * Math.SQRT1_2, bodyBottom + bodyHeight - 0.09, depth / 2 - cut / 2 + 0.05 * Math.SQRT1_2]}
        length={0.14}
      />

      {isBase && (
        <ChamferedShell
          width={width + 0.018}
          depth={depth + 0.018}
          height={WORKTOP_THICKNESS}
          cut={cut + 0.01}
          y={height - WORKTOP_THICKNESS}
          material={MATERIALS.worktop}
        />
      )}

      {subcategory.toLowerCase().includes("glass") && (
        <group
          position={[width / 2 - cut / 2, bodyBottom + bodyHeight / 2, depth / 2 - cut / 2]}
          rotation={[0, Math.PI / 4, 0]}
        >
          <mesh position={[0, 0, PANEL_THICKNESS / 2 + 0.004]} material={MATERIALS.glass}>
            <boxGeometry args={[tunnelWidth - 0.06, bodyHeight - 0.08, 0.005]} />
          </mesh>
        </group>
      )}
    </group>
  )
}

/* ------------------------------------------------------- other furniture --- */

function TableFurniture({
  width,
  depth,
  height,
  name = "",
  subcategory = "",
}: {
  width: number
  depth: number
  height: number
  name?: string
  subcategory?: string
}) {
  const topThickness = 0.032
  const label = `${name} ${subcategory}`.toLowerCase()
  // Small square/2-seat tables and anything named round use a pedestal base.
  const isRound =
    label.includes("round") ||
    label.includes("circular") ||
    label.includes("oval") ||
    (Math.abs(width - depth) < 0.06 && width <= 1.05 && width >= 0.5)

  if (isRound) {
    const radius = Math.min(width, depth) / 2
    return (
      <group>
        <mesh position={[0, height - topThickness / 2, 0]} material={MATERIALS.wood} castShadow receiveShadow>
          <cylinderGeometry args={[radius, radius, topThickness, 40]} />
        </mesh>
        <mesh position={[0, (height - topThickness) / 2, 0]} material={MATERIALS.darkMetal} castShadow>
          <cylinderGeometry args={[0.045, 0.055, height - topThickness, 20]} />
        </mesh>
        <mesh position={[0, 0.015, 0]} material={MATERIALS.darkMetal} castShadow receiveShadow>
          <cylinderGeometry args={[Math.min(0.24, radius * 0.6), Math.min(0.24, radius * 0.6), 0.03, 28]} />
        </mesh>
      </group>
    )
  }

  const legSize = 0.045
  const inset = Math.min(0.12, width * 0.1)
  return (
    <group>
      <RoundedBox
        args={[width, topThickness, depth]}
        radius={0.006}
        smoothness={2}
        position={[0, height - topThickness / 2, 0]}
        material={MATERIALS.wood}
        castShadow
        receiveShadow
      />
      {[
        [-width / 2 + inset, -depth / 2 + inset],
        [width / 2 - inset, -depth / 2 + inset],
        [width / 2 - inset, depth / 2 - inset],
        [-width / 2 + inset, depth / 2 - inset],
      ].map(([x, z], index) => (
        <mesh key={index} position={[x, (height - topThickness) / 2, z]} material={MATERIALS.darkMetal} castShadow>
          <boxGeometry args={[legSize, height - topThickness, legSize]} />
        </mesh>
      ))}
    </group>
  )
}

function ChairFurniture({ width, depth, height }: { width: number; depth: number; height: number }) {
  const seatHeight = Math.min(0.46, height * 0.55)
  const seatThickness = 0.05
  const legSize = 0.035
  const backThickness = 0.06
  const backHeight = Math.max(0.12, height - seatHeight)
  return (
    <group>
      <RoundedBox
        args={[width, seatThickness, depth]}
        radius={0.012}
        smoothness={2}
        position={[0, seatHeight, 0]}
        material={MATERIALS.fabric}
        castShadow
        receiveShadow
      />
      <group position={[0, seatHeight + backHeight / 2, -depth / 2 + backThickness / 2]} rotation={[0.09, 0, 0]}>
        <RoundedBox
          args={[width, backHeight, backThickness]}
          radius={0.014}
          smoothness={2}
          material={MATERIALS.fabric}
          castShadow
        />
        <mesh position={[0, 0, backThickness / 2 + 0.002]} material={MATERIALS.doorShade}>
          <boxGeometry args={[Math.max(0.02, width - 0.05), Math.max(0.02, backHeight - 0.06), 0.003]} />
        </mesh>
      </group>
      {[
        [-width / 2 + 0.045, -depth / 2 + 0.045],
        [width / 2 - 0.045, -depth / 2 + 0.045],
        [width / 2 - 0.045, depth / 2 - 0.045],
        [-width / 2 + 0.045, depth / 2 - 0.045],
      ].map(([x, z], index) => (
        <mesh key={index} position={[x, seatHeight / 2, z]} material={MATERIALS.darkMetal} castShadow>
          <boxGeometry args={[legSize, seatHeight, legSize]} />
        </mesh>
      ))}
    </group>
  )
}

function StoolFurniture({ width, depth, height }: { width: number; depth: number; height: number }) {
  const seatThickness = 0.05
  return (
    <group>
      <RoundedBox
        args={[width, seatThickness, depth]}
        radius={0.012}
        smoothness={2}
        position={[0, height - seatThickness / 2, 0]}
        material={MATERIALS.woodLight}
        castShadow
        receiveShadow
      />
      {[
        [-width / 2 + 0.06, -depth / 2 + 0.06],
        [width / 2 - 0.06, -depth / 2 + 0.06],
        [width / 2 - 0.06, depth / 2 - 0.06],
        [-width / 2 + 0.06, depth / 2 - 0.06],
      ].map(([x, z], index) => (
        <mesh key={index} position={[x, (height - seatThickness) / 2, z]} material={MATERIALS.darkMetal} castShadow>
          <boxGeometry args={[0.03, height - seatThickness, 0.03]} />
        </mesh>
      ))}
    </group>
  )
}

function BenchFurniture({ width, depth, height }: { width: number; depth: number; height: number }) {
  const plankThickness = 0.04
  const legSize = 0.035
  return (
    <group>
      <RoundedBox
        args={[width, plankThickness, depth]}
        radius={0.008}
        smoothness={2}
        position={[0, height - plankThickness / 2, 0]}
        material={MATERIALS.wood}
        castShadow
        receiveShadow
      />
      {[
        [-width / 2 + 0.08, -depth / 2 + 0.06],
        [width / 2 - 0.08, -depth / 2 + 0.06],
        [width / 2 - 0.08, depth / 2 - 0.06],
        [-width / 2 + 0.08, depth / 2 - 0.06],
      ].map(([x, z], index) => (
        <mesh key={index} position={[x, (height - plankThickness) / 2, z]} material={MATERIALS.darkMetal} castShadow>
          <boxGeometry args={[legSize, height - plankThickness, legSize]} />
        </mesh>
      ))}
    </group>
  )
}

function StepStoolFurniture({ width, depth, height }: { width: number; depth: number; height: number }) {
  const stepThickness = 0.03
  return (
    <group>
      <RoundedBox
        args={[width, stepThickness, depth * 0.55]}
        radius={0.006}
        smoothness={2}
        position={[0, height * 0.5, -depth * 0.22]}
        material={MATERIALS.woodLight}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[width, stepThickness, depth]}
        radius={0.006}
        smoothness={2}
        position={[0, height - stepThickness / 2, 0]}
        material={MATERIALS.woodLight}
        castShadow
        receiveShadow
      />
      {[
        [-width / 2 + 0.04, -depth / 2 + 0.04],
        [width / 2 - 0.04, -depth / 2 + 0.04],
        [width / 2 - 0.04, depth / 2 - 0.04],
        [-width / 2 + 0.04, depth / 2 - 0.04],
      ].map(([x, z], index) => (
        <mesh key={index} position={[x, (height - stepThickness) / 2, z]} material={MATERIALS.darkMetal} castShadow>
          <boxGeometry args={[0.025, height - stepThickness, 0.025]} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------ appliances --- */

function Burner({ position, radius }: { position: [number, number, number]; radius: number }) {
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={MATERIALS.darkMetal}>
        <torusGeometry args={[radius, 0.006, 8, 28]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={MATERIALS.metal}>
        <ringGeometry args={[radius * 0.34, radius * 0.44, 24]} />
      </mesh>
    </group>
  )
}

function HobAppliance({ width, depth, height }: { width: number; depth: number; height: number }) {
  const glassY = Math.max(0.016, height - 0.012)
  const radius = Math.min(width, depth) * 0.16
  return (
    <group>
      <RoundedBox
        args={[width, Math.max(0.03, height), depth]}
        radius={0.008}
        smoothness={2}
        position={[0, height / 2, 0]}
        material={MATERIALS.stainless}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[width * 0.96, 0.014, depth * 0.94]}
        radius={0.004}
        smoothness={2}
        position={[0, glassY, 0]}
        material={MATERIALS.blackGlass}
        castShadow
      />
      {([
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const).map(([sx, sz], index) => (
        <Burner
          key={index}
          position={[sx * width * 0.23, glassY + 0.009, sz * depth * 0.23]}
          radius={radius}
        />
      ))}
    </group>
  )
}

function OvenAppliance({ width, depth, height }: { width: number; depth: number; height: number }) {
  const frontZ = depth / 2 + 0.007
  const controlHeight = Math.min(0.085, height * 0.13)
  const doorHeight = Math.max(0.12, height - controlHeight - 0.05)
  return (
    <group>
      <RoundedBox
        args={[width, height, depth]}
        radius={0.008}
        smoothness={2}
        position={[0, height / 2, 0]}
        material={MATERIALS.stainless}
        castShadow
        receiveShadow
      />
      <mesh position={[0, height - controlHeight / 2 - 0.015, frontZ]} material={MATERIALS.darkMetal} castShadow>
        <boxGeometry args={[width * 0.94, controlHeight, 0.012]} />
      </mesh>
      {[-0.32, 0, 0.32].map((offset, index) => (
        <mesh
          key={index}
          position={[offset * width, height - controlHeight / 2 - 0.015, frontZ + 0.01]}
          rotation={[Math.PI / 2, 0, 0]}
          material={MATERIALS.metal}
          castShadow
        >
          <cylinderGeometry args={[0.013, 0.013, 0.014, 16]} />
        </mesh>
      ))}
      <RoundedBox
        args={[width * 0.9, doorHeight, 0.014]}
        radius={0.004}
        smoothness={2}
        position={[0, doorHeight / 2 + 0.02, frontZ]}
        material={MATERIALS.blackGlass}
        castShadow
      />
      <mesh position={[0, doorHeight / 2 + 0.02, frontZ + 0.009]} material={MATERIALS.glass}>
        <boxGeometry args={[width * 0.7, doorHeight * 0.58, 0.004]} />
      </mesh>
      <mesh position={[0, doorHeight + 0.01, frontZ + 0.016]} material={MATERIALS.metal} castShadow>
        <boxGeometry args={[width * 0.72, 0.014, 0.022]} />
      </mesh>
    </group>
  )
}

function DishwasherAppliance({ width, depth, height }: { width: number; depth: number; height: number }) {
  const frontZ = depth / 2 + 0.006
  return (
    <group>
      <RoundedBox
        args={[width, height, depth]}
        radius={0.008}
        smoothness={2}
        position={[0, height / 2, 0]}
        material={MATERIALS.stainless}
        castShadow
        receiveShadow
      />
      <mesh position={[0, height - 0.05, frontZ]} material={MATERIALS.darkMetal}>
        <boxGeometry args={[width * 0.94, 0.05, 0.01]} />
      </mesh>
      <mesh position={[0, height * 0.53, frontZ]} material={MATERIALS.metal} castShadow>
        <boxGeometry args={[width * 0.76, 0.014, 0.022]} />
      </mesh>
    </group>
  )
}

function FridgeAppliance({ width, depth, height }: { width: number; depth: number; height: number }) {
  const frontZ = depth / 2 + 0.006
  const freezerHeight = height * 0.34
  return (
    <group>
      <RoundedBox
        args={[width, height, depth]}
        radius={0.01}
        smoothness={2}
        position={[0, height / 2, 0]}
        material={MATERIALS.stainless}
        castShadow
        receiveShadow
      />
      <mesh position={[0, height - freezerHeight / 2, frontZ]} material={MATERIALS.door} castShadow>
        <boxGeometry args={[width * 0.97, freezerHeight - 0.006, 0.014]} />
      </mesh>
      <mesh position={[0, (height - freezerHeight) / 2, frontZ]} material={MATERIALS.door} castShadow>
        <boxGeometry args={[width * 0.97, height - freezerHeight - 0.006, 0.014]} />
      </mesh>
      <mesh position={[width * 0.38, height - freezerHeight / 2, frontZ + 0.014]} material={MATERIALS.darkMetal} castShadow>
        <boxGeometry args={[0.016, freezerHeight * 0.5, 0.02]} />
      </mesh>
      <mesh position={[width * 0.38, (height - freezerHeight) / 2, frontZ + 0.014]} material={MATERIALS.darkMetal} castShadow>
        <boxGeometry args={[0.016, (height - freezerHeight) * 0.42, 0.02]} />
      </mesh>
    </group>
  )
}

function HoodAppliance({ width, depth, height }: { width: number; depth: number; height: number }) {
  const canopyHeight = Math.min(0.15, height * 0.4)
  return (
    <group>
      <RoundedBox
        args={[width, canopyHeight, depth]}
        radius={0.012}
        smoothness={2}
        position={[0, height - canopyHeight / 2, 0]}
        material={MATERIALS.stainless}
        castShadow
        receiveShadow
      />
      <mesh position={[0, (height - canopyHeight) / 2, -depth * 0.08]} material={MATERIALS.stainless} castShadow>
        <boxGeometry args={[width * 0.45, height - canopyHeight, depth * 0.45]} />
      </mesh>
      <mesh position={[0, height - canopyHeight - 0.006, 0]} material={MATERIALS.darkMetal} castShadow>
        <boxGeometry args={[width * 0.82, 0.012, depth * 0.72]} />
      </mesh>
    </group>
  )
}

function Appliance3D({
  name,
  subcategory,
  width,
  depth,
  height,
}: {
  name: string
  subcategory: string
  width: number
  depth: number
  height: number
}) {
  const label = `${name} ${subcategory}`.toLowerCase()
  if (label.includes("cooktop") || label.includes("hob") || label.includes("range")) {
    return <HobAppliance width={width} depth={depth} height={height} />
  }
  if (label.includes("hood") || label.includes("fan")) {
    return <HoodAppliance width={width} depth={depth} height={height} />
  }
  if (label.includes("fridge") || label.includes("freezer")) {
    return <FridgeAppliance width={width} depth={depth} height={height} />
  }
  if (label.includes("dishwasher") || label.includes("washer")) {
    return <DishwasherAppliance width={width} depth={depth} height={height} />
  }
  if (
    label.includes("oven") ||
    label.includes("microwave") ||
    label.includes("combi") ||
    label.includes("steam")
  ) {
    return <OvenAppliance width={width} depth={depth} height={height} />
  }
  return <HobAppliance width={width} depth={depth} height={height} />
}

function KitchenExtra3D({
  name,
  width,
  depth,
  height,
}: {
  name: string
  width: number
  depth: number
  height: number
}) {
  const label = name.toLowerCase()
  if (label.includes("island")) {
    return (
      <group>
        <RoundedBox
          args={[width * 0.94, height * 0.92, depth * 0.9]}
          radius={0.008}
          smoothness={2}
          position={[0, height * 0.46, 0]}
          material={MATERIALS.wood}
          castShadow
          receiveShadow
        />
        <mesh position={[0, height - 0.014, 0]} material={MATERIALS.worktop} castShadow>
          <boxGeometry args={[width, 0.028, depth]} />
        </mesh>
      </group>
    )
  }
  if (label.includes("trolley")) {
    return (
      <group>
        {[0.25, 0.6, 0.95].map((fraction) => (
          <mesh key={fraction} position={[0, height * fraction, 0]} material={MATERIALS.woodLight} castShadow>
            <boxGeometry args={[width, 0.02, depth]} />
          </mesh>
        ))}
        {[
          [-width / 2 + 0.03, -depth / 2 + 0.03],
          [width / 2 - 0.03, -depth / 2 + 0.03],
          [width / 2 - 0.03, depth / 2 - 0.03],
          [-width / 2 + 0.03, depth / 2 - 0.03],
        ].map(([x, z], index) => (
          <mesh key={index} position={[x, height / 2, z]} material={MATERIALS.darkMetal} castShadow>
            <boxGeometry args={[0.02, height, 0.02]} />
          </mesh>
        ))}
      </group>
    )
  }
  if (label.includes("shelf") || label.includes("rail") || label.includes("hultarp") || label.includes("kungsfors")) {
    const plankThickness = Math.min(0.028, Math.max(0.018, height * 0.35))
    return (
      <group>
        <RoundedBox
          args={[width, plankThickness, depth]}
          radius={0.004}
          smoothness={2}
          position={[0, height - plankThickness / 2, 0]}
          material={MATERIALS.woodLight}
          castShadow
          receiveShadow
        />
        {[-1, 1].map((side) => (
          <group key={side} position={[side * Math.max(0.04, width * 0.36), height - plankThickness, 0]}>
            <mesh position={[0, -Math.max(0.03, height * 0.35) / 2, -depth * 0.25]} material={MATERIALS.darkMetal} castShadow>
              <boxGeometry args={[0.018, Math.max(0.03, height * 0.35), 0.018]} />
            </mesh>
            <mesh position={[0, -0.008, 0]} material={MATERIALS.darkMetal} castShadow>
              <boxGeometry args={[0.018, 0.012, depth * 0.7]} />
            </mesh>
          </group>
        ))}
      </group>
    )
  }
  if (label.includes("bin") || label.includes("waste")) {
    return (
      <group>
        <mesh position={[0, height / 2, 0]} material={MATERIALS.darkMetal} castShadow receiveShadow>
          <cylinderGeometry args={[width * 0.42, width * 0.38, height, 20]} />
        </mesh>
      </group>
    )
  }
  return <GenericProp width={width} depth={depth} height={height} />
}

function GenericProp({ width, depth, height }: { width: number; depth: number; height: number }) {
  return (
    <group>
      <RoundedBox
        args={[width, height, depth]}
        radius={0.01}
        smoothness={2}
        position={[0, height / 2, 0]}
        material={MATERIALS.white}
        castShadow
        receiveShadow
      />
      <mesh position={[0, height + 0.006, 0]} material={MATERIALS.woodLight} castShadow>
        <boxGeometry args={[width + 0.01, 0.012, depth + 0.01]} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------- element panels --- */

// The structure product photos are light oak with a fine vertical grain. A
// small procedural canvas texture reproduces that look without external assets.
let structureWoodTexture: THREE.CanvasTexture | null = null
let structureWoodMaterial: THREE.MeshStandardMaterial | null = null

function getStructureWoodMaterial(): THREE.MeshStandardMaterial {
  if (structureWoodMaterial) return structureWoodMaterial

  let map: THREE.CanvasTexture | undefined
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas")
    canvas.width = 256
    canvas.height = 512
    const ctx = canvas.getContext("2d")
    if (ctx) {
      ctx.fillStyle = "#d9bb8d"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      // Fine vertical grain streaks, matching the IKEA column/box images.
      for (let i = 0; i < 260; i++) {
        const x = Math.random() * canvas.width
        const lineWidth = 0.4 + Math.random() * 2.2
        const light = Math.random() > 0.5
        ctx.strokeStyle = light
          ? `rgba(245, 224, 188, ${0.05 + Math.random() * 0.18})`
          : `rgba(150, 112, 70, ${0.03 + Math.random() * 0.12})`
        ctx.lineWidth = lineWidth
        ctx.beginPath()
        ctx.moveTo(x, -10)
        ctx.bezierCurveTo(
          x + (Math.random() - 0.5) * 6,
          canvas.height * 0.3,
          x + (Math.random() - 0.5) * 6,
          canvas.height * 0.7,
          x + (Math.random() - 0.5) * 4,
          canvas.height + 10,
        )
        ctx.stroke()
      }
      structureWoodTexture = new THREE.CanvasTexture(canvas)
      structureWoodTexture.wrapS = THREE.RepeatWrapping
      structureWoodTexture.wrapT = THREE.RepeatWrapping
      structureWoodTexture.repeat.set(1, 1)
      structureWoodTexture.colorSpace = THREE.SRGBColorSpace
      map = structureWoodTexture
    }
  }

  structureWoodMaterial = new THREE.MeshStandardMaterial({
    color: map ? "#ffffff" : "#d9bb8d",
    map,
    roughness: 0.66,
    metalness: 0.01,
  })
  return structureWoodMaterial
}

function BoxObject3D({ width, depth, height }: { width: number; depth: number; height: number }) {
  return (
    <RoundedBox
      args={[width, height, depth]}
      radius={Math.min(0.008, height * 0.08)}
      smoothness={2}
      position={[0, height / 2, 0]}
      material={getStructureWoodMaterial()}
      castShadow
      receiveShadow
    />
  )
}

function SquareColumn3D({ width, depth, height }: { width: number; depth: number; height: number }) {
  const side = Math.min(width, depth)
  return (
    <mesh position={[0, height / 2, 0]} material={getStructureWoodMaterial()} castShadow receiveShadow>
      <boxGeometry args={[side, height, side]} />
    </mesh>
  )
}

function RoundColumn3D({ width, depth, height }: { width: number; depth: number; height: number }) {
  const radius = Math.min(width, depth) / 2
  return (
    <group position={[0, height / 2, 0]}>
      <mesh material={getStructureWoodMaterial()} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, height, 32]} />
      </mesh>
      {/* Slightly darker end caps give the post a defined top like the photo. */}
      {[-height / 2, height / 2].map((y) => (
        <mesh key={y} position={[0, y + Math.sign(y) * 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MATERIALS.wood}>
          <circleGeometry args={[radius, 32]} />
        </mesh>
      ))}
    </group>
  )
}

/** A recessed Schuko socket like the black IKEA product images. */
function SchukoRecess({ radius }: { radius: number }) {
  return (
    <group>
      <mesh position={[0, 0, 0.0006]} rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.socketHole}>
        <cylinderGeometry args={[radius, radius, 0.0014, 24]} />
      </mesh>
      <mesh position={[0, 0, 0.0014]} rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.plasticDark}>
        <cylinderGeometry args={[radius * 0.86, radius * 0.86, 0.0012, 24]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * radius * 0.34, radius * 0.08, 0.0023]}
          rotation={[Math.PI / 2, 0, 0]}
          material={MATERIALS.socketHole}
        >
          <cylinderGeometry args={[radius * 0.1, radius * 0.1, 0.001, 12]} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * radius * 0.2, -radius * 0.55, 0.0026]}
          material={MATERIALS.socketMetal}
        >
          <boxGeometry args={[radius * 0.12, radius * 0.28, 0.001]} />
        </mesh>
      ))}
    </group>
  )
}

function Faceplate3D({
  type,
  width,
  depth,
  height,
}: {
  type: string
  width: number
  depth: number
  height: number
}) {
  const label = type.toLowerCase()
  const isSocket = label.includes("socket")
  const isDouble = label.includes("double")
  const plateWidth = Math.max(0.02, width)
  const plateHeight = Math.max(0.02, height)
  const plateDepth = Math.max(0.012, Math.min(0.03, depth))
  const faceZ = plateDepth / 2

  return (
    <group>
      <RoundedBox
        args={[plateWidth, plateHeight, plateDepth]}
        radius={Math.min(0.012, plateWidth * 0.22, plateHeight * 0.22)}
        smoothness={3}
        material={MATERIALS.plateBlack}
        castShadow
        receiveShadow
      />
      <group position={[0, 0, faceZ]}>
        {isSocket ? (
          isDouble ? (
            <>
              <group position={[0, plateHeight * 0.24, 0]}>
                <SchukoRecess radius={plateWidth * 0.3} />
              </group>
              <group position={[0, -plateHeight * 0.24, 0]}>
                <SchukoRecess radius={plateWidth * 0.3} />
              </group>
            </>
          ) : (
            <SchukoRecess radius={plateWidth * 0.3} />
          )
        ) : (
          Array.from({ length: isDouble ? 2 : 1 }, (_, index) => {
            const x = isDouble ? (index === 0 ? -plateWidth * 0.245 : plateWidth * 0.245) : 0
            const rockerWidth = isDouble ? plateWidth * 0.4 : plateWidth * 0.62
            return (
              <RoundedBox
                key={index}
                args={[rockerWidth, plateHeight * 0.62, 0.005]}
                radius={Math.min(0.004, rockerWidth * 0.12)}
                smoothness={2}
                position={[x, 0, 0.0025]}
                material={MATERIALS.rockerBlack}
                castShadow
              />
            )
          })
        )}
      </group>
    </group>
  )
}

function Radiator3D({ width, depth, height }: { width: number; depth: number; height: number }) {
  const panelHeight = Math.max(0.25, height)
  const thickness = Math.max(0.035, Math.min(0.14, depth))
  const finCount = Math.max(8, Math.round(width / 0.028))
  const finWidth = (width * 0.86) / finCount
  return (
    <group>
      {/* Flat white panel body, as in the IKEA radiator image. */}
      <RoundedBox
        args={[width, panelHeight, thickness]}
        radius={Math.min(0.008, panelHeight * 0.05)}
        smoothness={2}
        position={[0, panelHeight / 2, 0]}
        material={MATERIALS.radiatorBody}
        castShadow
        receiveShadow
      />
      {/* Fine vertical ribs across the front face, as in the black radiator image. */}
      {Array.from({ length: finCount }, (_, index) => (
        <mesh
          key={index}
          position={[
            -width * 0.43 + ((index + 0.5) * width * 0.86) / finCount,
            panelHeight / 2,
            thickness / 2 + 0.0015,
          ]}
          material={MATERIALS.radiatorRib}
          castShadow
        >
          <boxGeometry args={[finWidth, panelHeight * 0.94, 0.003]} />
        </mesh>
      ))}
      {/* Slim top edge and bottom lip with vent slots. */}
      <mesh position={[0, panelHeight + 0.002, 0]} material={MATERIALS.radiatorRib} castShadow>
        <boxGeometry args={[width * 0.96, 0.004, thickness * 0.9]} />
      </mesh>
      <mesh position={[0, 0.006, thickness / 2 + 0.002]} material={MATERIALS.radiatorRib} castShadow>
        <boxGeometry args={[width * 0.98, 0.012, 0.004]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (width / 2 - 0.08), panelHeight * 0.5, -thickness / 2 - 0.012]} material={MATERIALS.metal} castShadow>
          <boxGeometry args={[0.02, panelHeight * 0.35, 0.024]} />
        </mesh>
      ))}
    </group>
  )
}

function AirVent3D({ width, depth, height }: { width: number; depth: number; height: number }) {
  const frameDepth = Math.max(0.012, Math.min(0.03, depth))
  const ventHeight = Math.max(0.08, height)
  const faceZ = frameDepth / 2

  return (
    <group>
      {/* Black rectangular faceplate from the IKEA product image. */}
      <RoundedBox
        args={[width, ventHeight, frameDepth]}
        radius={0.003}
        smoothness={2}
        material={MATERIALS.radiatorBody}
        castShadow
        receiveShadow
      />
      {[-1, 1].map((side) => {
        const groupWidth = width * 0.32
        const centerX = side * width * 0.22
        const count = 9
        return (
          <group key={side} position={[centerX, 0, faceZ]}>
            <mesh position={[0, 0, 0.001]} material={MATERIALS.socketHole}>
              <boxGeometry args={[groupWidth, ventHeight * 0.76, 0.003]} />
            </mesh>
            {Array.from({ length: count }, (_, index) => (
              <mesh
                key={index}
                position={[
                  -groupWidth / 2 + ((index + 0.5) * groupWidth) / count,
                  0,
                  0.003,
                ]}
                rotation={[0, 0.28, 0]}
                material={MATERIALS.radiatorRib}
                castShadow
              >
                <boxGeometry args={[groupWidth / count * 0.5, ventHeight * 0.74, 0.003]} />
              </mesh>
            ))}
          </group>
        )
      })}
      {/* Corner screws and the small adjustment lever on the right. */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * width * 0.46, 0, faceZ + 0.002]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.radiatorRib}>
            <cylinderGeometry args={[0.005, 0.005, 0.002, 12]} />
          </mesh>
          <mesh position={[0, 0, 0.0015]} material={MATERIALS.socketHole}>
            <boxGeometry args={[0.006, 0.0012, 0.001]} />
          </mesh>
        </group>
      ))}
      <mesh position={[width * 0.36, -ventHeight * 0.1, faceZ + 0.003]} material={MATERIALS.radiatorRib} castShadow>
        <boxGeometry args={[0.003, ventHeight * 0.5, 0.004]} />
      </mesh>
      <mesh position={[width * 0.36, ventHeight * 0.14, faceZ + 0.006]} rotation={[0, 0, -0.6]} material={MATERIALS.radiatorRib} castShadow>
        <boxGeometry args={[0.003, ventHeight * 0.24, 0.004]} />
      </mesh>
    </group>
  )
}

/** Black square floor drain with an oval field of silver perforations. */
function FloorDrain3D({ width, depth }: { width: number; depth: number }) {
  const size = Math.min(width, depth)
  const holes: Array<[number, number]> = []
  const rows = 11
  for (let row = 0; row < rows; row++) {
    const v = ((row + 0.5) / rows) * 2 - 1
    const halfSpan = Math.sqrt(Math.max(0, 1 - v * v)) * 0.34
    const columns = Math.max(2, Math.round((halfSpan * 2 * size) / (size * 0.075)))
    for (let col = 0; col < columns; col++) {
      const u = columns === 1 ? 0 : (col / (columns - 1)) * 2 - 1
      holes.push([u * halfSpan * size, v * 0.39 * size])
    }
  }

  return (
    <group position={[0, 0.006, 0]}>
      <mesh material={MATERIALS.radiatorBody} castShadow receiveShadow>
        <boxGeometry args={[width, 0.01, depth]} />
      </mesh>
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.78, 1, 1]} material={MATERIALS.plasticDark}>
        <ringGeometry args={[size * 0.37, size * 0.385, 40]} />
      </mesh>
      {holes.map(([hx, hz], index) => (
        <mesh
          key={index}
          position={[hx, 0.007, hz]}
          rotation={[0, Math.PI / 8, 0]}
          material={index % 9 === 0 ? MATERIALS.white : MATERIALS.metal}
          castShadow
        >
          <cylinderGeometry args={[size * 0.018, size * 0.018, 0.003, 10]} />
        </mesh>
      ))}
    </group>
  )
}

/** Thin copper, grey or chrome fitting pipes matching the element images. */
function Pipe3D({
  type,
  width,
  depth,
  height,
}: {
  type: string
  width: number
  depth: number
  height: number
}) {
  const label = type.toLowerCase()
  const isHorizontal = label.includes("horizontal")
  const isWater = label.includes("water pipe")
  const isGas = label.includes("gas pipe")
  const pipeMaterial = isGas
    ? MATERIALS.copperPipe
    : isWater
      ? MATERIALS.copperOrange
      : MATERIALS.pipeSilver
  const radius = isGas ? 0.019 : 0.013

  // Horizontal water pipe: two chrome tubes protruding from round wall flanges.
  if (isWater && isHorizontal) {
    const spacing = Math.max(0.1, Math.min(0.16, width / 2))
    return (
      <group>
        {[-1, 1].map((side) => (
          <group key={side} position={[(side * spacing) / 2, 0, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.stainless} castShadow receiveShadow>
              <cylinderGeometry args={[0.075, 0.075, 0.012, 28]} />
            </mesh>
            <mesh position={[0, 0, 0.007]} rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.metal}>
              <cylinderGeometry args={[0.032, 0.032, 0.004, 24]} />
            </mesh>
            <mesh position={[0, 0, 0.09]} rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.stainless} castShadow>
              <cylinderGeometry args={[0.02, 0.02, 0.16, 20]} />
            </mesh>
            <mesh position={[0, 0, 0.172]} rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.stainless}>
              <cylinderGeometry args={[0.021, 0.021, 0.012, 20]} />
            </mesh>
            <mesh position={[0, 0, 0.179]} rotation={[Math.PI / 2, 0, 0]} material={MATERIALS.socketHole}>
              <cylinderGeometry args={[0.014, 0.014, 0.002, 20]} />
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  // Vertical water pipe: twin copper rods with clear glass-like top caps.
  if (isWater && !isHorizontal) {
    const length = Math.max(0.4, height)
    const spacing = Math.max(0.06, Math.min(0.09, width / 1.6))
    return (
      <group>
        {[-1, 1].map((side) => (
          <group key={side} position={[(side * spacing) / 2, 0, 0]}>
            <mesh position={[0, length / 2, 0]} material={MATERIALS.copperOrange} castShadow receiveShadow>
              <cylinderGeometry args={[0.011, 0.011, length, 16]} />
            </mesh>
            <mesh position={[0, length + 0.028, 0]} material={MATERIALS.pipeCap} castShadow>
              <cylinderGeometry args={[0.021, 0.019, 0.056, 16]} />
            </mesh>
            <mesh position={[0, length + 0.057, 0]} material={MATERIALS.white}>
              <cylinderGeometry args={[0.02, 0.02, 0.004, 16]} />
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  if (isHorizontal) {
    const length = Math.max(0.15, width)
    return (
      <group>
        <mesh rotation={[0, 0, Math.PI / 2]} material={pipeMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[radius, radius, length, 18]} />
        </mesh>
        {isGas && (
          <>
            <mesh position={[-length / 2 + 0.045, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={pipeMaterial} castShadow>
              <cylinderGeometry args={[radius * 1.32, radius * 1.32, 0.032, 18]} />
            </mesh>
            <mesh position={[length / 2 - 0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={pipeMaterial} castShadow>
              <cylinderGeometry args={[radius * 1.32, radius * 1.32, 0.032, 18]} />
            </mesh>
            <mesh position={[length / 2 - 0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={pipeMaterial} castShadow>
              <cylinderGeometry args={[radius * 1.12, radius * 1.12, 0.02, 18]} />
            </mesh>
          </>
        )}
        <mesh position={[length / 2 + 0.0006, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={MATERIALS.socketHole}>
          <circleGeometry args={[radius * 0.72, 18]} />
        </mesh>
      </group>
    )
  }

  const length = Math.max(0.3, height)
  return (
    <group>
      <mesh position={[0, length / 2, 0]} material={pipeMaterial} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, length, 18]} />
      </mesh>
      <mesh position={[0, 0.03, 0]} material={pipeMaterial} castShadow>
        <cylinderGeometry args={[radius * 1.45, radius * 1.45, 0.06, 18]} />
      </mesh>
      {isGas ? (
        <>
          <mesh position={[0, length - 0.11, 0]} material={pipeMaterial} castShadow>
            <cylinderGeometry args={[radius * 1.35, radius * 1.35, 0.05, 18]} />
          </mesh>
          <mesh position={[0, length - 0.035, 0]} material={pipeMaterial} castShadow>
            <cylinderGeometry args={[radius * 1.18, radius * 1.18, 0.05, 18]} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, length - 0.025, 0]} material={pipeMaterial} castShadow>
          <cylinderGeometry args={[radius * 1.2, radius * 1.2, 0.035, 18]} />
        </mesh>
      )}
      <mesh position={[0, length + 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MATERIALS.socketHole}>
        <circleGeometry args={[radius * 0.72, 18]} />
      </mesh>
    </group>
  )
}

function WaterTrap3D() {
  const geometry = useMemo(() => {
    const scale = 1.35
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.09, 0.34, 0),
      new THREE.Vector3(-0.02, 0.34, 0),
      new THREE.Vector3(-0.01, 0.18, 0),
      new THREE.Vector3(0.015, 0.08, 0),
      new THREE.Vector3(0.06, 0.1, 0),
      new THREE.Vector3(0.065, 0.25, 0),
      new THREE.Vector3(0.065, 0.02, 0),
    ].map((point) => point.multiplyScalar(scale)))
    return new THREE.TubeGeometry(curve, 56, 0.018, 14, false)
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <group>
      <mesh geometry={geometry} material={MATERIALS.pipeSilver} castShadow receiveShadow />
      {/* Coupling collars at the top inlet and bottom outlet. */}
      <mesh position={[-0.12, 0.46, 0]} rotation={[0, 0, Math.PI / 2]} material={MATERIALS.darkMetal} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.03, 16]} />
      </mesh>
      <mesh position={[0.088, 0.027, 0]} material={MATERIALS.darkMetal} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.024, 16]} />
      </mesh>
    </group>
  )
}

function ElementPanel3D({
  type,
  width,
  depth,
  height,
}: {
  type: string
  width: number
  depth: number
  height: number
}) {
  const label = type.toLowerCase()

  if (label.includes("column")) {
    return label.includes("round") ? (
      <RoundColumn3D width={width} depth={depth} height={height} />
    ) : (
      <SquareColumn3D width={width} depth={depth} height={height} />
    )
  }
  if (label === "box object") return <BoxObject3D width={width} depth={depth} height={height} />
  if (label.includes("socket") || label.includes("switch")) {
    return <Faceplate3D type={type} width={width} depth={depth} height={height} />
  }
  if (label.includes("radiator")) return <Radiator3D width={width} depth={depth} height={height} />
  if (label.includes("vent")) return <AirVent3D width={width} depth={depth} height={height} />
  if (label.includes("drain")) return <FloorDrain3D width={width} depth={depth} />
  if (label.includes("trap") || label.includes("strainer")) return <WaterTrap3D />
  if (label.includes("pipe")) return <Pipe3D type={type} width={width} depth={depth} height={height} />
  return <GenericProp width={width} depth={depth} height={height} />
}

/* ---------------------------------------------------------------- export --- */

export interface FurnitureItemProps {
  item: PlacedItem
  selected: boolean
  onBeginDrag: (item: PlacedItem, event: ThreeEvent<PointerEvent>) => void
}

export function FurnitureItem({ item, selected, onBeginDrag }: FurnitureItemProps) {
  const product = getProductByRef(item.productRef)
  const width = item.width / 1000
  const depth = item.height / 1000
  const height = getItemHeightMm(item) / 1000
  const center = getItemCenterMm(item)
  const elevation = getDefaultElevationMm(item) / 1000
  const category = product && "category" in product ? (product.category as string) : undefined
  const subcategory = product && "subcategory" in product ? (product.subcategory as string) : ""
  const name = product?.name ?? item.type

  const cabinetCategory =
    category === "base" || category === "wall" || category === "high"
      ? (category as "base" | "wall" | "high")
      : undefined

  let body: React.ReactNode
  if (cabinetCategory && subcategory.toLowerCase().includes("corner")) {
    body = (
      <CornerCabinet width={width} depth={depth} height={height} category={cabinetCategory} subcategory={subcategory} name={name} />
    )
  } else if (cabinetCategory === "base") {
    body = <BaseCabinet width={width} depth={depth} height={height} subcategory={subcategory} name={name} />
  } else if (cabinetCategory === "wall") {
    body = <WallCabinet width={width} depth={depth} height={height} subcategory={subcategory} name={name} />
  } else if (cabinetCategory === "high") {
    body = <HighCabinet width={width} depth={depth} height={height} subcategory={subcategory} name={name} />
  } else if (category === "tables") {
    body = <TableFurniture width={width} depth={depth} height={height} name={name} subcategory={subcategory} />
  } else if (category === "chairs") {
    body = <ChairFurniture width={width} depth={depth} height={height} />
  } else if (category === "bar") {
    const label = `${name} ${subcategory}`.toLowerCase()
    if (label.includes("step")) {
      body = <StepStoolFurniture width={width} depth={depth} height={height} />
    } else if (subcategory.toLowerCase().includes("stool")) {
      body = <StoolFurniture width={width} depth={depth} height={height} />
    } else {
      body = <TableFurniture width={width} depth={depth} height={height} name={name} subcategory={subcategory} />
    }
  } else if (category === "stools-benches") {
    body = `${name} ${subcategory}`.toLowerCase().includes("bench") ? (
      <BenchFurniture width={width} depth={depth} height={height} />
    ) : `${name} ${subcategory}`.toLowerCase().includes("step") ? (
      <StepStoolFurniture width={width} depth={depth} height={height} />
    ) : (
      <StoolFurniture width={width} depth={depth} height={height} />
    )
  } else if (category === "integrated" || category === "freestanding") {
    body = <Appliance3D name={name} subcategory={subcategory} width={width} depth={depth} height={height} />
  } else if (category === "extras" || category === "wall-organisers" || category === "complementary") {
    body = <KitchenExtra3D name={name} width={width} depth={depth} height={height} />
  } else {
    body = <ElementPanel3D type={item.type} width={width} depth={depth} height={height} />
  }

  return (
    <group
      position={[center.x / 1000, elevation, center.y / 1000]}
      rotation={[0, (-item.rotation * Math.PI) / 180, 0]}
      onPointerDown={(event) => {
        event.stopPropagation()
        onBeginDrag(item, event)
      }}
    >
      {body}
      <mesh position={[0, height / 2, 0]} material={MATERIALS.outline}>
        <boxGeometry args={[width, height, depth]} />
        {selected && <Edges scale={1.004} threshold={20} color={SELECTION_COLOR} />}
      </mesh>
    </group>
  )
}
