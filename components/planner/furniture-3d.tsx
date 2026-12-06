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
}

const PANEL_THICKNESS = 0.018
const PANEL_GAP = 0.0035
const SIDE_INSET = 0.003
const PLINTH_HEIGHT = 0.1
const WORKTOP_THICKNESS = 0.03
const SELECTION_COLOR = "#0096a6"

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

function TableFurniture({ width, depth, height }: { width: number; depth: number; height: number }) {
  const legSize = 0.045
  const inset = Math.min(0.12, width * 0.1)
  const topThickness = 0.032
  return (
    <group>
      <mesh position={[0, height - topThickness / 2, 0]} material={MATERIALS.wood} castShadow receiveShadow>
        <boxGeometry args={[width, topThickness, depth]} />
      </mesh>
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
  return (
    <group>
      <mesh position={[0, seatHeight, 0]} material={MATERIALS.fabric} castShadow receiveShadow>
        <boxGeometry args={[width, seatThickness, depth]} />
      </mesh>
      <mesh position={[0, seatHeight + (height - seatHeight) / 2, -depth / 2 + backThickness / 2]} material={MATERIALS.fabric} castShadow>
        <boxGeometry args={[width, height - seatHeight, backThickness]} />
      </mesh>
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
      <mesh position={[0, height - seatThickness / 2, 0]} material={MATERIALS.woodLight} castShadow receiveShadow>
        <RoundedBox args={[width, seatThickness, depth]} radius={0.012} smoothness={2} material={MATERIALS.woodLight} />
      </mesh>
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
    body = <TableFurniture width={width} depth={depth} height={height} />
  } else if (category === "chairs") {
    body = <ChairFurniture width={width} depth={depth} height={height} />
  } else if (category === "bar") {
    body = subcategory.toLowerCase().includes("stool") ? (
      <StoolFurniture width={width} depth={depth} height={height} />
    ) : (
      <TableFurniture width={width} depth={depth} height={height} />
    )
  } else if (category === "stools-benches") {
    body = <StoolFurniture width={width} depth={depth} height={height} />
  } else {
    body = <GenericProp width={width} depth={depth} height={height} />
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
