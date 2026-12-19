"use client"

import { useMemo } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePlannerStore } from "@/lib/planner-store"
import { calculateTotal, formatPrice, getItemPrice, getPricedProduct } from "@/lib/pricing"

export function PriceBreakdownPanel() {
  const show = usePlannerStore((state) => state.showPriceBreakdown)
  const setShow = usePlannerStore((state) => state.setShowPriceBreakdown)
  const placedItems = usePlannerStore((state) => state.placedItems)
  const setSelectedItemId = usePlannerStore((state) => state.setSelectedItemId)

  const lines = useMemo(() => {
    const grouped = new Map<string, { name: string; count: number; price: number; ids: string[] }>()
    for (const item of placedItems) {
      const name = getPricedProduct(item.productRef)?.name ?? item.type
      const key = `${name}-${getItemPrice(item)}`
      const current = grouped.get(key) ?? { name, count: 0, price: getItemPrice(item), ids: [] }
      current.count += 1
      current.ids.push(item.id)
      grouped.set(key, current)
    }
    return [...grouped.values()]
  }, [placedItems])

  const total = useMemo(() => calculateTotal(placedItems), [placedItems])
  if (!show) return null

  return (
    <div className="absolute right-4 top-[104px] z-40 w-[340px] overflow-hidden rounded-xl border border-[#dfdfdf] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
      <div className="flex items-center justify-between border-b border-[#ededed] px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">Price breakdown</h2>
          <p className="text-[11px] text-[#767676]">Including VAT</p>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Close price breakdown" onClick={() => setShow(false)}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="max-h-[45vh] space-y-2 overflow-y-auto p-3">
        {lines.length === 0 && <p className="text-[13px] text-[#767676]">Add items to your kitchen to see the price.</p>}
        {lines.map((line) => (
          <button
            key={line.name + line.price}
            type="button"
            className="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left hover:bg-gray-50"
            onClick={() => line.ids[0] && setSelectedItemId(line.ids[0])}
          >
            <span className="truncate text-[12px] text-[#484848]">
              {line.count > 1 ? `${line.count} × ` : ""}{line.name}
            </span>
            <span className="shrink-0 text-[12px] font-semibold text-[#111]">{formatPrice(line.price * line.count)}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-[#ededed] px-4 py-3">
        <span className="text-[13px] font-bold text-[#111]">Total</span>
        <span className="text-[15px] font-bold text-[#111]">{formatPrice(total)}</span>
      </div>
    </div>
  )
}
