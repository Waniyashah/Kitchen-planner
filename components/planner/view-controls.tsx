"use client"

import type React from "react"
import { Button } from "@/components/ui/button"
import { usePlannerStore } from "@/lib/planner-store"
import { Plus, Minus, HelpCircle, RotateCcw } from "lucide-react"

const FloorViewIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="3" width="18" height="18" />
    <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
  </svg>
)

const FrontViewIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <path d="M3.3 7 12 12l8.7-5M12 12v10" />
  </svg>
)

const Cube3DIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="7.5 4.21 12 6.81 16.5 4.21" />
    <polyline points="7.5 19.79 7.5 14.6 3 12" />
    <polyline points="21 12 16.5 14.6 16.5 19.79" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
)

const VirtualVisitIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
    <circle cx="8" cy="6" r="2.5" />
    <circle cx="16" cy="6" r="2.5" />
    <path d="M3.5 20v-2.5A4.5 4.5 0 0 1 8 13h0a4.5 4.5 0 0 1 4.5 4.5V20M11.5 20v-2.5A4.5 4.5 0 0 1 16 13h0a4.5 4.5 0 0 1 4.5 4.5V20" />
  </svg>
)

export function ViewControls() {
  const { zoom, viewMode } = usePlannerStore()

  const handleZoomIn = () => {
    usePlannerStore.setState((state) => ({ zoom: Math.min(state.zoom + 0.1, 2) }))
    usePlannerStore.getState().requestCameraAction("zoom-in")
  }

  const handleZoomOut = () => {
    usePlannerStore.setState((state) => ({ zoom: Math.max(state.zoom - 0.1, 0.5) }))
    usePlannerStore.getState().requestCameraAction("zoom-out")
  }

  const handleReset = () => {
    usePlannerStore.setState({ zoom: 1 })
    usePlannerStore.getState().requestCameraAction("reset")
  }

  const viewButton = (
    mode: "2.5d" | "3d" | "wireframe",
    label: string,
    icon: React.ReactNode,
  ) => (
    <Button
      variant="ghost"
      size="sm"
      title={label}
      aria-label={label}
      aria-pressed={viewMode === mode}
      className={`h-11 gap-2 rounded-full px-3 ${viewMode === mode
        ? "bg-[#0058a3] text-white hover:bg-[#004f93] hover:text-white"
        : "hover:text-[#0058a3] hover:bg-[#e6f0ff]"}`}
      onClick={() => usePlannerStore.getState().setViewMode(mode)}
    >
      {icon}
      {viewMode === mode && <span className="text-xs font-semibold">{label}</span>}
    </Button>
  )

  return (
    <>
      <div className="absolute right-6 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 rounded-full border border-[#dfdfdf] bg-white hover:bg-[#f5f5f5] shadow-sm"
          aria-label="Zoom in"
          title="Zoom in"
          onClick={handleZoomIn}
        >
          <Plus className="h-5 w-5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 rounded-full border border-[#dfdfdf] bg-white hover:bg-[#f5f5f5] shadow-sm"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={handleZoomOut}
        >
          <Minus className="h-5 w-5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 rounded-full border border-[#dfdfdf] bg-white hover:bg-[#f5f5f5] shadow-sm"
          aria-label="Reset view"
          title="Reset view"
          onClick={handleReset}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>

      <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#dfdfdf] bg-white px-3 py-2 shadow-md">
        <Button
          variant="ghost"
          size="sm"
          className={`h-9 gap-2 rounded-full px-3 ${viewMode === "2d" ? "bg-[#0058a3] text-white hover:bg-[#004f93] hover:text-white" : "hover:bg-[#f5f5f5]"}`}
          onClick={() => usePlannerStore.getState().setViewMode("2d")}
        >
          <FloorViewIcon />
          <span className="text-xs font-medium">Floor view</span>
        </Button>

        <div className="h-6 w-px bg-[#dfdfdf]" />

        {viewButton("2.5d", "Front view", <FrontViewIcon />)}
        {viewButton("3d", "3D view", <Cube3DIcon />)}
        {viewButton("wireframe", "Virtual visit", <VirtualVisitIcon />)}
      </div>

      <div className="absolute bottom-6 right-6 z-10">
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 rounded-full border border-[#dfdfdf] bg-white hover:bg-[#f5f5f5] shadow-sm"
          aria-label="Help"
          title="Drag to rotate, scroll to zoom, click an item to select it"
        >
          <HelpCircle className="h-5 w-5" />
        </Button>
      </div>
    </>
  )
}
