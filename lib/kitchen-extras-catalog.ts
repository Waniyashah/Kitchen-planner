export type KitchenExtrasCategory = "extras" | "wall-organisers" | "complementary"

export interface KitchenExtraProduct {
  id: string
  name: string
  category: KitchenExtrasCategory
  subcategory: string
  /** Public path of the product image extracted from the kitchen extras asset zip. */
  image: string
  /** Human readable dimensions, e.g. "60×40×85 cm". */
  sizeLabel: string
  /** Footprint used when the product is placed in the planner (millimetres). */
  widthMm: number
  depthMm: number
  heightMm: number
  price?: string
}

export const KITCHEN_EXTRAS_CATEGORIES: Array<{ id: KitchenExtrasCategory; label: string }> = [
  { id: "extras", label: "Extras" },
  { id: "wall-organisers", label: "Wall organisers" },
  { id: "complementary", label: "Complementary items" },
]

export const KITCHEN_EXTRAS_PLACEHOLDER_IMAGE = "/images/kitchen-extras/placeholder.svg"

type KitchenExtrasSeed = [
  id: string,
  name: string,
  category: KitchenExtrasCategory,
  subcategory: string,
  image: string,
  widthMm: number,
  depthMm: number,
  heightMm: number,
]

/**
 * One product per unique 512px product image in the kitchen extras asset zip.
 * Exact duplicate images are included only once.
 */
