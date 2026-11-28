"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import { Edges, OrbitControls, useTexture } from "@react-three/drei"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"
import * as THREE from "three"
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Focus,
  Move,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  usePlannerStore,
  type CameraAction,
  type PlacedItem,
  type Room,
  type ViewMode,
} from "@/lib/planner-store"
import {
  getRoomEdgesMm,
  getRoomPolygonMm,
  pointInPolygonMm,
  snap,
  type EdgeMm,
  type PointMm,
} from "@/lib/room-geometry"
import {
  getDefaultElevationMm,
  getItemHeightMm,
  getProductImage,
  isOpeningItem,
} from "@/lib/product-lookup"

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

function WallMesh({ edge, wallHeight }: { edge: EdgeMm; wallHeight: number }) {
  const group = useRef<THREE.Group>(null)
  const { camera } = useThree()
  const length = edge.length / 1000
  const mx = (edge.start.x + edge.end.x) / 2000
  const mz = (edge.start.y + edge.end.y) / 2000

  // IKEA hides walls that sit between the camera and the room, so the
  // interior stays visible from every orbit angle.
  useFrame(() => {
    if (!group.current) return
    const dot = (camera.position.x - mx) * edge.nx + (camera.position.z - mz) * edge.ny
    group.current.visible = dot > -0.08
  })

  return (
    <group ref={group} position={[mx, wallHeight / 2, mz]} rotation={[0, wallAngle(edge), 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[length, wallHeight, WALL_THICKNESS_M]} />
        <meshStandardMaterial color="#cfcfcf" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -wallHeight / 2 + 0.06, WALL_THICKNESS_M / 2 + 0.012]}>
        <boxGeometry args={[length, 0.12, 0.024]} />
        <meshStandardMaterial color="#b8b8b8" roughness={0.9} />
      </mesh>
    </group>
  )
}

function RoomWalls({ room, edges }: { room: Room; edges: EdgeMm[] }) {
  const wallHeight = room.ceilingHeight / 1000
  return (
    <>
      {edges.map((edge) => (
        <WallMesh key={edge.index} edge={edge} wallHeight={wallHeight} />
      ))}
    </>
  )
}

function RoomOpenings({ items, edges }: { items: PlacedItem[]; edges: EdgeMm[] }) {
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
        const width = item.width / 1000
        const height = getItemHeightMm(item) / 1000
        const elevation = getDefaultElevationMm(item) / 1000
        const isWindow = item.type.toLowerCase().includes("window")

        return (
          <group key={item.id} position={[px, elevation + height / 2, pz]} rotation={[0, wallAngle(edge), 0]}>
            <mesh>
              <boxGeometry args={[width, height, 0.05]} />
              <meshStandardMaterial color="#f6f6f6" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0, 0.032]}>
              <boxGeometry args={[Math.max(0.05, width - 0.09), Math.max(0.05, height - 0.09), 0.02]} />
              <meshStandardMaterial
                color={isWindow ? "#bcd8e8" : "#e4e4e4"}
                transparent={isWindow}
                opacity={isWindow ? 0.72 : 1}
                roughness={0.25}
              />
            </mesh>
            {isWindow && (
              <mesh position={[0, 0, 0.045]}>
                <boxGeometry args={[0.025, Math.max(0.05, height - 0.09), 0.01]} />
                <meshStandardMaterial color="#f6f6f6" />
              </mesh>
            )}
          </group>
        )
      })}
    </>
  )
}

/* --------------------------------------------------------------- items --- */

interface ProductBoxProps {
  item: PlacedItem
  selected: boolean
  onBeginDrag: (item: PlacedItem, event: ThreeEvent<PointerEvent>) => void
}

function ProductBoxBody({
  item,
  selected,
  texture,
  onBeginDrag,
}: ProductBoxProps & { texture?: THREE.Texture }) {
  const width = item.width / 1000
  const depth = item.height / 1000
  const height = getItemHeightMm(item) / 1000
  const center = itemCenterMm(item)
  const elevation = getDefaultElevationMm(item) / 1000

  const materials = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: "#f1f1f1", roughness: 0.82 })
    const top = new THREE.MeshStandardMaterial({ color: "#e3e3e3", roughness: 0.9 })
    const front = texture
      ? new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, toneMapped: false })
      : new THREE.MeshStandardMaterial({ color: "#ededed", roughness: 0.8 })
    const back = new THREE.MeshStandardMaterial({ color: "#d8d8d8", roughness: 0.9 })
    return [side, side, top, side, front, back]
  }, [texture])

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials])

  return (
    <mesh
      position={[center.x / 1000, elevation + height / 2, center.y / 1000]}
      rotation={[0, (-item.rotation * Math.PI) / 180, 0]}
      material={materials}
      castShadow
      receiveShadow
      onPointerDown={(event) => {
        event.stopPropagation()
        onBeginDrag(item, event)
      }}
    >
      <boxGeometry args={[width, height, depth]} />
      {selected && <Edges scale={1.012} threshold={15} color="#0058a3" />}
    </mesh>
  )
}

