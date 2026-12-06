"use client"

import { useState } from "react"
import { LocateFixed, StickyNote, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePlannerStore } from "@/lib/planner-store"

export function AnnotationsPanel() {
  const showAnnotations = usePlannerStore((state) => state.showAnnotations)
  const setShowAnnotations = usePlannerStore((state) => state.setShowAnnotations)
  const annotations = usePlannerStore((state) => state.annotations)
  const addAnnotation = usePlannerStore((state) => state.addAnnotation)
  const removeAnnotation = usePlannerStore((state) => state.removeAnnotation)
  const placedItems = usePlannerStore((state) => state.placedItems)
  const selectedItemId = usePlannerStore((state) => state.selectedItemId)
  const setSelectedItemId = usePlannerStore((state) => state.setSelectedItemId)
  const requestCameraAction = usePlannerStore((state) => state.requestCameraAction)
  const setViewMode = usePlannerStore((state) => state.setViewMode)

  const [text, setText] = useState("")
  const selectedItem = placedItems.find((item) => item.id === selectedItemId)

  if (!showAnnotations) return null

  const submit = () => {
    const trimmed = text.trim()
    if (!trimmed) return
    addAnnotation(trimmed, selectedItem?.id, selectedItem?.type)
    setText("")
  }

  return (
    <div className="absolute right-4 top-[104px] z-50 flex w-[340px] flex-col overflow-hidden rounded-xl border border-[#dfdfdf] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
      <div className="flex items-center justify-between border-b border-[#ededed] px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">Annotations</h2>
          <p className="text-[11px] text-[#767676]">
            {annotations.length} note{annotations.length === 1 ? "" : "s"} on this plan
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full"
          aria-label="Close annotations"
          onClick={() => setShowAnnotations(false)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="border-b border-[#ededed] p-3">
        {selectedItem && (
          <p className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[10px] font-semibold text-[#0058a3]">
            <StickyNote className="h-3 w-3" />
            {selectedItem.type}
          </p>
        )}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") submit()
          }}
          rows={2}
          placeholder={selectedItem ? "Add a note about the selected item…" : "Add a note about this kitchen…"}
          className="w-full resize-none rounded-md border border-[#dfdfdf] p-2 text-xs text-[#111111] outline-none focus:border-[#0058a3]"
        />
        <Button
          className="mt-2 h-8 w-full rounded-full bg-[#0058a3] text-xs font-semibold text-white hover:bg-[#004f93]"
          onClick={submit}
          disabled={!text.trim()}
        >
          Add note
        </Button>
      </div>

      <div className="max-h-[52vh] overflow-y-auto p-2">
        {annotations.length === 0 ? (
          <p className="p-3 text-center text-[11px] text-[#767676]">No notes yet. Select an item to attach one.</p>
        ) : (
          annotations.map((note) => (
            <div key={note.id} className="group rounded-lg p-2 hover:bg-[#f7f7f7]">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs leading-relaxed text-[#111111]">{note.text}</p>
                <button
                  className="mt-0.5 shrink-0 text-[#b0b0b0] opacity-0 transition-opacity hover:text-[#c40027] group-hover:opacity-100"
                  aria-label="Delete note"
                  onClick={() => removeAnnotation(note.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-[10px] text-[#9a9a9a]">
                  {new Date(note.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                </span>
                {note.itemId && (
                  <button
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0058a3] hover:underline"
                    onClick={() => {
                      setSelectedItemId(note.itemId ?? null)
                      setViewMode("3d")
                      requestCameraAction("focus", note.itemId)
                    }}
                  >
                    <LocateFixed className="h-3 w-3" />
                    {note.itemName ?? "Show item"}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
