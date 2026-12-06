"use client"

import { useState } from "react"
import { Camera, Download, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePlannerStore } from "@/lib/planner-store"

function findViewCanvas(): HTMLCanvasElement | null {
  const canvases = Array.from(document.querySelectorAll<HTMLCanvasElement>("canvas"))
  return (
    canvases.find((canvas) => {
      if (!canvas.clientWidth || !canvas.clientHeight) return false
      const style = window.getComputedStyle(canvas)
      return style.opacity !== "0" && style.display !== "none" && style.visibility !== "hidden"
    }) ?? null
  )
}

export function PhotoStudioPanel() {
  const showPhotoStudio = usePlannerStore((state) => state.showPhotoStudio)
  const setShowPhotoStudio = usePlannerStore((state) => state.setShowPhotoStudio)
  const viewMode = usePlannerStore((state) => state.viewMode)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!showPhotoStudio) return null

  const capture = () => {
    setError(null)
    const canvas = findViewCanvas()
    if (!canvas) {
      setError("Open a 2D or 3D view first, then take the photo.")
      return
    }
    try {
      setPreview(canvas.toDataURL("image/png"))
    } catch {
      setError("This view could not be captured. Try the 3D view.")
    }
  }

  const fileName = `kitchen-by-wasa-${new Date().toISOString().slice(0, 10)}-${Date.now().toString().slice(-4)}.png`

  return (
    <div className="absolute right-4 top-[104px] z-50 w-[360px] overflow-hidden rounded-xl border border-[#dfdfdf] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
      <div className="flex items-center justify-between border-b border-[#ededed] px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">Photo studio</h2>
          <p className="text-[11px] text-[#767676]">Save your kitchen as a picture</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full"
          aria-label="Close photo studio"
          onClick={() => setShowPhotoStudio(false)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="p-4">
        <div className="mb-3 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-[#ededed] bg-[#f7f7f7]">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Kitchen snapshot" className="h-full w-full object-contain" />
          ) : (
            <div className="px-6 text-center">
              <Camera className="mx-auto mb-2 h-7 w-7 text-[#b0b0b0]" />
              <p className="text-[11px] leading-relaxed text-[#767676]">
                Frame the {viewMode === "2d" ? "floor plan" : "3D room"} the way you like it, then take a photo.
              </p>
            </div>
          )}
        </div>

        {error && <p className="mb-2 text-[11px] font-medium text-[#c40027]">{error}</p>}

        <div className="flex gap-2">
          <Button
            className="h-9 flex-1 rounded-full bg-[#0058a3] text-xs font-semibold text-white hover:bg-[#004f93]"
            onClick={capture}
          >
            <Camera className="mr-1.5 h-4 w-4" />
            {preview ? "Retake photo" : "Take photo"}
          </Button>
          {preview && (
            <a
              href={preview}
              download={fileName}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#0058a3] px-4 text-xs font-semibold text-[#0058a3] hover:bg-[#e6f0ff]"
            >
              <Download className="h-4 w-4" />
              Download
            </a>
          )}
        </div>

        <p className="mt-3 text-[10px] leading-relaxed text-[#9a9a9a]">
          Tip: orbit the 3D view to your favourite angle before taking the photo. Photos are saved as PNG files on your device.
        </p>
      </div>
    </div>
  )
}
