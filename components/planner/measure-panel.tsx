"use client"

import { useMemo } from "react"
import { Ruler, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePlannerStore } from "@/lib/planner-store"
import { getPricedProduct } from "@/lib/pricing"

export function MeasurePanel() {
  const show = usePlannerStore((state) => state.showMeasurePanel)
  const setShow = usePlannerStore((state) => state.setShowMeasurePanel)
  const measureSelection = usePlannerStore((state) => state.measureSelection)
  const setMeasureSelection = usePlannerStore((state) => state.setMeasureSelection)
  const placedItems = usePlannerStore((state) => state.placedItems)

  const distance = useMemo(() => {
    if (measureSelection.length !== 2) return null
    const [a, b] = measureSelection
      .map((id) => placedItems.find((item) => item.id === id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
    if (!a || !b) return null
    const ax = a.x + a.width / 2
    const ay = a.y + a.height / 2
    const bx = b.x + b.width / 2
    const by = b.y + b.height / 2
    return Math.round(Math.hypot(ax - bx, ay - by))
  }, [measureSelection, placedItems])

  if (!show) return null

  const labelFor = (id: string) => {
    const item = placedItems.find((i) => i.id === id)
    return item ? (getPricedProduct(item.productRef)?.name ?? item.type) : ""
  }

  return (
    <div className="absolute right-4 top-[104px] z-40 w-[340px] overflow-hidden rounded-xl border border-[#dfdfdf] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
      <div className="flex items-center justify-between border-b border-[#ededed] px-4 py-3">
        <div className="flex items-center gap-2">
          <Ruler className="h-4 w-4 text-[#0058a3]" />
          <h2 className="text-sm font-bold text-[#111111]">Measure</h2>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Close measure" onClick={() => setShow(false)}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="space-y-3 p-4">
        <p className="text-[12px] leading-relaxed text-[#484848]">
          Click two items in the floor view to measure the distance between their centres. You can also choose them below.
        </p>
        {[0, 1].map((index) => (
          <label key={index} className="block text-[12px] text-[#484848]">
            {index === 0 ? "First item" : "Second item"}
            <select
              value={measureSelection[index] ?? ""}
              onChange={(event) => {
                const next = [...measureSelection]
                next[index] = event.target.value
                setMeasureSelection(next.filter(Boolean))
              }}
              className="mt-1 h-9 w-full rounded border border-[#dfdfdf] bg-white px-2 text-[12px]"
            >
              <option value="">Select an item…</option>
              {placedItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {getPricedProduct(item.productRef)?.name ?? item.type}
                </option>
              ))}
            </select>
          </label>
        ))}
        {measureSelection.length > 0 && (
          <div className="text-[11px] text-[#767676]">
            Selected: {measureSelection.map((id) => labelFor(id)).join(" → ")}
          </div>
        )}
        <div className="rounded-lg bg-[#eef5fc] px-3 py-2 text-center">
          <span className="text-[11px] text-[#0058a3]">Distance</span>
          <p className="text-lg font-bold text-[#111]">{distance === null ? "—" : `${distance} mm`}</p>
        </div>
        <button
          type="button"
          onClick={() => setMeasureSelection([])}
          className="w-full rounded-full border border-[#dfdfdf] py-2 text-[12px] font-semibold text-[#0058a3]"
        >
          Clear selection
        </button>
      </div>
    </div>
  )
}