function TexturedProductBox({ image, ...props }: ProductBoxProps & { image: string }) {
  const texture = useTexture(image)
  useMemo(() => {
    texture.colorSpace = THREE.SRGBColorSpace
    texture.needsUpdate = true
  }, [texture])
  return <ProductBoxBody {...props} texture={texture} />
}

function ProductBox(props: ProductBoxProps) {
  const image = getProductImage(props.item)
  if (!image) return <ProductBoxBody {...props} />
  return (
    <Suspense fallback={<ProductBoxBody {...props} />}>
      <TexturedProductBox image={image} {...props} />
    </Suspense>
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
      const distance = Math.max(0.9, Math.max(selectedItem.width, selectedItem.height) / 1000 * 2.6)
      const direction = camera.position.clone().sub(focusTarget).normalize()
      camera.position.copy(focusTarget).add(direction.multiplyScalar(distance))
    }
  }, [camera, cameraAction, controlsRef, room, selectedItem, setDefaultCamera])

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
      updatePlacedItem(item.id, {
        x: snap(point.x * 1000 - (isSegment ? 0 : item.width / 2)),
        y: snap(point.z * 1000 - (isSegment ? 0 : item.height / 2)),
      })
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
  }, [camera, draggingId, floorPlane, gl, placedItems, raycaster, saveToHistory, updatePlacedItem, viewMode])

  // Drag products from the catalog straight into the 3D room.
  useEffect(() => {
    const canvas = gl.domElement
    const onDragOver = (event: DragEvent) => event.preventDefault()
    const onDrop = (event: DragEvent) => {
      event.preventDefault()
      const type = event.dataTransfer?.getData("itemType")
      if (!type) return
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
      const id = `item-${Date.now()}`
      usePlannerStore.getState().addPlacedItem({
        id,
        type,
        x: snap(point.x * 1000 - width / 2),
        y: snap(point.z * 1000 - depth / 2),
        rotation: 0,
        width,
        height: depth,
        productRef: event.dataTransfer?.getData("itemRef") || undefined,
      })
      usePlannerStore.getState().setSelectedItemId(id)
    }
    canvas.addEventListener("dragover", onDragOver)
    canvas.addEventListener("drop", onDrop)
    return () => {
      canvas.removeEventListener("dragover", onDragOver)
      canvas.removeEventListener("drop", onDrop)
    }
  }, [camera, floorPlane, gl, raycaster])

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
        <RoomOpenings items={placedItems} edges={edges} />
        {placedItems
          .filter((item) => !isOpeningItem(item) && item.type !== "wall-segment" && item.type !== "separation-line")
          .map((item) => (
            <ProductBox
              key={item.id}
              item={item}
              selected={selectedItemId === item.id}
              onBeginDrag={beginDrag}
            />
          ))}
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
          const duplicate = { ...item, id: `item-${Date.now()}`, x: item.x + 150, y: item.y + 150 }
          addPlacedItem(duplicate)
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

  if (!room) return null

  return (
    <div className="absolute inset-0 h-full w-full bg-[#f7f7f7]">
      <Canvas
        key={viewMode}
        shadows
        orthographic={viewMode === "2.5d"}
        camera={{ fov: 45, near: 0.01, far: 1000, position: [4, 4, 6] }}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        onPointerMissed={() => usePlannerStore.getState().setSelectedItemId(null)}
      >
        <color attach="background" args={["#f7f7f7"]} />
        <ambientLight intensity={1.5} />
        <hemisphereLight args={["#ffffff", "#c4c4c4", 1.1]} />
        <directionalLight
          position={[room.width / 2000 + 4, 8, room.height / 2000 + 4]}
          intensity={1.6}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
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
