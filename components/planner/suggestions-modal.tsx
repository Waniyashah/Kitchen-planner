"use client"

import Image from "next/image"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { usePlannerStore, type RoomShape } from "@/lib/planner-store"

const LAYOUTS: Array<{ id: RoomShape; label: string; image: string; description: string }> = [
  { id: "rectangle", label: "Single wall", image: "/kitchen-single-wall.png", description: "Everything along one wall" },
  { id: "l-shape", label: "L-shaped", image: "/l-shaped-kitchen.png", description: "Two walls, efficient corner" },
  { id: "u-shape", label: "U-shaped", image: "/u-shaped-kitchen.png", description: "Three walls, maximum storage" },
  { id: "custom", label: "Kitchen island", image: "/island-form-kitchen.png", description: "Central island layout" },
]

export function SuggestionsModal() {
  const { setShowSuggestionsModal, setRoom, setShowRoomShapeModal, clearAllItems } = usePlannerStore()
  const [showLayouts, setShowLayouts] = useState(false)

  const chooseLayout = (layout: (typeof LAYOUTS)[number]) => {
    // A suggested layout replaces the previous design, including any slopes.
    clearAllItems()
    setRoom({
      shape: layout.id,
      width: 4000,
      height: 4000,
      name: "Area 1",
      type: "Kitchen",
      floorHeight: 0,
      ceilingHeight: 2500,
      area: 16,
    })
    setShowSuggestionsModal(false)
    setShowRoomShapeModal(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-lg bg-white p-6 shadow-xl">
        <h2 className="mb-2 text-center text-xl font-semibold">
          {showLayouts ? "Choose a kitchen layout" : "Are you want to start from scratch?"}
        </h2>
        <p className="mb-6 text-center text-sm text-muted-foreground">
          {showLayouts
            ? "Pick a starting point — you can customise everything later in the planner."
            : "We can provide you several Kitchen layout suggestions to customise if you prefer"}
        </p>

        {showLayouts ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {LAYOUTS.map((layout) => (
              <button
                key={layout.id}
                type="button"
                onClick={() => chooseLayout(layout)}
                className="group rounded-lg border border-[#dfdfdf] p-2 text-left transition-colors hover:border-[#0058a3]"
              >
                <div className="relative mb-2 aspect-[4/3] w-full overflow-hidden rounded bg-[#f5f5f5]">
                  <Image src={layout.image} alt={layout.label} fill sizes="160px" className="object-cover" />
                </div>
                <p className="text-[13px] font-bold text-[#111] group-hover:text-[#0058a3]">{layout.label}</p>
                <p className="text-[11px] text-[#767676]">{layout.description}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 bg-transparent"
              onClick={() => setShowLayouts(true)}
            >
              See Suggestions
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                clearAllItems()
                setShowSuggestionsModal(false)
                setShowRoomShapeModal(false)
              }}
            >
              Continue from Scratch
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
