export type DiningCategory = "tables" | "chairs" | "bar" | "stools-benches"

export interface DiningProduct {
  id: string
  name: string
  category: DiningCategory
  subcategory: string
  /** Public path of the product image extracted from the dining asset zip. */
  image: string
  /** Human readable dimensions, e.g. "120×80×75 cm". */
  sizeLabel: string
  /** Footprint used when the product is placed in the planner (millimetres). */
  widthMm: number
  depthMm: number
  heightMm: number
  price?: string
}

export const DINING_CATEGORIES: Array<{ id: DiningCategory; label: string }> = [
  { id: "tables", label: "Tables" },
  { id: "chairs", label: "Dining chairs" },
  { id: "bar", label: "Bar furniture" },
  { id: "stools-benches", label: "Stools & Benches" },
]

export const DINING_PLACEHOLDER_IMAGE = "/images/dining/placeholder.svg"

type DiningSeed = [
  id: string,
  name: string,
  category: DiningCategory,
  subcategory: string,
  image: string,
  widthMm: number,
  depthMm: number,
  heightMm: number,
]

/**
 * One product per 512px product image in the dining asset zip. The folder name
 * from the zip is kept as the subcategory, so every image maps to the same
 * navigation item used by the Dining menu.
 */
const DINING_SEED: DiningSeed[] = [
  // Bar furniture — bar tables
  ["din-bar-table-white", "Bar table, white", "bar", "Bar tables", "/images/dining/bar-furniture/bar-tables/512-1.jpg", 1200, 700, 1050],
  ["din-bar-table-oak-black", "Bar table, oak/black", "bar", "Bar tables", "/images/dining/bar-furniture/bar-tables/512.jpg", 1200, 700, 1050],

  // Bar furniture — bar stools
  ["din-bar-stool-white", "Bar stool, white", "bar", "Bar stools", "/images/dining/bar-furniture/bar-stools/512-1.jpg", 400, 400, 1000],
  ["din-bar-stool-black-oak", "Bar stool, black/oak", "bar", "Bar stools", "/images/dining/bar-furniture/bar-stools/512-2.jpg", 400, 400, 1000],
  ["din-bar-stool-white-oak", "Bar stool, white/oak", "bar", "Bar stools", "/images/dining/bar-furniture/bar-stools/512-3.jpg", 400, 400, 1000],
  ["din-bar-stool-black-metal", "Bar stool, black metal", "bar", "Bar stools", "/images/dining/bar-furniture/bar-stools/512.jpg", 400, 400, 1000],

  // Bar furniture — foldable bar stools
  ["din-folding-bar-stool-black", "Folding bar stool, black", "bar", "Foldable bar stools", "/images/dining/bar-furniture/foldable-bar-stools/512.jpg", 400, 450, 1000],

  // Bar furniture — height adjustable stools
  ["din-height-adjustable-stool-black", "Height adjustable stool, black", "bar", "Height adjustable stools", "/images/dining/bar-furniture/height-adjustable-stools/512.jpg", 400, 400, 850],

  // Dining chairs — children's
  ["din-children-chair-white", "Children's chair, white", "chairs", "Children's", "/images/dining/dining-chairs/childrens/512-1.jpg", 350, 400, 700],
  ["din-children-highchair-white", "Children's highchair, white", "chairs", "Children's", "/images/dining/dining-chairs/childrens/512-2.jpg", 450, 500, 900],
  ["din-children-highchair-black", "Children's highchair, black", "chairs", "Children's", "/images/dining/dining-chairs/childrens/512-3.jpg", 450, 500, 900],
  ["din-children-highchair-oak", "Children's highchair, oak", "chairs", "Children's", "/images/dining/dining-chairs/childrens/512-4.jpg", 450, 500, 900],
  ["din-children-highchair-black-2", "Children's highchair, black", "chairs", "Children's", "/images/dining/dining-chairs/childrens/512.jpg", 450, 500, 900],

  // Dining chairs — stackable
  ["din-stackable-chair-black", "Stackable chair, black", "chairs", "Stackable", "/images/dining/dining-chairs/stackable/512-1.jpg", 450, 500, 850],
  ["din-stackable-chair-white", "Stackable chair, white", "chairs", "Stackable", "/images/dining/dining-chairs/stackable/512-2.jpg", 450, 500, 850],
  ["din-stackable-chair-blue", "Stackable chair, blue", "chairs", "Stackable", "/images/dining/dining-chairs/stackable/512-3.jpg", 450, 500, 850],
  ["din-stackable-chair-black-2", "Stackable chair, black", "chairs", "Stackable", "/images/dining/dining-chairs/stackable/512-4.jpg", 450, 500, 850],
  ["din-stackable-chair-blue-2", "Stackable chair, blue", "chairs", "Stackable", "/images/dining/dining-chairs/stackable/512.jpg", 450, 500, 850],

  // Dining chairs — foldable
  ["din-folding-chair-white-grey", "Folding chair, white/grey", "chairs", "Foldable", "/images/dining/dining-chairs/foldable/512-1.jpg", 450, 500, 850],
  ["din-folding-chair-white", "Folding chair, white", "chairs", "Foldable", "/images/dining/dining-chairs/foldable/512-2.jpg", 450, 500, 850],
  ["din-folding-chair-black", "Folding chair, black", "chairs", "Foldable", "/images/dining/dining-chairs/foldable/512-3.jpg", 450, 500, 850],
  ["din-folding-chair-black-2", "Folding chair, black", "chairs", "Foldable", "/images/dining/dining-chairs/foldable/512.jpg", 450, 500, 850],

  // Dining chairs — non-upholstered
  ["din-chair-white-oak", "Dining chair, white/oak", "chairs", "Non-upholstered", "/images/dining/dining-chairs/non-upholstered/512-1.jpg", 450, 500, 850],
  ["din-chair-dark-grey-oak", "Dining chair, dark grey/oak", "chairs", "Non-upholstered", "/images/dining/dining-chairs/non-upholstered/512-2.jpg", 450, 500, 850],
  ["din-chair-dark-grey-oak-2", "Dining chair, dark grey/oak", "chairs", "Non-upholstered", "/images/dining/dining-chairs/non-upholstered/512-3.jpg", 450, 500, 850],
  ["din-chair-white-oak-2", "Dining chair, white/oak", "chairs", "Non-upholstered", "/images/dining/dining-chairs/non-upholstered/512-4.jpg", 450, 500, 850],
  ["din-chair-white-pine", "Dining chair, white/pine", "chairs", "Non-upholstered", "/images/dining/dining-chairs/non-upholstered/512.jpg", 450, 500, 850],

  // Dining chairs — upholstered
  ["din-upholstered-chair-white", "Upholstered chair, white", "chairs", "Upholstered", "/images/dining/dining-chairs/upholstered/512-1.jpg", 450, 500, 850],
  ["din-rattan-armchair", "Rattan armchair", "chairs", "Upholstered", "/images/dining/dining-chairs/upholstered/512-2.jpg", 550, 550, 800],
  ["din-upholstered-chair-green", "Upholstered chair, green", "chairs", "Upholstered", "/images/dining/dining-chairs/upholstered/512-3.jpg", 450, 500, 850],
  ["din-chair-white-oak-3", "Dining chair, white/oak", "chairs", "Upholstered", "/images/dining/dining-chairs/upholstered/512.jpg", 450, 500, 850],

  // Tables — up to 2 seats
  ["din-drop-leaf-table-white", "Drop-leaf table, white", "tables", "Up to 2 seats", "/images/dining/dining-chairs/upholstered-2/512-1.jpg", 900, 600, 750],
  ["din-table-white-2a", "Dining table, white", "tables", "Up to 2 seats", "/images/dining/dining-chairs/upholstered-2/512-2.jpg", 1200, 750, 750],
  ["din-table-white-2b", "Dining table, white", "tables", "Up to 2 seats", "/images/dining/dining-chairs/upholstered-2/512-3.jpg", 1400, 800, 750],
  ["din-table-round-white", "Round dining table, white", "tables", "Up to 2 seats", "/images/dining/dining-chairs/upholstered-2/512-4.jpg", 1000, 1000, 750],
  ["din-table-oak-2a", "Dining table, oak", "tables", "Up to 2 seats", "/images/dining/dining-chairs/upholstered-2/512.jpg", 1200, 750, 750],
  ["din-table-grey", "Dining table, grey", "tables", "Up to 2 seats", "/images/dining/tables/up-to-2-seats/512-1.jpg", 800, 800, 750],
  ["din-table-white-square", "Dining table, white", "tables", "Up to 2 seats", "/images/dining/tables/up-to-2-seats/512-2.jpg", 800, 800, 750],
  ["din-table-pine", "Dining table, pine", "tables", "Up to 2 seats", "/images/dining/tables/up-to-2-seats/512-3.jpg", 800, 800, 750],
  ["din-table-round-oak-black", "Round dining table, oak/black", "tables", "Up to 2 seats", "/images/dining/tables/up-to-2-seats/512.jpg", 900, 900, 750],

  // Tables — up to 6 seats
  ["din-table-oak-6a", "Dining table, oak", "tables", "Up to 6 seats", "/images/dining/tables/up-to-6-seats/512-1.jpg", 1800, 900, 750],
  ["din-table-black-6", "Dining table, black", "tables", "Up to 6 seats", "/images/dining/tables/up-to-6-seats/512-2.jpg", 1800, 900, 750],
  ["din-table-oak-6b", "Dining table, oak", "tables", "Up to 6 seats", "/images/dining/tables/up-to-6-seats/512-3.jpg", 1600, 900, 750],
  ["din-table-white-oak-6", "Dining table, white/oak", "tables", "Up to 6 seats", "/images/dining/tables/up-to-6-seats/512.jpg", 1800, 900, 750],

  // Tables — up to 8 seats
  ["din-table-oak-black-8", "Dining table, oak/black", "tables", "Up to 8 seats", "/images/dining/tables/up-to-8-seats/512-1.jpg", 2400, 1000, 750],
  ["din-table-oak-8a", "Dining table, oak", "tables", "Up to 8 seats", "/images/dining/tables/up-to-8-seats/512-2.jpg", 2400, 1000, 750],
  ["din-table-oak-8b", "Dining table, oak", "tables", "Up to 8 seats", "/images/dining/tables/up-to-8-seats/512-3.jpg", 2600, 1000, 750],
  ["din-table-oak-8c", "Dining table, oak", "tables", "Up to 8 seats", "/images/dining/tables/up-to-8-seats/512.jpg", 2400, 1000, 750],

  // Stools & benches — benches
  ["din-bench-rattan", "Bench, rattan", "stools-benches", "Benches", "/images/dining/stools-benches/benches/512-1.jpg", 1200, 400, 450],
  ["din-bench-oak", "Bench, oak", "stools-benches", "Benches", "/images/dining/stools-benches/benches/512-2.jpg", 1200, 400, 450],
  ["din-bench-storage-oak", "Bench with storage, oak", "stools-benches", "Benches", "/images/dining/stools-benches/benches/512-3.jpg", 1400, 400, 450],
  ["din-bench-black", "Bench, black", "stools-benches", "Benches", "/images/dining/stools-benches/benches/512.jpg", 1200, 400, 450],

  // Stools & benches — step stools & ladders
  ["din-step-stool-black", "Step stool, black", "stools-benches", "Step stools & ladders", "/images/dining/stools-benches/step-stools-ladders/512-1.jpg", 400, 400, 500],
  ["din-step-stool-oak", "Step stool, oak", "stools-benches", "Step stools & ladders", "/images/dining/stools-benches/step-stools-ladders/512-2.jpg", 400, 400, 500],
  ["din-step-stool-black-2", "Step stool, black", "stools-benches", "Step stools & ladders", "/images/dining/stools-benches/step-stools-ladders/512-3.jpg", 400, 400, 500],
  ["din-step-stool-oak-2", "Step stool, oak", "stools-benches", "Step stools & ladders", "/images/dining/stools-benches/step-stools-ladders/512.jpg", 400, 400, 500],

  // Stools & benches — stools
  ["din-step-stool-white", "Step stool, white", "stools-benches", "Stools", "/images/dining/stools-benches/stools/512-1.jpg", 400, 400, 500],
  ["din-stool-black", "Stool, black", "stools-benches", "Stools", "/images/dining/stools-benches/stools/512-2.jpg", 350, 350, 450],
  ["din-stool-folding-black", "Folding stool, black", "stools-benches", "Stools", "/images/dining/stools-benches/stools/512-3.jpg", 350, 350, 450],
  ["din-step-stool-grey", "Step stool, grey", "stools-benches", "Stools", "/images/dining/stools-benches/stools/512-4.jpg", 400, 400, 500],
  ["din-step-stool-oak-3", "Step stool, oak", "stools-benches", "Stools", "/images/dining/stools-benches/stools/512.jpg", 400, 400, 500],
]

export const DINING_PRODUCTS: DiningProduct[] = DINING_SEED.map(
  ([id, name, category, subcategory, image, widthMm, depthMm, heightMm]) => ({
    id,
    name,
    category,
    subcategory,
    image,
    sizeLabel: `${widthMm / 10}×${depthMm / 10}×${heightMm / 10} cm`,
    widthMm,
    depthMm,
    heightMm,
  }),
)
