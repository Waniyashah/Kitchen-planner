"use client"
import { PlannerHeader } from "./planner/planner-header"
import { PlannerCanvas } from "./planner/planner-canvas"
import { PlannerToolbar } from "./planner/planner-toolbar"
import { SearchPanel } from "./planner/search-panel"
import { AreaPanel } from "./planner/area-panel"
import { SelectedItemPanel } from "./planner/selected-item-panel"
import { PriceBreakdownPanel } from "./planner/price-breakdown-panel"
import { ProductListPanel } from "./planner/product-list-panel"
import { MeasurePanel } from "./planner/measure-panel"
import { RoomShapeModal } from "./planner/room-shape-modal"
import { SuggestionsModal } from "./planner/suggestions-modal"
import { WaterSupplyModal } from "./planner/water-supply-modal"
import { usePlannerStore } from "@/lib/planner-store"
import { useEffect, useRef } from "react"
import { useAnswers } from "@/context/AnswerContext"

export function KitchenPlanner() {
  const {
    showRoomShapeModal,
    showSuggestionsModal,
    showWaterSupplyModal,
    showSearchPanel,
    showAreaPanel,
    viewMode,
  } = usePlannerStore()
  const { answers } = useAnswers()
  const rehydrated = useRef(false)

  useEffect(() => {
    if (rehydrated.current) return
    rehydrated.current = true

    // Restore the persisted design before deciding whether to seed a room from
    // the questionnaire so an existing plan is never overwritten.
    void Promise.resolve(usePlannerStore.persist.rehydrate()).then(() => {
      const state = usePlannerStore.getState()
      if (state.room) {
        state.setShowRoomShapeModal(false)
        state.separateOverlaps()
        return
      }
      if (!answers.layout) return

      const mapLayoutToShape: Record<string, import("@/lib/planner-store").RoomShape> = {
        "single-wall": "rectangle",
        "l-shaped": "l-shape",
        "u-shaped": "u-shape",
        "two-wall": "open-l",
        island: "custom",
        custom: "custom",
      }
      const shape = mapLayoutToShape[answers.layout] || "rectangle"
      state.setRoom({
        shape,
        width: 4000,
        height: 4000,
        name: "Area 1",
        type: "Kitchen",
        floorHeight: 0,
        ceilingHeight: 2500,
        area: 16,
      })
    })
  }, [answers.layout])

  return (
    <div className="flex h-full w-full flex-col bg-[#f5f5f5]">
      <PlannerHeader activeStep="define" />
      <PlannerToolbar />

      <div className="relative flex flex-1 overflow-hidden">
        {showSearchPanel && <SearchPanel />}
        {showAreaPanel && <AreaPanel />}

        <div className="flex-1">
          <PlannerCanvas />
          {(viewMode === "2d" || viewMode === "2.5d") && !showSearchPanel && !showAreaPanel && (
            <SelectedItemPanel />
          )}
          <PriceBreakdownPanel />
          <ProductListPanel />
          <MeasurePanel />
        </div>
      </div>

      {showRoomShapeModal && <RoomShapeModal />}
      {showSuggestionsModal && <SuggestionsModal />}
      {showWaterSupplyModal && <WaterSupplyModal />}
    </div>
  )
}
