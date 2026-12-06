"use client"

import { useMemo } from "react"
import { useThree, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"
import type { PlacedItem } from "@/lib/planner-store"
import { getItemCenterMm } from "@/lib/placement"
import { getDefaultElevationMm } from "@/lib/product-lookup"

interface ItemHandlesProps {
  item: PlacedItem
  onBeginDrag: (item: PlacedItem, event: ThreeEvent<PointerEvent>) => void
  onRotate: (itemId: string, rotation: number) => void
  onRotateEnd: () => void
}

/**
 * Floating IKEA-style gizmo for the selected item: a rotate ring on the floor
 * and a move knob in front of the cabinet.
 */
export function ItemHandles({ item, onBeginDrag, onRotate, onRotateEnd }: ItemHandlesProps) {
  const { camera, gl } = useThree()
  const controls = useThree((state) => state.controls)
  const raycaster = useMemo(() => new THREE.Raycaster(), [])
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), [])

  const center = getItemCenterMm(item)
  const width = item.width / 1000
  const depth = item.height / 1000
  const radius = Math.max(0.34, Math.hypot(width, depth) / 2 + 0.13)
  const elevation = getDefaultElevationMm(item) / 1000
  const y = elevation + 0.012
  const frontZ = depth / 2 + 0.12

  const beginRotate = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    const orbit = controls as unknown as { enabled?: boolean } | null
    if (orbit) orbit.enabled = false
    const cx = center.x / 1000
    const cz = center.y / 1000

    const onMove = (moveEvent: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect()
      const pointer = new THREE.Vector2(
        ((moveEvent.clientX - rect.left) / rect.width) * 2 - 1,
        -((moveEvent.clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
      const point = new THREE.Vector3()
      if (!raycaster.ray.intersectPlane(plane, point)) return
      const angle = (Math.atan2(-(point.x - cx), point.z - cz) * 180) / Math.PI
      const snapped = ((Math.round(angle / 15) * 15) % 360 + 360) % 360
      onRotate(item.id, snapped)
    }

    const onUp = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      if (orbit) orbit.enabled = true
      onRotateEnd()
    }

    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }

  return (
    <group position={[center.x / 1000, y, center.y / 1000]} rotation={[0, (-item.rotation * Math.PI) / 180, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerDown={beginRotate}
        onPointerOver={() => (gl.domElement.style.cursor = "grab")}
        onPointerOut={() => (gl.domElement.style.cursor = "auto")}
      >
        <torusGeometry args={[radius, 0.018, 10, 72]} />
        <meshStandardMaterial color="#0058a3" emissive="#0058a3" emissiveIntensity={0.55} roughness={0.35} />
      </mesh>

      <mesh position={[radius, 0.015, 0]} onPointerDown={beginRotate}>
        <sphereGeometry args={[0.038, 16, 16]} />
        <meshStandardMaterial color="#0058a3" emissive="#0058a3" emissiveIntensity={0.5} roughness={0.3} />
      </mesh>

      <mesh
        position={[0, 0.012, frontZ]}
        onPointerDown={(event) => {
          event.stopPropagation()
          onBeginDrag(item, event)
        }}
        onPointerOver={() => (gl.domElement.style.cursor = "move")}
        onPointerOut={() => (gl.domElement.style.cursor = "auto")}
      >
        <sphereGeometry args={[0.05, 20, 20]} />
        <meshStandardMaterial color="#0058a3" emissive="#0058a3" emissiveIntensity={0.35} roughness={0.3} />
      </mesh>

      <mesh position={[0, 0.012, frontZ - 0.045]}>
        <boxGeometry args={[0.03, 0.03, 0.08]} />
        <meshStandardMaterial color="#0058a3" emissive="#0058a3" emissiveIntensity={0.3} roughness={0.4} />
      </mesh>
    </group>
  )
}
