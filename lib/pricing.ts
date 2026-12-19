import { CABINET_PRODUCTS } from "@/lib/cabinet-catalog"
import { APPLIANCE_PRODUCTS } from "@/lib/appliance-catalog"
import { DINING_PRODUCTS } from "@/lib/dining-catalog"
import { KITCHEN_EXTRAS_PRODUCTS } from "@/lib/kitchen-extras-catalog"
import type { PlacedItem } from "@/lib/planner-store"

export type PricedProduct = {
  id: string
  name: string
  category: string
  subcategory: string
  price: number
  articleNumber: string
  energyLabel?: string
}

function hash(input: string): number {
  let value = 0
  for (let i = 0; i < input.length; i++) value = (value * 31 + input.charCodeAt(i)) | 0
  return Math.abs(value)
}

function basePrice(category: string, subcategory: string, widthMm: number, heightMm: number): number {
  const sizeFactor = 0.6 + (widthMm / 1000) * 0.6 + (heightMm / 1000) * 0.4
  const byCategory: Record<string, number> = {
    base: 1800,
    wall: 1500,
    high: 2600,
    integrated: 4200,
    freestanding: 3600,
    tables: 2900,
    chairs: 900,
    bar: 1600,
    "stools-benches": 800,
    extras: 1400,
    "wall-organisers": 500,
    complementary: 250,
  }
  const label = subcategory.toLowerCase()
  const bonus = label.includes("oven") ? 2400 : label.includes("fridge") ? 3200 : label.includes("dishwasher") ? 2600 : 0
  return Math.round(((byCategory[category] ?? 1200) * sizeFactor + bonus) / 10) * 10
}

function energyLabel(name: string): string | undefined {
  const label = name.toLowerCase()
  if (
    !label.includes("oven") &&
    !label.includes("fridge") &&
    !label.includes("freezer") &&
    !label.includes("dishwasher") &&
    !label.includes("washer") &&
    !label.includes("hood") &&
    !label.includes("microwave")
  ) {
    return undefined
  }
  const classes = ["A", "B", "C", "D", "E", "F", "G"]
  return classes[hash(name) % classes.length]
}

function toPriced(
  id: string,
  name: string,
  category: string,
  subcategory: string,
  widthMm: number,
  heightMm: number,
  explicitPrice?: string,
): PricedProduct {
  const parsed = explicitPrice ? Number(explicitPrice.replace(/[^\d.,]/g, "").replace(",", ".")) : NaN
  return {
    id,
    name,
    category,
    subcategory,
    price: Number.isFinite(parsed) ? parsed : basePrice(category, subcategory, widthMm, heightMm),
    articleNumber: `${String(100 + (hash(id) % 899)).slice(0, 3)}.${String(hash(name + id) % 1000).padStart(3, "0")}.${String(hash(subcategory) % 100).padStart(2, "0")}`,
    energyLabel: energyLabel(name),
  }
}

export const PRICED_PRODUCTS: Map<string, PricedProduct> = new Map([
  ...CABINET_PRODUCTS.map((p) => [p.id, toPriced(p.id, p.name, p.category, p.subcategory, p.widthMm, p.heightMm, p.price)] as const),
  ...APPLIANCE_PRODUCTS.map((p) => [p.id, toPriced(p.id, p.name, p.category, p.subcategory, p.widthMm, p.heightMm, p.price)] as const),
  ...DINING_PRODUCTS.map((p) => [p.id, toPriced(p.id, p.name, p.category, p.subcategory, p.widthMm, p.heightMm, p.price)] as const),
  ...KITCHEN_EXTRAS_PRODUCTS.map((p) => [p.id, toPriced(p.id, p.name, p.category, p.subcategory, p.widthMm, p.heightMm, p.price)] as const),
])

export function getPricedProduct(ref?: string): PricedProduct | undefined {
  return ref ? PRICED_PRODUCTS.get(ref) : undefined
}

export function getItemPrice(item: PlacedItem): number {
  const product = getPricedProduct(item.productRef)
  if (product) return product.price
  // Structural elements and openings get a small nominal price so the total is never misleadingly empty.
  return 250
}

export function calculateTotal(items: PlacedItem[]): number {
  return items.reduce((sum, item) => sum + getItemPrice(item), 0)
}

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format(amount)
}
