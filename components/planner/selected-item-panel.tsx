"use client"

import Image from "next/image"
import { useMemo, useState } from "react"
import { Copy, DoorOpen, Move, Pencil, Repeat, RotateCw, Trash2, X } from "lucide-react"
import { usePlannerStore, type PlacedItem } from "@/lib/planner-store"
import { getProductByRef } from "@/lib/product-lookup"
import { resolveFreePlacement } from "@/lib/placement"
import { formatPrice, getItemPrice, getPricedProduct } from "@/lib/pricing"
import { CABINET_PRODUCTS } from "@/lib/cabinet-catalog"
import { APPLIANCE_PRODUCTS } from "@/lib/appliance-catalog"
import { DINING_PRODUCTS } from "@/lib/dining-catalog"
import { KITCHEN_EXTRAS_PRODUCTS } from "@/lib/kitchen-extras-catalog"

const ALL_PRODUCTS = [
  ...CABINET_PRODUCTS,
  ...APPLIANCE_PRODUCTS,
  ...DINING_PRODUCTS,
  ...KITCHEN_EXTRAS_PRODUCTS,
]

const ACTIONS = [
  { id: "edit", label: "Edit", icon: Pencil },
  { id: "replace", label: "Replace", icon: Repeat },
  { id: "open", label: "Open", icon: DoorOpen },
  { id: "position", label: "Position", icon: Move },
  { id: "duplicate", label: "Duplicate", icon: Copy },
  { id: "remove", label: "Remove", icon: Trash2 },
] as const

type ActionId = (typeof ACTIONS)[number]["id"]

