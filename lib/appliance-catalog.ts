export type ApplianceCategory = "integrated" | "freestanding"

export interface ApplianceProduct {
  id: string
  name: string
  category: ApplianceCategory
  subcategory: string
  image: string
  sizeLabel: string
  widthMm: number
  depthMm: number
  heightMm: number
  price?: string
}

export const APPLIANCE_CATEGORIES: Array<{ id: ApplianceCategory; label: string }> = [
  { id: "integrated", label: "Integrated in cabinet" },
  { id: "freestanding", label: "Freestanding" },
]

export const APPLIANCE_PLACEHOLDER_IMAGE = "/images/cabinets/placeholder.svg"

type S = [id: string, name: string, category: ApplianceCategory, subcategory: string, image: string, w: number, d: number, h: number]

const S: S[] = [
  ["app-freestanding-freestanding-cooktop-512", "Freestanding cooktop", "freestanding", "Hob", "/images/appliances/freestanding/freestanding-cooktop/512.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-extractor-hood-512", "Freestanding extractor hood", "freestanding", "Extractor hood", "/images/appliances/freestanding/freestanding-extractor-hood/512.jpg", 600, 500, 600],
  ["app-freestanding-freestanding-extractor-hood-512-1", "Freestanding extractor hood (1)", "freestanding", "Extractor hood", "/images/appliances/freestanding/freestanding-extractor-hood/512-1.jpg", 600, 500, 600],
  ["app-freestanding-freestanding-extractor-hood-512-2", "Freestanding extractor hood (2)", "freestanding", "Extractor hood", "/images/appliances/freestanding/freestanding-extractor-hood/512-2.jpg", 600, 500, 600],
  ["app-freestanding-freestanding-extractor-hood-512-3", "Freestanding extractor hood (3)", "freestanding", "Extractor hood", "/images/appliances/freestanding/freestanding-extractor-hood/512-3.jpg", 600, 500, 600],
  ["app-freestanding-freestanding-extractor-hood-512-4", "Freestanding extractor hood (4)", "freestanding", "Extractor hood", "/images/appliances/freestanding/freestanding-extractor-hood/512-4.jpg", 600, 500, 600],
  ["app-freestanding-freestanding-fridge-and-freezer-512", "Freestanding fridge/freezer", "freestanding", "Fridge & freezer", "/images/appliances/freestanding/freestanding-fridge-and-freezer/512.jpg", 600, 600, 1800],
  ["app-freestanding-freestanding-fridge-and-freezer-512-1", "Freestanding fridge/freezer (1)", "freestanding", "Fridge & freezer", "/images/appliances/freestanding/freestanding-fridge-and-freezer/512-1.jpg", 600, 600, 1800],
  ["app-freestanding-freestanding-fridge-and-freezer-512-2", "Freestanding fridge/freezer (2)", "freestanding", "Fridge & freezer", "/images/appliances/freestanding/freestanding-fridge-and-freezer/512-2.jpg", 600, 600, 1800],
  ["app-freestanding-freestanding-fridge-and-freezer-512-3", "Freestanding fridge/freezer (3)", "freestanding", "Fridge & freezer", "/images/appliances/freestanding/freestanding-fridge-and-freezer/512-3.jpg", 600, 600, 1800],
  ["app-freestanding-freestanding-fridge-and-freezer-512-4", "Freestanding fridge/freezer (4)", "freestanding", "Fridge & freezer", "/images/appliances/freestanding/freestanding-fridge-and-freezer/512-4.jpg", 600, 600, 1800],
  ["app-freestanding-freestanding-ranges-512", "Freestanding range", "freestanding", "Hob", "/images/appliances/freestanding/freestanding-ranges/512.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-ranges-512-1", "Freestanding range (1)", "freestanding", "Hob", "/images/appliances/freestanding/freestanding-ranges/512-1.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-ranges-512-2", "Freestanding range (2)", "freestanding", "Hob", "/images/appliances/freestanding/freestanding-ranges/512-2.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-ranges-512-3", "Freestanding range (3)", "freestanding", "Hob", "/images/appliances/freestanding/freestanding-ranges/512-3.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-ranges-512-4", "Freestanding range (4)", "freestanding", "Hob", "/images/appliances/freestanding/freestanding-ranges/512-4.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-use-your-own-512", "Freestanding appliance", "freestanding", "Use your own", "/images/appliances/freestanding/freestanding-use-your-own/512.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-use-your-own-512-1", "Freestanding appliance (1)", "freestanding", "Use your own", "/images/appliances/freestanding/freestanding-use-your-own/512-1.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-use-your-own-512-2", "Freestanding appliance (2)", "freestanding", "Use your own", "/images/appliances/freestanding/freestanding-use-your-own/512-2.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-use-your-own-512-3", "Freestanding appliance (3)", "freestanding", "Use your own", "/images/appliances/freestanding/freestanding-use-your-own/512-3.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-use-your-own-512-4", "Freestanding appliance (4)", "freestanding", "Use your own", "/images/appliances/freestanding/freestanding-use-your-own/512-4.jpg", 600, 600, 900],
  ["app-freestanding-freestanding-use-your-own-256", "Freestanding appliance (compact)", "freestanding", "Use your own", "/images/appliances/freestanding/freestanding-use-your-own/256.jpg", 600, 600, 900],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512", "Integrated cooktop", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-1", "Integrated cooktop (1)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-1.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-2", "Integrated cooktop (2)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-2.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-3", "Integrated cooktop (3)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-3.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-4", "Integrated cooktop (4)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-4.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-5", "Integrated cooktop (5)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-5.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-6", "Integrated cooktop (6)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-6.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-7", "Integrated cooktop (7)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-7.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-8", "Integrated cooktop (8)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-8.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-9", "Integrated cooktop (9)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-9.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-256", "Integrated cooktop (compact)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/256.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-256-v2", "Integrated cooktop (v2)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/256-v2.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-1-v2", "Integrated cooktop (1-v2)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-1-v2.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-2-v2", "Integrated cooktop (2-v2)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-2-v2.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-3-v2", "Integrated cooktop (3-v2)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-3-v2.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-cooktop-512-v2", "Integrated cooktop (v2)", "integrated", "Hob", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-cooktop/512-v2.jpg", 600, 520, 60],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512", "Integrated dishwasher", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-1", "Integrated dishwasher (1)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-1.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-2", "Integrated dishwasher (2)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-2.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-3", "Integrated dishwasher (3)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-3.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-4", "Integrated dishwasher (4)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-4.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-1-v2", "Integrated dishwasher (1-v2)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-1-v2.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-2-v2", "Integrated dishwasher (2-v2)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-2-v2.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-3-v2", "Integrated dishwasher (3-v2)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-3-v2.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-4-v2", "Integrated dishwasher (4-v2)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-4-v2.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-dishwasher-512-v2", "Integrated dishwasher (v2)", "integrated", "Dishwasher", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512-v2.jpg", 600, 600, 820],
  ["app-integrated-in-cabinet-integrated-in-cabinet-extractor-hood-512", "Integrated extractor hood", "integrated", "Extractor hood", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-extractor-hood/512.jpg", 600, 350, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-extractor-hood-512-1", "Integrated extractor hood (1)", "integrated", "Extractor hood", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-extractor-hood/512-1.jpg", 600, 350, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-extractor-hood-512-2", "Integrated extractor hood (2)", "integrated", "Extractor hood", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-extractor-hood/512-2.jpg", 600, 350, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-extractor-hood-512-3", "Integrated extractor hood (3)", "integrated", "Extractor hood", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-extractor-hood/512-3.jpg", 600, 350, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-integrated-fan-512", "Integrated fan", "integrated", "Extractor hood", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-integrated-fan/512.jpg", 600, 350, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-microwave-oven-512", "Integrated microwave oven", "integrated", "Microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-microwave-oven/512.jpg", 600, 400, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-microwave-oven-512-1", "Integrated microwave oven (1)", "integrated", "Microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-microwave-oven/512-1.jpg", 600, 400, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-microwave-oven-512-2", "Integrated microwave oven (2)", "integrated", "Microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-microwave-oven/512-2.jpg", 600, 400, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-microwave-oven-512-3", "Integrated microwave oven (3)", "integrated", "Microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-microwave-oven/512-3.jpg", 600, 400, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-microwave-oven-256", "Integrated microwave oven (compact)", "integrated", "Microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-microwave-oven/256.jpg", 600, 400, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-microwave-oven-512-1-v2", "Integrated microwave oven (1-v2)", "integrated", "Microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-microwave-oven/512-1-v2.jpg", 600, 400, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-microwave-oven-512-2-v2", "Integrated microwave oven (2-v2)", "integrated", "Microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-microwave-oven/512-2-v2.jpg", 600, 400, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-microwave-oven-512-v2", "Integrated microwave oven (v2)", "integrated", "Microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-microwave-oven/512-v2.jpg", 600, 400, 400],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-512", "Integrated oven", "integrated", "Oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/512.jpg", 600, 550, 600],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-512-1", "Integrated oven (1)", "integrated", "Oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/512-1.jpg", 600, 550, 600],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-512-2", "Integrated oven (2)", "integrated", "Oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/512-2.jpg", 600, 550, 600],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-512-3", "Integrated oven (3)", "integrated", "Oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/512-3.jpg", 600, 550, 600],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-256", "Integrated oven (compact)", "integrated", "Oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/256.jpg", 600, 550, 600],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-512-1-v2", "Integrated oven (1-v2)", "integrated", "Oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/512-1-v2.jpg", 600, 550, 600],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-512-2-v2", "Integrated oven (2-v2)", "integrated", "Oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/512-2-v2.jpg", 600, 550, 600],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-512-v2", "Integrated oven (v2)", "integrated", "Oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/512-v2.jpg", 600, 550, 600],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-and-microwave-oven-512", "Integrated oven & microwave", "integrated", "Oven & microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven-and-microwave-oven/512.jpg", 600, 550, 1200],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-and-microwave-oven-512-1", "Integrated oven & microwave (1)", "integrated", "Oven & microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven-and-microwave-oven/512-1.jpg", 600, 550, 1200],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-and-microwave-oven-512-2", "Integrated oven & microwave (2)", "integrated", "Oven & microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven-and-microwave-oven/512-2.jpg", 600, 550, 1200],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-and-microwave-oven-512-3", "Integrated oven & microwave (3)", "integrated", "Oven & microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven-and-microwave-oven/512-3.jpg", 600, 550, 1200],
  ["app-integrated-in-cabinet-integrated-in-cabinet-oven-and-microwave-oven-256", "Integrated oven & microwave (compact)", "integrated", "Oven & microwave oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven-and-microwave-oven/256.jpg", 600, 550, 1200],
  ["app-integrated-fridge", "Integrated fridge & freezer", "integrated", "Fridge & freezer", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512.jpg", 600, 600, 1800],
  ["app-integrated-compact-oven", "Integrated compact oven", "integrated", "Compact oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven/512.jpg", 600, 550, 600],
  ["app-integrated-combi", "Integrated combi oven", "integrated", "Combi oven", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-oven-and-microwave-oven/512.jpg", 600, 550, 1200],
  ["app-integrated-washer", "Integrated washing machine", "integrated", "Washing machine", "/images/appliances/integrated-in-cabinet/integrated-in-cabinet-dishwasher/512.jpg", 600, 600, 820],
  ["app-freestanding-wine", "Freestanding wine cooler", "freestanding", "Wine coolers", "/images/appliances/freestanding/freestanding-fridge-and-freezer/512.jpg", 600, 600, 900],
  ["app-freestanding-multi", "Freestanding multicooker", "freestanding", "Multicooker", "/images/appliances/freestanding/freestanding-use-your-own/512.jpg", 600, 600, 900],
  ["app-freestanding-microwave", "Freestanding microwave oven", "freestanding", "Microwave oven", "/images/appliances/freestanding/freestanding-use-your-own/512.jpg", 600, 600, 500],

]

export const APPLIANCE_PRODUCTS: ApplianceProduct[] = S.map(([id, name, category, subcategory, image, widthMm, depthMm, heightMm]) => ({
  id, name, category, subcategory, image,
  sizeLabel: `${widthMm / 10}\u00d7${depthMm / 10}\u00d7${heightMm / 10} cm`,
  widthMm, depthMm, heightMm,
}))