const KITCHEN_EXTRAS_SEED: KitchenExtrasSeed[] = [
  // Complementary items — interior organizers
  ["kx-cutlery-tray-grey", "Cutlery tray, grey", "complementary", "Interior organizers", "/images/kitchen-extras/complementary/interior-organizers/512-1.jpg", 500, 300, 60],
  ["kx-pot-lid-holder-black", "Pot lid holder, black", "complementary", "Interior organizers", "/images/kitchen-extras/complementary/interior-organizers/512-2.jpg", 200, 200, 300],
  ["kx-pot-lid-holder-black-2", "Pot lid holder, black", "complementary", "Interior organizers", "/images/kitchen-extras/complementary/interior-organizers/512-3.jpg", 200, 200, 300],
  ["kx-plate-rack-wire", "Plate rack, wire", "complementary", "Interior organizers", "/images/kitchen-extras/complementary/interior-organizers/512-4.jpg", 300, 200, 250],
  ["kx-cutlery-tray-green", "Cutlery tray, green", "complementary", "Interior organizers", "/images/kitchen-extras/complementary/interior-organizers/512.jpg", 500, 300, 60],

  // Complementary items — kitchen installation
  ["kx-sealing-strip-white", "Sealing strip, white", "complementary", "Kitchen installation", "/images/kitchen-extras/complementary/kitchen-installation/512-1.jpg", 600, 20, 20],
  ["kx-installation-accessory-white", "Installation accessory, white", "complementary", "Kitchen installation", "/images/kitchen-extras/complementary/kitchen-installation/512-2.jpg", 150, 100, 50],
  ["kx-ventilation-grille-grey", "Ventilation grille, grey", "complementary", "Kitchen installation", "/images/kitchen-extras/complementary/kitchen-installation/512-3.jpg", 400, 100, 20],
  ["kx-mounting-bracket-metal", "Mounting bracket, metal", "complementary", "Kitchen installation", "/images/kitchen-extras/complementary/kitchen-installation/512-4.jpg", 80, 250, 20],
  ["kx-spirit-level-orange", "Spirit level, orange", "complementary", "Kitchen installation", "/images/kitchen-extras/complementary/kitchen-installation/512.jpg", 400, 20, 20],

  // Complementary items — smart lighting
  ["kx-batteries-4-pack", "Rechargeable batteries, 4-pack", "complementary", "Smart lighting", "/images/kitchen-extras/complementary/smart-lighting/512-1.jpg", 50, 50, 20],
  ["kx-lighting-cable-white", "Lighting cable, white", "complementary", "Smart lighting", "/images/kitchen-extras/complementary/smart-lighting/512-2.jpg", 200, 200, 30],
  ["kx-smart-lamp-white", "Smart lamp, white", "complementary", "Smart lighting", "/images/kitchen-extras/complementary/smart-lighting/512.jpg", 200, 200, 50],

  // Extras — freestanding waste sorting
  ["kx-waste-bin-dark-grey", "Waste bin, dark grey", "extras", "Freestanding Waste Sorting", "/images/kitchen-extras/extras/freestanding-waste-sorting/512-1.jpg", 350, 350, 500],
  ["kx-pedal-bin-green", "Pedal bin, green", "extras", "Freestanding Waste Sorting", "/images/kitchen-extras/extras/freestanding-waste-sorting/512-2.jpg", 300, 300, 500],
  ["kx-pedal-bin-green-2", "Pedal bin, green", "extras", "Freestanding Waste Sorting", "/images/kitchen-extras/extras/freestanding-waste-sorting/512-3.jpg", 300, 300, 500],
  ["kx-waste-sorting-bin-green", "Waste sorting bin, green", "extras", "Freestanding Waste Sorting", "/images/kitchen-extras/extras/freestanding-waste-sorting/512.jpg", 450, 300, 400],

  // Extras — kitchen accessories
  ["kx-cutting-board-bamboo", "Cutting board, bamboo", "extras", "Kitchen accessories", "/images/kitchen-extras/extras/kitchen-accessories/512-1.jpg", 400, 250, 20],
  ["kx-cutting-board-handle-bamboo", "Cutting board with handle, bamboo", "extras", "Kitchen accessories", "/images/kitchen-extras/extras/kitchen-accessories/512-2.jpg", 450, 200, 20],
  ["kx-storage-jar-ceramic", "Storage jar, ceramic", "extras", "Kitchen accessories", "/images/kitchen-extras/extras/kitchen-accessories/512-3.jpg", 150, 150, 200],
  ["kx-storage-jar-ceramic-2", "Storage jar, ceramic", "extras", "Kitchen accessories", "/images/kitchen-extras/extras/kitchen-accessories/512-4.jpg", 150, 150, 200],
  ["kx-cutting-board-bamboo-2", "Cutting board, bamboo", "extras", "Kitchen accessories", "/images/kitchen-extras/extras/kitchen-accessories/512.jpg", 400, 250, 20],

  // Extras — solitaire kitchen islands
  ["kx-island-stainless", "Kitchen island, stainless steel", "extras", "Solitaire kitchen islands", "/images/kitchen-extras/extras/solitaire-kitchen-islands/512-1.jpg", 1200, 600, 900],
  ["kx-island-white-oak", "Kitchen island, white/oak", "extras", "Solitaire kitchen islands", "/images/kitchen-extras/extras/solitaire-kitchen-islands/512-2.jpg", 1200, 600, 900],
  ["kx-island-black-oak", "Kitchen island, black/oak", "extras", "Solitaire kitchen islands", "/images/kitchen-extras/extras/solitaire-kitchen-islands/512-3.jpg", 1200, 600, 900],
  ["kx-island-black-oak-2", "Kitchen island, black/oak", "extras", "Solitaire kitchen islands", "/images/kitchen-extras/extras/solitaire-kitchen-islands/512-4.jpg", 1200, 600, 900],

  // Extras — step stools & ladders
  ["kx-step-stool-oak", "Step stool, oak", "extras", "Step stools & ladders", "/images/kitchen-extras/extras/step-stools-ladders/512-1.jpg", 400, 400, 500],
  ["kx-step-stool-black", "Step stool, black", "extras", "Step stools & ladders", "/images/kitchen-extras/extras/step-stools-ladders/512-2.jpg", 400, 400, 500],
  ["kx-step-stool-oak-2", "Step stool, oak", "extras", "Step stools & ladders", "/images/kitchen-extras/extras/step-stools-ladders/512.jpg", 400, 400, 500],

  // Extras — trolleys
  ["kx-trolley-dark-green", "Trolley, dark green", "extras", "Trolleys", "/images/kitchen-extras/extras/trolleys/512-1.jpg", 350, 350, 750],
  ["kx-trolley-stainless", "Trolley, stainless steel", "extras", "Trolleys", "/images/kitchen-extras/extras/trolleys/512-2.jpg", 450, 350, 750],
  ["kx-trolley-oak", "Trolley, oak", "extras", "Trolleys", "/images/kitchen-extras/extras/trolleys/512-3.jpg", 400, 350, 750],
  ["kx-trolley-white", "Trolley, white", "extras", "Trolleys", "/images/kitchen-extras/extras/trolleys/512-4.jpg", 400, 350, 750],
  ["kx-kitchen-trolley-oak", "Kitchen trolley, oak", "extras", "Trolleys", "/images/kitchen-extras/extras/trolleys/512.jpg", 600, 400, 850],

  // Extras — wall shelves
  ["kx-wall-shelf-oak", "Wall shelf, oak", "extras", "Wall shelves", "/images/kitchen-extras/extras/wall-shelves/512-1.jpg", 600, 150, 100],
  ["kx-wall-shelf-white", "Wall shelf, white", "extras", "Wall shelves", "/images/kitchen-extras/extras/wall-shelves/512-2.jpg", 800, 200, 50],
  ["kx-wall-shelf-white-2", "Wall shelf, white", "extras", "Wall shelves", "/images/kitchen-extras/extras/wall-shelves/512-3.jpg", 800, 200, 50],
  ["kx-wall-shelf-white-3", "Wall shelf, white", "extras", "Wall shelves", "/images/kitchen-extras/extras/wall-shelves/512-4.jpg", 800, 200, 50],
  ["kx-wall-shelf-black", "Wall shelf, black", "extras", "Wall shelves", "/images/kitchen-extras/extras/wall-shelves/512.jpg", 600, 200, 150],

  // Wall organisers — HULTARP series
  ["kx-hultarp-rail-black", "HULTARP rail, black", "wall-organisers", "HULTARP series", "/images/kitchen-extras/wall-organisers/hultarp-series/512-1.jpg", 600, 50, 50],
  ["kx-hultarp-rail-brass", "HULTARP rail, brass", "wall-organisers", "HULTARP series", "/images/kitchen-extras/wall-organisers/hultarp-series/512-2.jpg", 600, 50, 50],
  ["kx-hultarp-rail-black-2", "HULTARP rail, black", "wall-organisers", "HULTARP series", "/images/kitchen-extras/wall-organisers/hultarp-series/512.jpg", 600, 50, 50],

  // Wall organisers — KUNGSFORS series
  ["kx-kungsfors-dish-rack", "KUNGSFORS dish rack", "wall-organisers", "KUNGSFORS series", "/images/kitchen-extras/wall-organisers/kungsfors-series/512-1.jpg", 500, 200, 100],
  ["kx-kungsfors-shelf", "KUNGSFORS shelf", "wall-organisers", "KUNGSFORS series", "/images/kitchen-extras/wall-organisers/kungsfors-series/512-2.jpg", 600, 200, 50],
  ["kx-kungsfors-shelving-unit", "KUNGSFORS shelving unit", "wall-organisers", "KUNGSFORS series", "/images/kitchen-extras/wall-organisers/kungsfors-series/512-3.jpg", 600, 300, 1500],
  ["kx-kungsfors-rail", "KUNGSFORS rail", "wall-organisers", "KUNGSFORS series", "/images/kitchen-extras/wall-organisers/kungsfors-series/512-4.jpg", 600, 50, 50],
  ["kx-kungsfors-shelf-2", "KUNGSFORS shelf", "wall-organisers", "KUNGSFORS series", "/images/kitchen-extras/wall-organisers/kungsfors-series/512.jpg", 600, 200, 50],
]

export const KITCHEN_EXTRAS_PRODUCTS: KitchenExtraProduct[] = KITCHEN_EXTRAS_SEED.map(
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