export function SelectedItemPanel() {
  const {
    room,
    placedItems,
    selectedItemId,
    setSelectedItemId,
    updatePlacedItem,
    removePlacedItem,
    addPlacedItem,
    saveToHistory,
    requestCameraAction,
  } = usePlannerStore()

  const [activeAction, setActiveAction] = useState<ActionId | null>(null)
  const [hint, setHint] = useState<string | null>(null)

  const item = placedItems.find((i) => i.id === selectedItemId)
  const product = item?.productRef ? getProductByRef(item.productRef) : undefined
  const priced = item ? getPricedProduct(item.productRef) : undefined

  const alternatives = useMemo(() => {
    if (!product) return []
    return ALL_PRODUCTS.filter(
      (p) => p.subcategory === product.subcategory && p.id !== product.id,
    ).slice(0, 24)
  }, [product])

  if (!item || item.type === "wall-segment" || item.type === "separation-line") return null

  const handleAction = (action: ActionId) => {
    setHint(null)
    switch (action) {
      case "edit":
        setActiveAction((current) => (current === "edit" ? null : "edit"))
        break
      case "replace":
        setActiveAction((current) => (current === "replace" ? null : "replace"))
        break
      case "open":
        updatePlacedItem(item.id, { open: !item.open })
        saveToHistory()
        break
      case "position":
        requestCameraAction("focus", item.id)
        setHint("Drag the item on the floor to change its position.")
        break
      case "duplicate": {
        const draft: PlacedItem = {
          ...item,
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: item.x + 200,
          y: item.y + 200,
        }
        const copy = room
          ? { ...draft, ...resolveFreePlacement(room, draft, placedItems, draft.x, draft.y) }
          : draft
        addPlacedItem(copy)
        saveToHistory()
        setSelectedItemId(copy.id)
        break
      }
      case "remove":
        removePlacedItem(item.id)
        saveToHistory()
        setSelectedItemId(null)
        break
    }
  }

  const handleReplace = (replacement: (typeof ALL_PRODUCTS)[number]) => {
    if (!item) return
    const updated: PlacedItem = {
      ...item,
      type: replacement.name,
      productRef: replacement.id,
      width: replacement.widthMm,
      height: replacement.depthMm,
      open: false,
    }
    const position = room
      ? resolveFreePlacement(room, updated, placedItems, updated.x, updated.y)
      : { x: updated.x, y: updated.y }
    updatePlacedItem(item.id, { ...updated, ...position })
    saveToHistory()
    setActiveAction(null)
  }

  return (
    <div className="absolute left-4 top-4 z-30 w-[320px] rounded-[4px] border border-[#dfdfdf] bg-white p-4 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[14px] font-bold text-[#111]">{product?.name ?? item.type}</span>
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#767676] text-[10px] text-[#767676]">
              i
            </span>
          </div>
          <p className="mt-0.5 truncate text-[13px] text-[#484848]">
            {product?.subcategory ?? "Placed item"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSelectedItemId(null)}
          className="rounded p-1 text-[#767676] hover:bg-gray-100"
          aria-label="Close item details"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded border border-[#dfdfdf] bg-white">
          {product?.image ? (
            <Image src={product.image} alt={product.name} fill sizes="64px" className="object-contain" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-gray-400">No image</div>
          )}
        </div>
        <div className="text-[12px] text-[#484848]">
          <p>{product?.sizeLabel ?? `${Math.round(item.width)} × ${Math.round(item.height)} mm`}</p>
          <p className="mt-1 text-[#767676]">Art. no. {priced?.articleNumber ?? "—"}</p>
          <p className="mt-1 text-[13px] font-bold text-[#111]">{item ? formatPrice(getItemPrice(item)) : ""}</p>
          {priced?.energyLabel && (
            <span className="mt-1 inline-flex rounded bg-[#f5c518] px-1.5 py-0.5 text-[11px] font-bold text-[#111]">
              Energy {priced.energyLabel}
            </span>
          )}
        </div>
      </div>

      {/* Action row */}
      <div className="mt-4 grid grid-cols-6 gap-1 border-t border-[#eee] pt-3">
        {ACTIONS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => handleAction(id)}
            className={`flex flex-col items-center gap-1 rounded px-1 py-1.5 text-center transition-colors hover:bg-gray-50 ${
              activeAction === id ? "text-[#0058a3]" : "text-[#111]"
            }`}
            aria-label={label}
          >
            <Icon className="h-5 w-5" strokeWidth={1.6} />
            <span className="text-[10px] leading-tight">{label}</span>
          </button>
        ))}
      </div>

      {/* Rotate shortcut */}
      <button
        type="button"
        onClick={() => {
          updatePlacedItem(item.id, { rotation: (item.rotation + 90) % 360 })
          saveToHistory()
        }}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-[#dfdfdf] py-2 text-[12px] font-semibold text-[#0058a3] hover:border-[#0058a3]"
      >
        <RotateCw className="h-4 w-4" /> Rotate 90°
      </button>

      {hint && <p className="mt-3 rounded bg-[#eef5fc] p-2 text-[12px] text-[#0058a3]">{hint}</p>}

      {/* Edit dimensions */}
      {activeAction === "edit" && (
        <div className="mt-3 space-y-2 border-t border-[#eee] pt-3">
          <label className="flex items-center justify-between text-[12px] text-[#484848]">
            Width (mm)
            <input
              type="number"
              value={Math.round(item.width)}
              onChange={(e) => updatePlacedItem(item.id, { width: Math.max(100, Number(e.target.value) || 100) })}
              className="w-24 rounded border border-[#dfdfdf] px-2 py-1 text-[12px]"
            />
          </label>
          <label className="flex items-center justify-between text-[12px] text-[#484848]">
            Depth (mm)
            <input
              type="number"
              value={Math.round(item.height)}
              onChange={(e) => updatePlacedItem(item.id, { height: Math.max(100, Number(e.target.value) || 100) })}
              className="w-24 rounded border border-[#dfdfdf] px-2 py-1 text-[12px]"
            />
          </label>
        </div>
      )}

      {/* Replace with another product in the same subcategory */}
      {activeAction === "replace" && (
        <div className="mt-3 border-t border-[#eee] pt-3">
          <p className="mb-2 text-[12px] font-semibold text-[#111]">Replace with</p>
          <div className="max-h-52 space-y-1 overflow-y-auto">
            {alternatives.length === 0 ? (
              <p className="text-[12px] text-[#767676]">No alternatives in this subcategory.</p>
            ) : (
              alternatives.map((alternative) => (
                <button
                  key={alternative.id}
                  type="button"
                  onClick={() => handleReplace(alternative)}
                  className="flex w-full items-center gap-2 rounded border border-[#eee] p-1.5 text-left hover:border-[#0058a3]"
                >
                  <div className="relative h-9 w-9 shrink-0 overflow-hidden bg-white">
                    <Image src={alternative.image} alt={alternative.name} fill sizes="36px" className="object-contain" />
                  </div>
                  <span className="truncate text-[12px] text-[#111]">{alternative.name}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
