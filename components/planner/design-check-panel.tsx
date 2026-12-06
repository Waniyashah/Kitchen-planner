"use client"

import { useMemo } from "react"
import { AlertTriangle, CheckCircle2, LocateFixed, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePlannerStore } from "@/lib/planner-store"
import { checkDesign, type DesignWarning } from "@/lib/design-check"

export function DesignCheckPanel() {
  const showDesignCheck = usePlannerStore((state) => state.showDesignCheck)
  const setShowDesignCheck = usePlannerStore((state) => state.setShowDesignCheck)
  const room = usePlannerStore((state) => state.room)
  const placedItems = usePlannerStore((state) => state.placedItems)
  const setSelectedItemId = usePlannerStore((state) => state.setSelectedItemId)
  const requestCameraAction = usePlannerStore((state) => state.requestCameraAction)
  const setViewMode = usePlannerStore((state) => state.setViewMode)

  const warnings = useMemo(() => checkDesign(room, placedItems), [room, placedItems])

  if (!showDesignCheck) return null

  const showIn3D = (warning: DesignWarning) => {
    const id = warning.itemIds[0]
    if (!id) return
    setSelectedItemId(id)
    setViewMode("3d")
    requestCameraAction("focus", id)
  }

  return (
    <div className="absolute right-4 top-[104px] z-50 w-[340px] overflow-hidden rounded-xl border border-[#dfdfdf] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
      <div className="flex items-center justify-between border-b border-[#ededed] px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">Design review</h2>
          <p className="text-[11px] text-[#767676]">Keep your kitchen buildable</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full"
          aria-label="Close design review"
          onClick={() => setShowDesignCheck(false)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="max-h-[62vh] overflow-y-auto p-3">
        {warnings.length === 0 ? (
          <div className="flex items-start gap-3 rounded-lg bg-[#edf8ef] p-3 text-[#1c6b34]">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-xs font-semibold">Looks good!</p>
              <p className="mt-0.5 text-[11px] leading-relaxed">
                Nothing overlaps and every cabinet is against a wall. Refresh the review after big changes.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#767676]">
              Warnings ({warnings.length})
            </p>
            {warnings.map((warning) => (
              <div key={warning.id} className="rounded-lg border border-[#f0dede] bg-[#fffafa] p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#c40027]" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111111]">{warning.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#767676]">{warning.detail}</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 h-7 gap-1.5 border-[#0058a3] px-2 text-[11px] font-semibold text-[#0058a3]"
                  onClick={() => showIn3D(warning)}
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  Show in 3D
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
