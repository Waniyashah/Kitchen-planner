"use client"

import { useEffect, useRef } from "react"
import { PlannerHeader } from "@/components/planner/planner-header"
import { MakeItYoursToolbar } from "@/components/planner/make-it-yours-toolbar"
import { PlannerCanvas } from "@/components/planner/planner-canvas"
import { SelectedItemPanel } from "@/components/planner/selected-item-panel"
import { PriceBreakdownPanel } from "@/components/planner/price-breakdown-panel"
import { ProductListPanel } from "@/components/planner/product-list-panel"
import { MeasurePanel } from "@/components/planner/measure-panel"
import { SearchPanel } from "@/components/planner/search-panel"
import { usePlannerStore } from "@/lib/planner-store"

export default function MakeItYoursPage() {
    const rehydrated = useRef(false)
    const showSearchPanel = usePlannerStore((state) => state.showSearchPanel)

    useEffect(() => {
        if (rehydrated.current) return
        rehydrated.current = true
        void Promise.resolve(usePlannerStore.persist.rehydrate()).then(() => {
            const state = usePlannerStore.getState()
            state.setShowRoomShapeModal(false)
            state.separateOverlaps()
        })
    }, [])

    return (
        <div className="flex h-screen w-full flex-col bg-[#f5f5f5] overflow-hidden">
            <PlannerHeader activeStep="make-it-yours" />
            <MakeItYoursToolbar />

            <div className="relative flex flex-1 overflow-hidden">
                {showSearchPanel && <SearchPanel />}
                <div className="flex-1">
                    <PlannerCanvas />
                    {!showSearchPanel && <SelectedItemPanel />}
                    <PriceBreakdownPanel />
                    <ProductListPanel />
                    <MeasurePanel />
                </div>
            </div>
        </div>
    )
}
