"use client"

import Image from "next/image"
import { useMemo } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePlannerStore } from "@/lib/planner-store"
import { formatPrice, getItemPrice, getPricedProduct } from "@/lib/pricing"
import { getProductByRef } from "@/lib/product-lookup"

export function ProductListPanel() {
  const show = usePlannerStore((state) => state.showProductList)
  const setShow = usePlannerStore((state) => state.setShowProductList)
  const placedItems = usePlannerStore((state) => state.placedItems)
  const setSelectedItemId = usePlannerStore((state) => state.setSelectedItemId)

  const rows = useMemo(() => {
    const map = new Map<string, { name: string; image?: string; count: number; price: number; id: string }>()
    for (const item of placedItems) {
      const priced = getPricedProduct(item.productRef)
      const image = getProductByRef(item.productRef)?.image
      const name = priced?.name ?? item.type
      const key = item.productRef ?? item.type
      const row = map.get(key) ?? { name, image, count: 0, price: getItemPrice(item), id: item.id }
      row.count += 1
      map.set(key, row)
    }
    return [...map.values()]
  }, [placedItems])

  if (!show) return null

  return (
    <div className="absolute right-4 top-[104px] z-40 w-[340px] overflow-hidden rounded-xl border border-[#dfdfdf] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
      <div className="flex items-center justify-between border-b border-[#ededed] px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">Your item list</h2>
          <p className="text-[11px] text-[#767676]">{placedItems.length} items in the design</p>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Close item list" onClick={() => setShow(false)}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      {rows.length > 0 && (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => {
              const existing = JSON.parse(localStorage.getItem("cart") ?? "[]") as Array<Record<string, unknown> & { id: string; quantity: number }>
              const next = [...existing]
              for (const row of rows) {
                const found = next.find((item) => item.id === row.id)
                if (found) found.quantity += row.count
                else next.push({ id: row.id, name: row.name, price: row.price, image: row.image, quantity: row.count })
              }
              localStorage.setItem("cart", JSON.stringify(next))
            }}
            className="w-full rounded-full bg-[#0058a3] py-2 text-[12px] font-semibold text-white hover:bg-[#004f93]"
          >
            Add design to cart
          </button>
        </div>
      )}
      <div className="max-h-[55vh] space-y-1 overflow-y-auto p-3">
        {rows.length === 0 && <p className="text-[13px] text-[#767676]">No items added yet.</p>}
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => setSelectedItemId(row.id)}
            className="flex w-full items-center gap-3 rounded border border-transparent p-1.5 text-left hover:border-[#dfdfdf]"
          >
            <div className="relative h-10 w-10 shrink-0 overflow-hidden bg-white">
              {row.image ? <Image src={row.image} alt={row.name} fill sizes="40px" className="object-contain" /> : null}
            </div>
            <span className="min-w-0 flex-1 truncate text-[12px] text-[#111]">{row.name}</span>
            <span className="shrink-0 text-[11px] text-[#767676]">×{row.count}</span>
            <span className="shrink-0 text-[12px] font-semibold">{formatPrice(row.price * row.count)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
