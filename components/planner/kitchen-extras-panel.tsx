"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import { Check, Maximize2, Minimize2, Plus, Search, SlidersHorizontal, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { usePlannerStore } from "@/lib/planner-store"
import { getPlacementForItem } from "@/lib/placement"
import {
  KITCHEN_EXTRAS_CATEGORIES,
  KITCHEN_EXTRAS_PLACEHOLDER_IMAGE,
  KITCHEN_EXTRAS_PRODUCTS,
  type KitchenExtraProduct,
  type KitchenExtrasCategory,
} from "@/lib/kitchen-extras-catalog"

interface KitchenExtrasPanelProps {
  onClose: () => void
  initialCategory?: KitchenExtrasCategory
  initialSubcategory?: string | null
}

interface KitchenExtraCardProps {
  product: KitchenExtraProduct
  selected: boolean
  onAdd: (product: KitchenExtraProduct) => void
}

function KitchenExtraCard({ product, selected, onAdd }: KitchenExtraCardProps) {
  const [imageFailed, setImageFailed] = useState(false)

  const handleDragStart = (event: React.DragEvent<HTMLButtonElement>) => {
    event.dataTransfer.setData("itemType", product.name)
    event.dataTransfer.setData("itemWidth", String(product.widthMm))
    event.dataTransfer.setData("itemHeight", String(product.depthMm))
    event.dataTransfer.setData("itemRef", product.id)
    event.dataTransfer.effectAllowed = "copy"
  }

  return (
    <button
      type="button"
      draggable
      onDragStart={handleDragStart}
      onClick={() => onAdd(product)}
      aria-pressed={selected}
      aria-label={`Add ${product.name} to your kitchen`}
      className={`group flex w-full cursor-grab items-start gap-4 rounded-md border p-2 text-left transition-colors active:cursor-grabbing sm:py-4 ${
        selected
          ? "border-[#0058a3] bg-[#eef5fc]"
          : "border-transparent hover:border-[#111] hover:bg-white"
      }`}
    >
      <div className="relative h-28 w-28 shrink-0 overflow-hidden bg-white sm:h-36 sm:w-36">
        <Image
          src={imageFailed ? KITCHEN_EXTRAS_PLACEHOLDER_IMAGE : product.image}
          alt={product.name}
          fill
          sizes="144px"
          loading="lazy"
          onError={() => setImageFailed(true)}
          className="object-contain"
        />
      </div>

      <div className="min-w-0 flex-1 pt-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold leading-tight text-[#111]">{product.name}</p>
          <span
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0058a3] transition-colors ${
              selected
                ? "bg-[#0058a3] text-white"
                : "bg-white text-[#0058a3] group-hover:bg-[#0058a3] group-hover:text-white"
            }`}
            aria-hidden="true"
          >
            {selected ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </div>
        <p className="mt-1 text-[13px] leading-snug text-[#484848]">{product.subcategory}</p>
        <p className="mt-2 text-[12px] text-[#484848]">{product.sizeLabel}</p>
        {product.price && <p className="mt-2 text-sm font-bold text-[#111]">{product.price}</p>}
      </div>
    </button>
  )
}

export function KitchenExtrasPanel({
  onClose,
  initialCategory = "extras",
  initialSubcategory = null,
}: KitchenExtrasPanelProps) {
  const { room, placedItems, addPlacedItem, setSelectedItemId } = usePlannerStore()
  const category = initialCategory
  const [subcategory, setSubcategory] = useState<string | null>(initialSubcategory)
  const [query, setQuery] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  const activeCategory =
    KITCHEN_EXTRAS_CATEGORIES.find((item) => item.id === category) ?? KITCHEN_EXTRAS_CATEGORIES[0]

  const categoryProducts = useMemo(
    () => KITCHEN_EXTRAS_PRODUCTS.filter((product) => product.category === category),
    [category],
  )

  const filteredProducts = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return categoryProducts.filter((product) => {
      if (subcategory && product.subcategory !== subcategory) return false
      if (!needle) return true
      return (
        product.name.toLowerCase().includes(needle) ||
        product.subcategory.toLowerCase().includes(needle) ||
        product.sizeLabel.toLowerCase().includes(needle)
      )
    })
  }, [categoryProducts, subcategory, query])

  const handleAdd = (product: KitchenExtraProduct) => {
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
    setSelectedId(product.id)
  }

  return (
    <div
      role="dialog"
      aria-label="Add a kitchen extra"
      className={`fixed bottom-0 left-0 top-[160px] z-40 flex max-w-full flex-col border-r border-[#dfdfdf] bg-white shadow-[4px_0_12px_rgba(0,0,0,0.12)] transition-[width] duration-150 ${
        expanded ? "w-full sm:w-[720px]" : "w-full sm:w-[420px]"
      }`}
    >
      {/* Header */}
      <div className="px-5 pt-5">
        <div className="flex items-start justify-between">
          <h2 className="text-[19px] font-bold text-[#111]">Add an item</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              className="rounded p-1.5 text-gray-600 transition-colors hover:bg-gray-100"
              aria-label={expanded ? "Collapse panel" : "Expand panel"}
              title={expanded ? "Collapse panel" : "Expand panel"}
            >
              {expanded ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1.5 text-gray-600 transition-colors hover:bg-gray-100"
              aria-label="Close kitchen extras panel"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Breadcrumb */}
        <p className="mt-1.5 text-[12px] leading-5 text-[#484848]">
          <span>Kitchen extras</span>
          <span className="px-1.5 text-[#767676]">/</span>
          <button
            type="button"
            onClick={() => setSubcategory(null)}
            className={subcategory ? "underline underline-offset-2 hover:text-[#0058a3]" : ""}
          >
            {activeCategory.label}
          </button>
          {subcategory && (
            <>
              <span className="px-1.5 text-[#767676]">/</span>
              <span>{subcategory}</span>
            </>
          )}
        </p>

        {/* Search with attached search button */}
        <div className="mt-4 flex">
          <Input
            type="text"
            placeholder="Search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-10 flex-1 rounded-l-md rounded-r-none border-r-0 border-[#b5b5b5] bg-white pl-4 text-sm shadow-none focus-visible:ring-1 focus-visible:ring-[#0058a3]"
            aria-label="Search kitchen extras"
          />
          <button
            type="button"
            className="flex h-10 w-12 shrink-0 items-center justify-center rounded-r-md border border-[#b5b5b5] bg-[#f5f5f5] text-[#111] transition-colors hover:bg-[#e9e9e9]"
            aria-label="Search"
            title="Search"
          >
            <Search className="h-5 w-5" />
          </button>
        </div>

        {/* Count + filters */}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[13px] text-[#484848]">
            {filteredProducts.length} product{filteredProducts.length === 1 ? "" : "s"}
          </span>
          <button
            type="button"
            className="flex items-center gap-2 rounded-sm border border-[#dfdfdf] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0058a3] transition-colors hover:border-[#0058a3]"
            title="All filters"
            aria-label="All filters, 0 active"
          >
            All filters
            <SlidersHorizontal className="h-4 w-4" />
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0058a3] px-1 text-[10px] font-bold text-white">
              0
            </span>
          </button>
        </div>
      </div>

      {/* Product cards */}
      <div className="mt-2 flex-1 overflow-y-auto px-5 pb-6">
        {filteredProducts.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-16 text-center">
            <p className="text-sm font-semibold text-[#111]">
              {query ? "No kitchen extras found" : "No products here yet"}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {query ? "Try a different search or category." : "This category will be stocked soon — try another one."}
            </p>
          </div>
        ) : (
          <div className={`grid grid-cols-1 gap-2 ${expanded ? "sm:grid-cols-2" : ""}`}>
            {filteredProducts.map((product) => (
              <KitchenExtraCard
                key={product.id}
                product={product}
                selected={selectedId === product.id}
                onAdd={handleAdd}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
