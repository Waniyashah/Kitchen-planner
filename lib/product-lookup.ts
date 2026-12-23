import { CABINET_PRODUCTS, type CabinetProduct } from "@/lib/cabinet-catalog"
import { DINING_PRODUCTS, type DiningProduct } from "@/lib/dining-catalog"
import { KITCHEN_EXTRAS_PRODUCTS, type KitchenExtraProduct } from "@/lib/kitchen-extras-catalog"
import { APPLIANCE_PRODUCTS, type ApplianceProduct } from "@/lib/appliance-catalog"
import type { PlacedItem } from "@/lib/planner-store"

export type AnyProduct = CabinetProduct | DiningProduct | KitchenExtraProduct | ApplianceProduct

const PRODUCTS_BY_REF = new Map<string, AnyProduct>(
  [...CABINET_PRODUCTS, ...DINING_PRODUCTS, ...KITCHEN_EXTRAS_PRODUCTS, ...APPLIANCE_PRODUCTS].map((p) => [p.id, p]),
)

export function getProductByRef(ref?: string): AnyProduct | undefined {
  return ref ? PRODUCTS_BY_REF.get(ref) : undefined
}

/** Vertical size of an item in the 3D view, in millimetres. */
export function getItemHeightMm(item: PlacedItem): number {
  const product = getProductByRef(item.productRef)
  if (product) return product.heightMm

  const type = item.type.toLowerCase()
  // Structure columns are full-height elements (the IKEA product images show
  // floor-to-ceiling posts), not the default short element height.
  if (type.includes("column")) return 2500
  if (type.includes("box object")) return 400
  if (type.includes("radiator")) return 500
  if (type.includes("air vent")) return 150
  // Wall-mounted electrical plates: tall double socket, compact switches.
  if (type.includes("socket")) return type.includes("double") ? 190 : 85
  if (type.includes("switch")) return 85
  // Fittings: thin horizontal runs, tall vertical pipes, flat floor drain.
  if (type.includes("floor drain")) return 10
  if (type.includes("horizontal water pipe")) return 100
  if (type.includes("horizontal") && type.includes("pipe")) return 24
  if (type.includes("vertical") && type.includes("pipe")) return 2000
  if (type.includes("water trap")) return 400
  if (type.includes("window")) return 1200
  if (type.includes("door")) return 2000
  if (type.includes("wall") || type.includes("shelf")) return 600
  if (type.includes("ceiling")) return 100
  return 850
}

/** Default mounting height above the floor, in millimetres. */
export function getDefaultElevationMm(item: PlacedItem): number {
  if (item.elevationMm !== undefined) return item.elevationMm
  const product = getProductByRef(item.productRef)
  if (product && "category" in product && product.category === "wall") return 1500
  const type = item.type.toLowerCase()
  if (type.includes("socket")) return 300
  if (type.includes("switch")) return 1200
  if (type.includes("radiator")) return 200
  if (type.includes("air vent")) return 2000
  if (type.includes("horizontal water pipe")) return 300
  if (type.includes("horizontal") && type.includes("pipe")) return 40
  if (type.includes("window")) return 900
  if (type.includes("wall cabinet") || type.includes("wall shelf")) return 1500
  return 0
}

/** Sockets and switches are wall-mounted, not floor-standing elements. */
export function isWallMountedItem(item: PlacedItem): boolean {
  const type = item.type.toLowerCase()
  return (
    type.includes("socket") ||
    type.includes("switch") ||
    type.includes("radiator") ||
    type.includes("air vent") ||
    type.includes("horizontal water pipe")
  )
}

export function getProductImage(item: PlacedItem): string | undefined {
  return getProductByRef(item.productRef)?.image
}

export function isOpeningItem(item: PlacedItem): boolean {
  const type = item.type.toLowerCase()
  return type.includes("window") || type.includes("door") || type.includes("opening")
}
