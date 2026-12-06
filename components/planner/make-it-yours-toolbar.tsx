"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { CabinetsPanel } from "@/components/planner/cabinets-panel"
import { DiningPanel } from "@/components/planner/dining-panel"
import { KitchenExtrasPanel } from "@/components/planner/kitchen-extras-panel"
import { DesignCheckPanel } from "@/components/planner/design-check-panel"
import { AnnotationsPanel } from "@/components/planner/annotations-panel"
import { PhotoStudioPanel } from "@/components/planner/photo-studio-panel"
import { usePlannerStore } from "@/lib/planner-store"
import type { CabinetCategory } from "@/lib/cabinet-catalog"
import type { DiningCategory } from "@/lib/dining-catalog"
import type { KitchenExtrasCategory } from "@/lib/kitchen-extras-catalog"
import {
    Info
} from 'lucide-react'

export function MakeItYoursToolbar() {
    const router = useRouter()
    const setShowPhotoStudio = usePlannerStore((state) => state.setShowPhotoStudio)
    const setShowAnnotations = usePlannerStore((state) => state.setShowAnnotations)
    const setShowDesignCheck = usePlannerStore((state) => state.setShowDesignCheck)
    const [showCabinetsMenu, setShowCabinetsMenu] = useState(false)
    const [showCabinetsPanel, setShowCabinetsPanel] = useState(false)
    const [cabinetFilter, setCabinetFilter] = useState<{ category: CabinetCategory; subcategory: string } | null>(null)
    const [showDiningMenu, setShowDiningMenu] = useState(false)
    const [showDiningPanel, setShowDiningPanel] = useState(false)
    const [diningFilter, setDiningFilter] = useState<{ category: DiningCategory; subcategory: string } | null>(null)
    const [showAppliancesMenu, setShowAppliancesMenu] = useState(false)
    const [showKitchenExtrasMenu, setShowKitchenExtrasMenu] = useState(false)
    const [showKitchenExtrasPanel, setShowKitchenExtrasPanel] = useState(false)
    const [kitchenExtrasFilter, setKitchenExtrasFilter] = useState<{ category: KitchenExtrasCategory; subcategory: string } | null>(null)

    const CABINET_CATEGORIES: Array<{ id: CabinetCategory; title: string; items: string[] }> = [
        {
            id: "base",
            title: "Base cabinets",
            items: [
                "For corner",
                "For sink",
                "For cooktop",
                "For cooktop & oven",
                "For dishwasher",
                "For recycling/waste",
                "With door",
                "With drawers",
                "With door & drawer",
                "With glass doors",
                "With pull-out",
                "With wire basket",
                "Open cabinets",
                "Other",
                "Filler pieces & cover panels"
            ]
        },
        {
            id: "wall",
            title: "Wall cabinets",
            items: [
                "For corner",
                "With door",
                "With glass doors",
                "Horizontal cabinets",
                "With drawers",
                "For extractor hood",
                "For over the range microwave",
                "For integrated fan",
                "Refrigerator cabinets",
                "Open cabinets",
                "Other",
                "Filler pieces & cover panels"
            ]
        },
        {
            id: "high",
            title: "High cabinets",
            items: [
                "For oven",
                "For microwave oven",
                "For oven & microwave oven",
                "With door & drawer",
                "With door",
                "With glass doors",
                "With wire basket",
                "With cleaning interior",
                "For fridge & freezer",
                "High cabinets with pullout",
                "Filler pieces & cover panels"
            ]
        }
    ]

    const openCabinetCategory = (category: CabinetCategory, subcategory: string) => {
        setCabinetFilter({ category, subcategory })
        setShowCabinetsPanel(true)
        setShowCabinetsMenu(false)
        setShowDiningPanel(false)
        setShowKitchenExtrasPanel(false)
    }

    const openDiningCategory = (category: DiningCategory, subcategory: string) => {
        setDiningFilter({ category, subcategory })
        setShowDiningPanel(true)
        setShowDiningMenu(false)
        setShowCabinetsPanel(false)
        setShowKitchenExtrasPanel(false)
    }

    const openKitchenExtrasCategory = (category: KitchenExtrasCategory, subcategory: string) => {
        setKitchenExtrasFilter({ category, subcategory })
        setShowKitchenExtrasPanel(true)
        setShowKitchenExtrasMenu(false)
        setShowCabinetsPanel(false)
        setShowDiningPanel(false)
    }

    const APPLIANCE_CATEGORIES = [
        {
            title: "Integrated in cabinet",
            items: [
                "Fridge & freezer",
                "Hob",
                "Oven",
                "Hob & oven",
                "Microwave oven",
                "Combi oven",
                "Oven & microwave oven",
                "Oven & combi oven",
                "Microwave / combi oven",
                "Microwave / combi / steam oven",
                "Extractor hood",
                "Dishwasher",
                "Washing machine"
            ]
        },
        {
            title: "Freestanding",
            items: [
                "Fridge & freezer",
                "Hob",
                "Extractor hood",
                "Microwave oven",
                "Use your own",
                "Wine coolers"
            ]
        }
    ]

    const KITCHEN_EXTRAS_CATEGORIES: Array<{ id: KitchenExtrasCategory; title: string; items: string[] }> = [
        {
            id: "extras",
            title: "Extras",
            items: [
                "Trolleys",
                "Solitaire kitchen islands",
                "Wall shelves",
                "Step stools & ladders",
                "Kitchen accessories",
                "Freestanding Waste Sorting"
            ]
        },
        {
            id: "wall-organisers",
            title: "Wall organisers",
            items: [
                "KUNGSFORS series",
                "HULTARP series"
            ]
        },
        {
            id: "complementary",
            title: "Complementary items",
            items: [
                "Interior organizers",
                "Kitchen installation",
                "Smart lighting"
            ]
        }
    ]

    const DINING_CATEGORIES: Array<{ id: DiningCategory; title: string; items: string[] }> = [
        {
            id: "tables",
            title: "Tables",
            items: [
                "Up to 2 seats",
                "Up to 4 seats",
                "Up to 6 seats",
                "Up to 8 seats",
                "Wall mounted"
            ]
        },
        {
            id: "chairs",
            title: "Dining chairs",
            items: [
                "Upholstered",
                "Non-upholstered",
                "Foldable",
                "Stackable",
                "Children's"
            ]
        },
        {
            id: "bar",
            title: "Bar furniture",
            items: [
                "Bar tables",
                "Bar stools",
                "Foldable bar stools",
                "Height adjustable stools"
            ]
        },
        {
            id: "stools-benches",
            title: "Stools & Benches",
            items: [
                "Stools",
                "Benches",
                "Step stools & ladders"
            ]
        }
    ]

    return (
        <div className="relative flex h-24 min-w-0 max-w-full items-center justify-between overflow-visible border-b border-[#dfdfdf] bg-white pl-0 pr-4">

            {/* LEFT SIDE */}
            <div className="flex h-full min-w-0 flex-shrink-0 items-center pl-4">

                {/* Group 1: Cabinets & Appliances */}
                <div className="flex items-center gap-1">
                    <div className="relative">
                        <Button variant="ghost"
                            className="group flex flex-col items-center justify-center gap-2 h-auto py-2 px-2 hover:bg-transparent rounded-none"
                            onClick={() => {
                                setShowCabinetsMenu(!showCabinetsMenu)
                                setShowCabinetsPanel(false)
                                setShowAppliancesMenu(false)
                                setShowKitchenExtrasMenu(false)
                                setShowKitchenExtrasPanel(false)
                                setShowDiningMenu(false)
                                setShowDiningPanel(false)
                            }}
                        >
                            <div className={`border ${showCabinetsMenu || showCabinetsPanel ? 'border-[#0058a3] bg-[#0058a3]/5' : 'border-[#dfdfdf]'} p-3 rounded-sm w-14 h-14 flex items-center justify-center hover:border-[#0058a3] hover:bg-[#0058a3]/5`}>
                                <Image
                                    src="/icons/cabinets.svg"
                                    alt="Cabinets"
                                    width={32}
                                    height={32}
                                    className="h-8 w-8"
                                />
                            </div>
                            <span className={`text-[15px] font-medium ${showCabinetsMenu || showCabinetsPanel ? 'text-[#0058a3]' : 'group-hover:text-[#0058a3]'}`}>Cabinets</span>
                        </Button>

                        {/* CABINETS DROPDOWN MENU */}
                        {showCabinetsMenu && (
                            <div className="absolute top-full left-0 mt-2 w-[800px] bg-white shadow-[0_4px_12px_rgba(0,0,0,0.15)] border border-gray-100 rounded z-50 p-6 animate-in fade-in zoom-in-95 duration-100">
                                {/* Tiny arrow pointing up */}
                                <div className="absolute -top-1.5 left-8 w-3 h-3 bg-white border-t border-l border-gray-100 rotate-45"></div>

                                <div className="grid grid-cols-3 gap-8">
                                    {CABINET_CATEGORIES.map((category) => (
                                        <div key={category.id} className="flex flex-col">
                                            <h3 className="font-bold text-[15px] mb-4 text-gray-900 pb-2 border-b border-gray-100">
                                                {category.title}
                                            </h3>
                                            <div className="flex flex-col gap-2">
                                                {category.items.map((item) => (
                                                    <button
                                                        key={item}
                                                        onClick={() => openCabinetCategory(category.id, item)}
                                                        className="text-left text-[13px] text-gray-700 hover:text-[#0058a3] hover:underline py-0.5"
                                                    >
                                                        {item}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="relative">
                        <Button variant="ghost"
                            className="group flex flex-col items-center justify-center gap-2 h-auto py-2 px-2 hover:bg-transparent rounded-none"
                            onClick={() => {
                                setShowAppliancesMenu(!showAppliancesMenu)
                                setShowCabinetsMenu(false)
                                setShowCabinetsPanel(false)
                                setShowKitchenExtrasMenu(false)
                                setShowKitchenExtrasPanel(false)
                                setShowDiningMenu(false)
                                setShowDiningPanel(false)
                            }}
                        >
                            <div className={`border ${showAppliancesMenu ? 'border-[#0058a3] bg-[#0058a3]/5' : 'border-[#dfdfdf]'} p-3 rounded-sm w-14 h-14 flex items-center justify-center hover:border-[#0058a3] hover:bg-[#0058a3]/5`}>
                                <Image
                                    src="/icons/appliances.png"
                                    alt="Appliances"
                                    width={32}
                                    height={32}
                                    className="h-8 w-8"
                                />
                            </div>
                            <span className={`text-[15px] font-medium ${showAppliancesMenu ? 'text-[#0058a3]' : 'group-hover:text-[#0058a3]'}`}>Appliances</span>
                        </Button>

                        {/* APPLIANCES DROPDOWN MENU */}
                        {showAppliancesMenu && (
                            <div className="absolute top-full left-[50px] mt-2 w-[500px] bg-white shadow-[0_4px_12px_rgba(0,0,0,0.15)] border border-gray-100 rounded z-50 p-6 animate-in fade-in zoom-in-95 duration-100">
                                {/* Tiny arrow pointing up */}
                                <div className="absolute -top-1.5 left-8 w-3 h-3 bg-white border-t border-l border-gray-100 rotate-45"></div>

                                <div className="grid grid-cols-2 gap-8">
                                    {APPLIANCE_CATEGORIES.map((category, index) => (
                                        <div key={index} className="flex flex-col">
                                            <h3 className="font-bold text-[15px] mb-4 text-gray-900 pb-2 border-b border-gray-100">
                                                {category.title}
                                            </h3>
                                            <div className="flex flex-col gap-2">
                                                {category.items.map((item, itemIndex) => (
                                                    <button
                                                        key={itemIndex}
                                                        className="text-left text-[13px] text-gray-700 hover:text-[#0058a3] hover:underline py-0.5"
                                                    >
                                                        {item}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Separator */}
                <div className="h-16 w-px bg-[#dfdfdf] mx-4" />

                {/* Group 2: Dining & Kitchen extras */}
                <div className="flex items-center gap-1">
                    <div className="relative">
                        <Button variant="ghost"
                            className="group flex flex-col items-center justify-center gap-2 h-auto py-2 px-2 hover:bg-transparent rounded-none"
                            onClick={() => {
                                setShowDiningMenu(!showDiningMenu)
                                setShowCabinetsMenu(false)
                                setShowCabinetsPanel(false)
                                setShowAppliancesMenu(false)
                                setShowKitchenExtrasMenu(false)
                                setShowKitchenExtrasPanel(false)
                                setShowDiningPanel(false)
                            }}
                        >
                            <div className={`border ${showDiningMenu || showDiningPanel ? 'border-[#0058a3] bg-[#0058a3]/5' : 'border-[#dfdfdf]'} p-3 rounded-sm w-14 h-14 flex items-center justify-center hover:border-[#0058a3] hover:bg-[#0058a3]/5`}>
                                <Image
                                    src="/icons/dining.svg"
                                    alt="Dining"
                                    width={32}
                                    height={32}
                                    className="h-8 w-8"
                                />
                            </div>
                            <span className={`text-[15px] font-medium ${showDiningMenu || showDiningPanel ? 'text-[#0058a3]' : 'group-hover:text-[#0058a3]'}`}>Dining</span>
                        </Button>

                        {/* DINING DROPDOWN MENU */}
                        {showDiningMenu && (
                            <div className="absolute top-full left-0 mt-2 w-[800px] bg-white shadow-[0_4px_12px_rgba(0,0,0,0.15)] border border-gray-100 rounded z-50 p-6 animate-in fade-in zoom-in-95 duration-100">
                                {/* Tiny arrow pointing up */}
                                <div className="absolute -top-1.5 left-8 w-3 h-3 bg-white border-t border-l border-gray-100 rotate-45"></div>

                                <div className="grid grid-cols-4 gap-8">
                                    {DINING_CATEGORIES.map((category) => (
                                        <div key={category.id} className="flex flex-col">
                                            <h3 className="font-bold text-[15px] mb-4 text-gray-900 pb-2 border-b border-gray-100">
                                                {category.title}
                                            </h3>
                                            <div className="flex flex-col gap-2">
                                                {category.items.map((item) => (
                                                    <button
                                                        key={item}
                                                        onClick={() => openDiningCategory(category.id, item)}
                                                        className="text-left text-[13px] text-gray-700 hover:text-[#0058a3] hover:underline py-0.5"
                                                    >
                                                        {item}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="relative">
                        <Button variant="ghost"
                            className="group flex flex-col items-center justify-center gap-2 h-auto py-2 px-2 hover:bg-transparent rounded-none"
                            onClick={() => {
                                setShowKitchenExtrasMenu(!showKitchenExtrasMenu)
                                setShowKitchenExtrasPanel(false)
                                setShowCabinetsMenu(false)
                                setShowCabinetsPanel(false)
                                setShowAppliancesMenu(false)
                                setShowDiningMenu(false)
                                setShowDiningPanel(false)
                            }}
                        >
                            <div className={`border ${showKitchenExtrasMenu || showKitchenExtrasPanel ? 'border-[#0058a3] bg-[#0058a3]/5' : 'border-[#dfdfdf]'} p-3 rounded-sm w-14 h-14 flex items-center justify-center hover:border-[#0058a3] hover:bg-[#0058a3]/5`}>
                                <Image
                                    src="/icons/kitchen-extras.svg"
                                    alt="Kitchen extras"
                                    width={32}
                                    height={32}
                                    className="h-8 w-8"
                                />
                            </div>
                            <span className={`text-[15px] font-medium ${showKitchenExtrasMenu || showKitchenExtrasPanel ? 'text-[#0058a3]' : 'group-hover:text-[#0058a3]'}`}>Kitchen extras</span>
                        </Button>

                        {/* KITCHEN EXTRAS DROPDOWN MENU */}
                        {showKitchenExtrasMenu && (
                            <div className="absolute top-full left-[50px] -translate-x-1/2 mt-2 w-[700px] bg-white shadow-[0_4px_12px_rgba(0,0,0,0.15)] border border-gray-100 rounded z-50 p-6 animate-in fade-in zoom-in-95 duration-100">
                                {/* Tiny arrow pointing up - slightly adjusted position */}
                                <div className="absolute -top-1.5 left-1/2 w-3 h-3 bg-white border-t border-l border-gray-100 rotate-45"></div>

                                <div className="grid grid-cols-3 gap-8">
                                    {KITCHEN_EXTRAS_CATEGORIES.map((category) => (
                                        <div key={category.id} className="flex flex-col">
                                            <h3 className="font-bold text-[15px] mb-4 text-gray-900 pb-2 border-b border-gray-100">
                                                {category.title}
                                            </h3>
                                            <div className="flex flex-col gap-2">
                                                {category.items.map((item) => (
                                                    <button
                                                        key={item}
                                                        onClick={() => openKitchenExtrasCategory(category.id, item)}
                                                        className="text-left text-[13px] text-gray-700 hover:text-[#0058a3] hover:underline py-0.5"
                                                    >
                                                        {item}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Separator */}
                <div className="h-16 w-px bg-[#dfdfdf] mx-4" />

                {/* Group 3: Search */}
                <div className="flex items-center gap-1">
                    <Button variant="ghost"
                        className="group flex flex-col items-center justify-center gap-2 h-auto py-2 px-2 hover:bg-transparent rounded-none"
                    >
                        <div className="border border-[#dfdfdf] p-3 rounded-sm w-14 h-14 flex items-center justify-center hover:border-[#0058a3] hover:bg-[#0058a3]/5">
                            <Image
                                src="/icons/search-outline-svgrepo-com.svg"
                                alt="Search"
                                width={32}
                                height={32}
                                className="h-8 w-8"
                            />
                        </div>
                        <span className="text-[15px] font-medium group-hover:text-[#0058a3]">Search</span>
                    </Button>
                </div>

                {/* Separator */}
                <div className="h-16 w-px bg-[#dfdfdf] mx-4" />

                {/* Group 4: Photo studio, Annotations, Design review */}
                <div className="flex items-center gap-1">
                    <Button variant="ghost"
                        className="group flex flex-col items-center justify-center gap-2 h-auto py-2 px-2 hover:bg-transparent rounded-none"
                        onClick={() => {
                            setShowPhotoStudio(true)
                            setShowAnnotations(false)
                            setShowDesignCheck(false)
                        }}
                    >
                        <div className="border border-[#dfdfdf] p-3 rounded-sm w-14 h-14 flex items-center justify-center hover:border-[#0058a3] hover:bg-[#0058a3]/5">
                            <Image
                                src="/icons/camera.svg"
                                alt="Photo studio"
                                width={32}
                                height={32}
                                className="h-8 w-8"
                            />
                        </div>
                        <span className="text-[15px] font-medium group-hover:text-[#0058a3]">Photo studio</span>
                    </Button>

                    <Button variant="ghost"
                        className="group flex flex-col items-center justify-center gap-2 h-auto py-2 px-2 hover:bg-transparent rounded-none"
                        onClick={() => {
                            setShowAnnotations(true)
                            setShowPhotoStudio(false)
                            setShowDesignCheck(false)
                        }}
                    >
                        <div className="border border-[#dfdfdf] p-3 rounded-sm w-14 h-14 flex items-center justify-center hover:border-[#0058a3] hover:bg-[#0058a3]/5">
                            <Image
                                src="/icons/gallery.svg"
                                alt="Annotations"
                                width={32}
                                height={32}
                                className="h-8 w-8"
                            />
                        </div>
                        <span className="text-[15px] font-medium group-hover:text-[#0058a3]">Annotations</span>
                    </Button>

                    <Button variant="ghost"
                        className="group flex flex-col items-center justify-center gap-2 h-auto py-2 px-2 hover:bg-transparent rounded-none"
                        onClick={() => {
                            setShowDesignCheck(true)
                            setShowPhotoStudio(false)
                            setShowAnnotations(false)
                        }}
                    >
                        <div className="border border-[#dfdfdf] p-3 rounded-sm w-14 h-14 flex items-center justify-center hover:border-[#0058a3] hover:bg-[#0058a3]/5">
                            <Info className="h-8 w-8 text-[#484848]" />
                        </div>
                        <span className="text-[15px] font-medium group-hover:text-[#0058a3]">Design review</span>
                    </Button>
                </div>

            </div>

            {/* RIGHT SIDE */}
            <div className="flex items-center gap-8 pr-4">
                <div className="flex flex-col items-end">
                    <span className="text-sm">My Wasa kitchen</span>
                    <div className="flex items-center gap-2">
                        <span className="text-lg font-bold">€0.00</span>
                        <Info className="h-4 w-4 cursor-pointer" />
                    </div>
                </div>

                <Button
                    onClick={() => router.push("/checkout")}
                    className="bg-[#0058a3] hover:bg-[#004f93] text-white px-8 h-10 rounded-full font-bold text-sm cursor-pointer"
                >
                    Continue
                </Button>
            </div>

            {showCabinetsPanel && cabinetFilter && (
                <CabinetsPanel
                    key={`${cabinetFilter.category}-${cabinetFilter.subcategory}`}
                    initialCategory={cabinetFilter.category}
                    initialSubcategory={cabinetFilter.subcategory}
                    onClose={() => {
                        setShowCabinetsPanel(false)
                        setCabinetFilter(null)
                    }}
                />
            )}

            {showDiningPanel && diningFilter && (
                <DiningPanel
                    key={`${diningFilter.category}-${diningFilter.subcategory}`}
                    initialCategory={diningFilter.category}
                    initialSubcategory={diningFilter.subcategory}
                    onClose={() => {
                        setShowDiningPanel(false)
                        setDiningFilter(null)
                    }}
                />
            )}

            {showKitchenExtrasPanel && kitchenExtrasFilter && (
                <KitchenExtrasPanel
                    key={`${kitchenExtrasFilter.category}-${kitchenExtrasFilter.subcategory}`}
                    initialCategory={kitchenExtrasFilter.category}
                    initialSubcategory={kitchenExtrasFilter.subcategory}
                    onClose={() => {
                        setShowKitchenExtrasPanel(false)
                        setKitchenExtrasFilter(null)
                    }}
                />
            )}

            <PhotoStudioPanel />
            <AnnotationsPanel />
            <DesignCheckPanel />
        </div>
    )
}
