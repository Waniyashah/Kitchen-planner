"use client"

import type React from "react"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { usePlannerStore } from "@/lib/planner-store"
import { FileEdit, ClipboardList, RotateCw, Undo2, Redo2, Save, X } from 'lucide-react'
import { useToast } from "@/hooks/use-toast"
import Image from "next/image"

interface PlannerHeaderProps {
  activeStep?: "define" | "favourite" | "make-it-yours" | "final"
}

export function PlannerHeader({ activeStep = "define" }: PlannerHeaderProps) {
  const router = useRouter()
  const {
    undo,
    redo,
    history,
    historyIndex,
    exportJSON,
    loadFromJSON,
    exportPNG,
    room,
    setRoom,
    requestCameraAction,
    setShowDesignCheck,
  } = usePlannerStore()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [showProjectDetails, setShowProjectDetails] = useState(false)
  const [draftName, setDraftName] = useState(room?.name ?? "Area 1")
  const [draftType, setDraftType] = useState(room?.type ?? "Kitchen")

  const canUndo = historyIndex > 0
  const canRedo = historyIndex < history.length - 1

  const handleExportJSON = () => {
    const json = exportJSON()
    const blob = new Blob([json], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `kitchen-plan-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)

    toast({
      title: "Plan exported",
      description: "Your kitchen plan has been saved as JSON.",
    })
  }

  const handleExportPNG = () => {
    // Get canvas from the planner canvas component
    const canvas = document.querySelector("canvas")
    if (canvas) {
      exportPNG(canvas)
      toast({
        title: "Image exported",
        description: "Your kitchen plan has been saved as PNG.",
      })
    } else {
      toast({
        title: "Export failed",
        description: "Could not find canvas to export.",
        variant: "destructive",
      })
    }
  }

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const json = event.target?.result as string
      loadFromJSON(json)
      toast({
        title: "Plan loaded",
        description: "Your kitchen plan has been loaded successfully.",
      })
    }
    reader.readAsText(file)

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleSave = () => {
    // Data is auto-saved to localStorage via zustand persist
    toast({
      title: "Plan saved",
      description: "Your kitchen plan has been saved locally.",
    })
  }

  return (
    <header className="flex h-16 items-center justify-between border-b border-[#dfdfdf] bg-white px-4 sm:px-6 overflow-x-auto min-w-0">
      <div className="flex items-center gap-6 sm:gap-10 lg:gap-16 flex-shrink-0">
        <Link href="/" className="flex items-center h-12 flex-shrink-0" title="Back to Home">
          <Image
            src="/kitchen-by-wasa-logo.png"
            alt="Kitchen by Wasa"
            width={105}
            height={45}
            className="object-contain cursor-pointer"
          />
        </Link>

        <nav className="flex items-center gap-4 sm:gap-6">
          <Link href="/define" className={`pb-3 pt-3 ${activeStep === "define" ? "border-b-2 border-[#0051BA]" : ""}`}>
            <span className={`text-sm sm:text-base cursor-pointer hover:text-[#0051BA] whitespace-nowrap ${activeStep === "define" ? "font-extrabold text-black" : "font-bold text-black"}`}>
              Define your space
            </span>
          </Link>
          <Link href="/summary" className={`pb-3 pt-3 ${activeStep === "favourite" ? "border-b-2 border-[#0051BA]" : ""}`}>
            <span className={`text-sm sm:text-base cursor-pointer hover:text-[#0051BA] whitespace-nowrap ${activeStep === "favourite" ? "font-extrabold text-black" : "font-bold text-black"}`}>
              Choose a favourite
            </span>
          </Link>
          <Link href="/make-it-yours" className={`pb-3 pt-3 ${activeStep === "make-it-yours" ? "border-b-2 border-[#0051BA]" : ""}`}>
            <span className={`text-sm sm:text-base cursor-pointer hover:text-[#0051BA] whitespace-nowrap ${activeStep === "make-it-yours" ? "font-extrabold text-black" : "font-bold text-black"}`}>
              Make it yours
            </span>
          </Link>
          <Link href="/checkout" className={`pb-3 pt-3 ${activeStep === "final" ? "border-b-2 border-[#0051BA]" : ""}`}>
            <span className={`text-sm sm:text-base cursor-pointer hover:text-[#0051BA] whitespace-nowrap ${activeStep === "final" ? "font-extrabold text-black" : "font-bold text-black"}`}>
              Make it happen
            </span>
          </Link>
        </nav>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0 ml-4">
        <div className="hidden sm:flex items-center gap-1 border-r border-[#dfdfdf] pr-3 sm:pr-4">
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 text-[#111] hover:bg-[#f5f5f5] hover:text-[#0051BA]"
            title="Edit project details"
            onClick={() => {
              setDraftName(room?.name ?? "Area 1")
              setDraftType(room?.type ?? "Kitchen")
              setShowProjectDetails(true)
            }}
          >
            <FileEdit className="size-[22px] sm:size-[25px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 text-[#111] hover:bg-[#f5f5f5] hover:text-[#0051BA]"
            title="Project checklist"
            onClick={() => setShowDesignCheck(true)}
          >
            <ClipboardList className="size-[22px] sm:size-[25px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 text-[#111] hover:bg-[#f5f5f5] hover:text-[#0051BA]"
            title="Refresh view"
            onClick={() => requestCameraAction("reset")}
          >
            <RotateCw className="size-[22px] sm:size-[25px]" />
          </Button>
        </div>

        <div className="flex items-center gap-1 border-r border-[#dfdfdf] pr-3 sm:pr-4">
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 text-[#111] hover:bg-[#f5f5f5] hover:text-[#0051BA] disabled:opacity-40"
            onClick={undo}
            disabled={!canUndo}
            title="Undo"
          >
            <Undo2 className="size-[22px] sm:size-[25px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 text-[#111] hover:bg-[#f5f5f5] hover:text-[#0051BA] disabled:opacity-40"
            onClick={redo}
            disabled={!canRedo}
            title="Redo"
          >
            <Redo2 className="size-[22px] sm:size-[25px]" />
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 text-[#111] hover:bg-[#f5f5f5] hover:text-[#0051BA]"
            onClick={handleSave}
            title="Save project"
          >
            <Save className="size-[22px] sm:size-[25px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 text-[#111] hover:bg-[#f5f5f5] hover:text-[#0051BA]"
            onClick={() => router.push("/")}
            title="Exit planner to home"
          >
            <X className="size-[22px] sm:size-[25px]" />
          </Button>
        </div>
      </div>

      {showProjectDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" role="dialog" aria-label="Project details">
          <div className="w-full max-w-sm rounded-md border border-[#dfdfdf] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#111]">Project details</h2>
              <button
                type="button"
                className="rounded p-1 text-gray-500 hover:bg-gray-100"
                onClick={() => setShowProjectDetails(false)}
                aria-label="Close project details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block text-[13px] text-[#484848]">
                Project name
                <input
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  className="mt-1 h-9 w-full rounded border border-[#dfdfdf] px-2 text-sm"
                />
              </label>
              <label className="block text-[13px] text-[#484848]">
                Room type
                <input
                  value={draftType}
                  onChange={(event) => setDraftType(event.target.value)}
                  className="mt-1 h-9 w-full rounded border border-[#dfdfdf] px-2 text-sm"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-full border border-[#dfdfdf] px-4 py-2 text-[13px] font-semibold"
                onClick={() => setShowProjectDetails(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-full bg-[#0058a3] px-4 py-2 text-[13px] font-semibold text-white"
                onClick={() => {
                  if (room) setRoom({ ...room, name: draftName || "Area 1", type: draftType || "Kitchen" })
                  setShowProjectDetails(false)
                  toast({ title: "Project updated", description: "Your project details were saved." })
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
