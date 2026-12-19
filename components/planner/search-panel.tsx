"use client"

import type React from "react"
import { useMemo, useState } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { usePlannerStore } from "@/lib/planner-store"
import { getPlacementForItem } from "@/lib/placement"
import { CABINET_PRODUCTS } from "@/lib/cabinet-catalog"
import { DINING_PRODUCTS } from "@/lib/dining-catalog"
import { KITCHEN_EXTRAS_PRODUCTS } from "@/lib/kitchen-extras-catalog"
import { APPLIANCE_PRODUCTS } from "@/lib/appliance-catalog"
import { Search, X, Plus } from "lucide-react"

type SearchProduct = {
  id: string
  name: string
  category: string
  subcategory: string
  widthMm: number
  depthMm: number
  image: string
  sizeLabel: string
}

const ALL_PRODUCTS: SearchProduct[] = [
  ...CABINET_PRODUCTS.map((p) => ({ id: p.id, name: p.name, category: "Cabinets", subcategory: p.subcategory, widthMm: p.widthMm, depthMm: p.depthMm, image: p.image, sizeLabel: p.sizeLabel })),
  ...APPLIANCE_PRODUCTS.map((p) => ({ id: p.id, name: p.name, category: "Appliances", subcategory: p.subcategory, widthMm: p.widthMm, depthMm: p.depthMm, image: p.image, sizeLabel: p.sizeLabel })),
  ...DINING_PRODUCTS.map((p) => ({ id: p.id, name: p.name, category: "Dining", subcategory: p.subcategory, widthMm: p.widthMm, depthMm: p.depthMm, image: p.image, sizeLabel: p.sizeLabel })),
  ...KITCHEN_EXTRAS_PRODUCTS.map((p) => ({ id: p.id, name: p.name, category: "Kitchen extras", subcategory: p.subcategory, widthMm: p.widthMm, depthMm: p.depthMm, image: p.image, sizeLabel: p.sizeLabel })),
]

export function SearchPanel() {
  const { room, placedItems, addPlacedItem, setSelectedItemId, setShowSearchPanel } = usePlannerStore()
  const [searchQuery, setSearchQuery] = useState("")

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return ALL_PRODUCTS.filter((product) =>
      product.name.toLowerCase().includes(q) ||
      product.subcategory.toLowerCase().includes(q) ||
      product.category.toLowerCase().includes(q)
    ).slice(0, 60)
  }, [searchQuery])

  const handleAddProduct = (product: SearchProduct) => {
    const x = room ? Math.max(0, Math.round(room.width / 2 - product.widthMm / 2)) : 1000
    const y = room ? Math.max(0, Math.round(room.height / 2 - product.depthMm / 2)) : 1000
    const draft = {
      id: `item-${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: product.name,
      x,
      y,
      rotation: 0,
      width: product.widthMm,
      height: product.depthMm,
      productRef: product.id,
    }
    const newItem = room ? { ...draft, ...getPlacementForItem(room, draft, placedItems) } : draft
    addPlacedItem(newItem)
    setSelectedItemId(newItem.id)
  }

  const handleDragStart = (e: React.DragEvent, product: SearchProduct) => {
    e.dataTransfer.setData("itemType", product.name)
    e.dataTransfer.setData("itemWidth", String(product.widthMm))
    e.dataTransfer.setData("itemHeight", String(product.depthMm))
    e.dataTransfer.setData("itemRef", product.id)
    e.dataTransfer.effectAllowed = "copy"
  }

  return (
    <div className="flex w-[400px] flex-col border-r border-[#dfdfdf] bg-white h-full shadow-lg z-40 fixed top-[160px] left-0 bottom-0">
      {/* Header with Icons */}
      <div className="flex items-center justify-end p-4 pb-0 gap-2">
        <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-500" onClick={() => setShowSearchPanel(false)}>
          <X className="h-5 w-5" />
        </Button>
      </div>

      {/* Search Input Area */}
      <div className="px-5 pb-5 pt-2">
        <div className="relative">
          <Input
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-4 pr-10 h-10 rounded-full border-gray-300 focus-visible:ring-[#0058a3]"
          />
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-[#111]" />
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto px-5 pb-5">
        {!searchQuery ? (
          // Empty State (Centered Text)
          <div className="h-full flex flex-col items-center justify-center text-center -mt-20">
            <h3 className="text-[18px] font-bold text-[#111] mb-2">Search...</h3>
            <p className="text-[14px] text-gray-700">Search by product type, product name or reference.</p>
          </div>
        ) : (
          // Search Results
          <div>
            {filteredProducts.length === 0 ? (
              <div className="text-center mt-10 text-gray-500">
                No products found.
              </div>
            ) : (
                            <div className="space-y-4">
                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, product)}
                    className="group flex gap-4 p-4 border border-gray-200 rounded hover:border-[#0058a3] cursor-grab active:cursor-grabbing transition-all hover:shadow-sm bg-white"
                  >
                    <div className="relative w-24 h-24 bg-white rounded-sm shrink-0 overflow-hidden">
                      <Image src={product.image} alt={product.name} fill sizes="96px" className="object-contain" />
                    </div>
                    <div className="flex-1 flex flex-col pt-1">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="text-[11px] text-gray-500 mb-1">{product.category} / {product.subcategory}</p>
                          <h4 className="font-bold text-[#111] text-[15px] leading-tight mb-1">{product.name}</h4>
                          <p className="text-[13px] text-gray-600">{product.sizeLabel}</p>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-[#0058a3] hover:bg-[#eef5fc] -mt-1 -mr-2"
                          onClick={() => handleAddProduct(product)}
                          aria-label={`Add ${product.name}`}
                        >
                          <Plus className="h-5 w-5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
