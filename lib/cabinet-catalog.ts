export type CabinetCategory = "high" | "base" | "wall"

export interface CabinetProduct {
  id: string
  name: string
  category: CabinetCategory
  subcategory: string
  /** Public path of the product image extracted from the cabinet asset zips. */
  image: string
  /** Human readable dimensions, e.g. "80×60×87 cm". */
  sizeLabel: string
  /** Footprint used when the cabinet is placed in the planner (millimetres). */
  widthMm: number
  depthMm: number
  heightMm: number
  price?: string
}

export const CABINET_CATEGORIES: Array<{ id: CabinetCategory; label: string }> = [
  { id: "high", label: "High cabinets" },
  { id: "base", label: "Base cabinets" },
  { id: "wall", label: "Wall cabinets" },
]

/**
 * One product per image folder. Folder names from the asset zips are used as the
 * stable mapping key, so an image can be looked up by cabinet type.
 */
export const CABINET_PRODUCTS: CabinetProduct[] = [
  // Base cabinets
  {
    id: "cab-base-corner",
    name: "Corner base cabinet",
    category: "base",
    subcategory: "For corner",
    image: "/images/cabinets/base/base-cabinets-for-corner/512.jpg",
    sizeLabel: "128×68×87 cm",
    widthMm: 1280,
    depthMm: 680,
    heightMm: 870,
  },
  {
    id: "cab-base-sink",
    name: "Sink base cabinet",
    category: "base",
    subcategory: "For sink",
    image: "/images/cabinets/base/base-cabinets-for-sink/512-3.jpg",
    sizeLabel: "80×60×87 cm",
    widthMm: 800,
    depthMm: 600,
    heightMm: 870,
  },
  {
    id: "cab-base-cooktop",
    name: "Cooktop base cabinet",
    category: "base",
    subcategory: "For hob",
    image: "/images/cabinets/base/base-cabinets-for-cooktop/512.jpg",
    sizeLabel: "60×60×87 cm",
    widthMm: 600,
    depthMm: 600,
    heightMm: 870,
  },
  {
    id: "cab-base-cooktop-oven",
    name: "Cooktop & oven base cabinet",
    category: "base",
    subcategory: "For hob & oven",
    image: "/images/cabinets/base/base-cabinets-for-cooktop-and-oven/512.jpg",
    sizeLabel: "60×60×87 cm",
    widthMm: 600,
    depthMm: 600,
    heightMm: 870,
  },
  {
    id: "cab-base-dishwasher",
    name: "Dishwasher base cabinet",
    category: "base",
    subcategory: "For dishwasher",
    image: "/images/cabinets/base/base-cabinets-for-dishwasher/512.jpg",
    sizeLabel: "60×60×87 cm",
    widthMm: 600,
    depthMm: 600,
    heightMm: 870,
  },

  // High cabinets
  {
    id: "cab-high-door",
    name: "High cabinet with door",
    category: "high",
    subcategory: "With door",
    image: "/images/cabinets/high/high-cabinet-with-door/512.jpg",
    sizeLabel: "60×60×200 cm",
    widthMm: 600,
    depthMm: 600,
    heightMm: 2000,
  },
  {
    id: "cab-high-door-drawer",
    name: "High cabinet with door & drawer",
    category: "high",
    subcategory: "With door & drawer",
    image: "/images/cabinets/high/high-cabinet-with-door-and-drawer/512.jpg",
    sizeLabel: "60×60×200 cm",
    widthMm: 600,
    depthMm: 600,
    heightMm: 2000,
  },
  {
    id: "cab-high-oven",
    name: "High cabinet for oven",
    category: "high",
    subcategory: "For oven",
    image: "/images/cabinets/high/high-cabinet-for-oven/512.jpg",
    sizeLabel: "60×60×200 cm",
    widthMm: 600,
    depthMm: 600,
    heightMm: 2000,
  },
  {
    id: "cab-high-microwave",
    name: "High cabinet for microwave",
    category: "high",
    subcategory: "For microwave oven",
    image: "/images/cabinets/high/high-cabinet-for-microwave-oven/512.jpg",
    sizeLabel: "60×60×200 cm",
    widthMm: 600,
    depthMm: 600,
    heightMm: 2000,
  },
  {
    id: "cab-high-oven-microwave",
    name: "High cabinet for oven & microwave",
    category: "high",
    subcategory: "For oven & microwave oven",
    image: "/images/cabinets/high/high-cabinet-for-oven-and-microwave-oven/512.jpg",
    sizeLabel: "60×60×200 cm",
    widthMm: 600,
    depthMm: 600,
    heightMm: 2000,
  },

  // Wall cabinets
  {
    id: "cab-wall-door",
    name: "Wall cabinet with door",
    category: "wall",
    subcategory: "With door",
    image: "/images/cabinets/wall/wall-cabinet-with-door/512.jpg",
    sizeLabel: "40×35×80 cm",
    widthMm: 400,
    depthMm: 350,
    heightMm: 800,
  },
  {
    id: "cab-wall-glass-doors",
    name: "Wall cabinet with glass doors",
    category: "wall",
    subcategory: "With glass doors",
    image: "/images/cabinets/wall/wall-cabinet-with-glass-doors/512.jpg",
    sizeLabel: "60×35×80 cm",
    widthMm: 600,
    depthMm: 350,
    heightMm: 800,
  },
  {
    id: "cab-wall-horizontal",
    name: "Horizontal wall cabinet",
    category: "wall",
    subcategory: "Horizontal cabinets",
    image: "/images/cabinets/wall/wall-cabinet-horizontal-cabinets/512.jpg",
    sizeLabel: "60×35×40 cm",
    widthMm: 600,
    depthMm: 350,
    heightMm: 400,
  },
  {
    id: "cab-wall-corner",
    name: "Corner wall cabinet",
    category: "wall",
    subcategory: "For corner",
    image: "/images/cabinets/wall/wall-cabinet-for-corner/512.jpg",
    sizeLabel: "68×35×80 cm",
    widthMm: 680,
    depthMm: 350,
    heightMm: 800,
  },
  {
    id: "cab-wall-drawers",
    name: "Wall cabinet with drawers",
    category: "wall",
    subcategory: "With drawers",
    image: "/images/cabinets/wall/wall-cabinet-with-drawers/512.jpg",
    sizeLabel: "40×35×80 cm",
    widthMm: 400,
    depthMm: 350,
    heightMm: 800,
  },
]

export const CABINET_PLACEHOLDER_IMAGE = "/images/cabinets/placeholder.svg"
