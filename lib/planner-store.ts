import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import { separateOverlappingItems } from "@/lib/placement"

export type RoomShape = "square" | "rectangle" | "l-shape" | "u-shape" | "open-l" | "custom"
export type ViewMode = "2d" | "2.5d" | "3d" | "wireframe"
export type Tool = "select" | "wall" | "separation" | "ceiling" | "water-supply"

/** Camera commands sent from the view controls to the 3D scene. */
export interface CameraAction {
  type: "zoom-in" | "zoom-out" | "reset" | "focus" | "front"
  targetId?: string
  id: number
}

export interface Room {
  shape: RoomShape
  width: number
  height: number
  name: string
  type: string
  floorHeight: number
  ceilingHeight: number
  area: number
  params?: { [key: string]: number }
}

export interface PlacedItem {
  id: string
  type: string
  x: number
  y: number
  rotation: number
  width: number
  height: number
  productRef?: string
  /** Height above the floor in millimetres (used by the 3D view). */
  elevationMm?: number
  /** Visual "open" state used by the floor view for appliances with doors. */
  open?: boolean
}

export interface WaterSupply {
  id: string
  x: number
  y: number
  wall: "top" | "right" | "bottom" | "left"
}

export interface SlopedCeiling {
  id: string
  wallId: string // "top", "right", "bottom", "left" or specific wall segment id
  a: number // height from floor? or height of knee wall?
  b: number // distance from wall
  c: number // angle?
}

export interface Annotation {
  id: string
  text: string
  createdAt: number
  itemId?: string
  itemName?: string
}

interface HistoryState {
  room: Room | null
  placedItems: PlacedItem[]
  waterSupplies: WaterSupply[]
  slopedCeilings: SlopedCeiling[]
}

interface PlannerState {
  showRoomShapeModal: boolean
  showSuggestionsModal: boolean
  showWaterSupplyModal: boolean
  showSearchPanel: boolean
  showAreaPanel: boolean
  showViewModeOptions: boolean
  showDesignCheck: boolean
  showAnnotations: boolean
  showPhotoStudio: boolean
  showPriceBreakdown: boolean
  showProductList: boolean
  showMeasurePanel: boolean
  measureMode: boolean
  measureSelection: string[]

  room: Room | null
  viewMode: ViewMode
  zoom: number
  showGrid: boolean
  showDimensions: boolean
  activeTool: Tool

  placedItems: PlacedItem[]
  waterSupplies: WaterSupply[]
  slopedCeilings: SlopedCeiling[]
  annotations: Annotation[]
  selectedItemId: string | null
  cameraAction: CameraAction | null

  history: HistoryState[]
  historyIndex: number

  setShowRoomShapeModal: (show: boolean) => void
  setShowSuggestionsModal: (show: boolean) => void
  setShowWaterSupplyModal: (show: boolean) => void
  setShowSearchPanel: (show: boolean) => void
  setShowAreaPanel: (show: boolean) => void
  setShowViewModeOptions: (show: boolean) => void
  setShowDesignCheck: (show: boolean) => void
  setShowAnnotations: (show: boolean) => void
  setShowPhotoStudio: (show: boolean) => void
  setShowPriceBreakdown: (show: boolean) => void
  setShowProductList: (show: boolean) => void
  setShowMeasurePanel: (show: boolean) => void
  setMeasureMode: (active: boolean) => void
  setMeasureSelection: (ids: string[]) => void
  addAnnotation: (text: string, itemId?: string, itemName?: string) => void
  removeAnnotation: (id: string) => void
  setRoom: (room: Room | null) => void
  setViewMode: (mode: ViewMode) => void
  setZoom: (zoom: number) => void
  setActiveTool: (tool: Tool) => void
  addPlacedItem: (item: PlacedItem) => void
  updatePlacedItem: (id: string, updates: Partial<PlacedItem>) => void
  removePlacedItem: (id: string) => void
  addWaterSupply: (supply: WaterSupply) => void
  addSlopedCeiling: (ceiling: SlopedCeiling) => void
  updateSlopedCeiling: (id: string, updates: Partial<SlopedCeiling>) => void
  removeSlopedCeiling: (id: string) => void
  setSelectedItemId: (id: string | null) => void
  requestCameraAction: (type: CameraAction["type"], targetId?: string) => void
  updateRoomDimensions: (width: number, height: number) => void
  saveToHistory: () => void
  undo: () => void
  redo: () => void
  exportJSON: () => string
  exportPNG: (canvas: HTMLCanvasElement) => void
  loadFromJSON: (json: string) => void
  clearAllItems: () => void
  resetProject: () => void
  separateOverlaps: () => void
}

export const usePlannerStore = create<PlannerState>()(
  persist(
    (set, get) => ({
    showRoomShapeModal: true,
    showSuggestionsModal: false,
    showWaterSupplyModal: false,
    showSearchPanel: false,
    showAreaPanel: false,
    showViewModeOptions: false,
    showDesignCheck: false,
    showAnnotations: false,
    showPhotoStudio: false,
    showPriceBreakdown: false,
    showProductList: false,
    showMeasurePanel: false,
    measureMode: false,
    measureSelection: [],
    room: null,
    viewMode: "2d",
    zoom: 1,
    showGrid: false,
    showDimensions: false,
    activeTool: "select",
    placedItems: [],
    waterSupplies: [],
    slopedCeilings: [],
    annotations: [],
    selectedItemId: null,
    cameraAction: null,
    history: [],
    historyIndex: -1,

    setShowRoomShapeModal: (show) => set({ showRoomShapeModal: show }),
    setShowSuggestionsModal: (show) => set({ showSuggestionsModal: show }),
    setShowWaterSupplyModal: (show) => set({ showWaterSupplyModal: show }),
    setShowSearchPanel: (show) => set({ showSearchPanel: show }),
    setShowAreaPanel: (show) => set({ showAreaPanel: show }),
    setShowViewModeOptions: (show) => set({ showViewModeOptions: show }),
    setShowDesignCheck: (show) => set({ showDesignCheck: show }),
    setShowAnnotations: (show) => set({ showAnnotations: show }),
    setShowPhotoStudio: (show) => set({ showPhotoStudio: show }),
    setShowPriceBreakdown: (show) => set({ showPriceBreakdown: show }),
    setShowProductList: (show) => set({ showProductList: show }),
    setShowMeasurePanel: (show) => set({ showMeasurePanel: show, measureMode: show }),
    setMeasureMode: (active) => set({ measureMode: active }),
    setMeasureSelection: (ids) => set({ measureSelection: ids.slice(0, 2) }),

    addAnnotation: (text, itemId, itemName) => {
      const trimmed = text.trim()
      if (!trimmed) return
      set((state) => ({
        annotations: [
          { id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: trimmed, createdAt: Date.now(), itemId, itemName },
          ...state.annotations,
        ],
      }))
    },

    removeAnnotation: (id) => {
      set((state) => ({ annotations: state.annotations.filter((note) => note.id !== id) }))
    },

    setRoom: (room) => {
      set({ room })
      get().saveToHistory()
    },

    setViewMode: (mode) => set({ viewMode: mode }),
    setZoom: (zoom) => set({ zoom }),
    setActiveTool: (tool) => set({ activeTool: tool }),

    addPlacedItem: (item) => {
      set((state) => ({ placedItems: [...state.placedItems, item] }))
      get().saveToHistory()
    },

    updatePlacedItem: (id, updates) => {
      set((state) => ({
        placedItems: state.placedItems.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      }))
    },

    removePlacedItem: (id) => {
      set((state) => ({
        placedItems: state.placedItems.filter((item) => item.id !== id),
      }))
      get().saveToHistory()
    },

    addWaterSupply: (supply) => {
      set((state) => ({ waterSupplies: [...state.waterSupplies, supply] }))
      get().saveToHistory()
    },

    addSlopedCeiling: (ceiling) => {
      set((state) => ({ slopedCeilings: [...state.slopedCeilings, ceiling] }))
      get().saveToHistory()
    },

    updateSlopedCeiling: (id, updates) => {
      set((state) => ({
        slopedCeilings: state.slopedCeilings.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }))
      get().saveToHistory()
    },

    removeSlopedCeiling: (id) => {
      set((state) => ({
        slopedCeilings: state.slopedCeilings.filter((c) => c.id !== id),
      }))
      get().saveToHistory()
    },

    setSelectedItemId: (id) => set({ selectedItemId: id }),

    requestCameraAction: (type, targetId) =>
      set((state) => ({
        cameraAction: {
          type,
          targetId,
          id: (state.cameraAction?.id ?? 0) + 1,
        },
      })),

    updateRoomDimensions: (width, height) => {
      set((state) => {
        if (!state.room) return {}

        const oldWidth = state.room.width
        const oldHeight = state.room.height

        // Avoid division by zero or invalid dimensions
        if (oldWidth <= 0 || oldHeight <= 0) {
          return {
            room: { ...state.room, width, height, area: (width * height) / 1_000_000 },
          }
        }

        const scaleX = width / oldWidth
        const scaleY = height / oldHeight

        const newPlacedItems = state.placedItems.map((item) => {
          const newX = item.x * scaleX
          const newY = item.y * scaleY

          if (item.type === "wall-segment") {
            // For walls, we also need to scale the length and adjust rotation
            // to match the new room aspect ratio
            const angleRad = (item.rotation * Math.PI) / 180
            const vx = item.width * Math.cos(angleRad)
            const vy = item.width * Math.sin(angleRad)

            const newVx = vx * scaleX
            const newVy = vy * scaleY

            const newLength = Math.sqrt(newVx * newVx + newVy * newVy)
            let newAngleRad = Math.atan2(newVy, newVx)
            let newRotation = (newAngleRad * 180) / Math.PI

            if (newRotation < 0) newRotation += 360

            return {
              ...item,
              x: newX,
              y: newY,
              width: newLength,
              rotation: newRotation,
            }
          }

          return {
            ...item,
            x: newX,
            y: newY,
          }
        })

        const newWaterSupplies = state.waterSupplies.map((supply) => ({
          ...supply,
          x: supply.x * scaleX,
          y: supply.y * scaleY,
        }))

        return {
          room: { ...state.room, width, height, area: (width * height) / 1_000_000 },
          placedItems: newPlacedItems,
          waterSupplies: newWaterSupplies,
        }
      })
      get().saveToHistory()
    },

    saveToHistory: () => {
      const state = get()
      const currentState: HistoryState = {
        room: state.room,
        placedItems: state.placedItems,
        waterSupplies: state.waterSupplies,
        slopedCeilings: state.slopedCeilings,
      }

      const newHistory = state.history.slice(0, state.historyIndex + 1)
      newHistory.push(currentState)

      // Limit history to 20 items
      if (newHistory.length > 20) {
        newHistory.shift()
        set({ history: newHistory, historyIndex: newHistory.length - 1 })
      } else {
        set({ history: newHistory, historyIndex: newHistory.length - 1 })
      }
    },

    undo: () => {
      const state = get()
      if (state.historyIndex > 0) {
        const newIndex = state.historyIndex - 1
        const prevState = state.history[newIndex]
        set({
          room: prevState.room,
          placedItems: prevState.placedItems,
          waterSupplies: prevState.waterSupplies,
          slopedCeilings: prevState.slopedCeilings,
          historyIndex: newIndex,
        })
      }
    },

    redo: () => {
      const state = get()
      if (state.historyIndex < state.history.length - 1) {
        const newIndex = state.historyIndex + 1
        const nextState = state.history[newIndex]
        set({
          room: nextState.room,
          placedItems: nextState.placedItems,
          waterSupplies: nextState.waterSupplies,
          slopedCeilings: nextState.slopedCeilings,
          historyIndex: newIndex,
        })
      }
    },

    exportJSON: () => {
      const state = get()
      const exportData = {
        version: "1.0",
        timestamp: new Date().toISOString(),
        room: state.room,
        placedItems: state.placedItems,
        waterSupplies: state.waterSupplies,
        slopedCeilings: state.slopedCeilings,
        annotations: state.annotations,
      }
      return JSON.stringify(exportData, null, 2)
    },

    exportPNG: (canvas: HTMLCanvasElement) => {
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob)
          const a = document.createElement("a")
          a.href = url
          a.download = `kitchen-plan-${Date.now()}.png`
          a.click()
          URL.revokeObjectURL(url)
        }
      })
    },

    loadFromJSON: (json: string) => {
      try {
        const data = JSON.parse(json)
        set({
          room: data.room,
          placedItems: data.placedItems || [],
          waterSupplies: data.waterSupplies || [],
          slopedCeilings: data.slopedCeilings || [],
          annotations: data.annotations || [],
        })
        get().saveToHistory()
      } catch (error) {
        console.error("Failed to load JSON:", error)
      }
    },

    clearAllItems: () => {
      console.log("[v0] Clearing all items and water supplies")
      set({ placedItems: [], waterSupplies: [], slopedCeilings: [] })
      get().saveToHistory()
    },

    /** Nudge any overlapping items apart (used when a saved design is loaded). */
    separateOverlaps: () => {
      const { room, placedItems } = get()
      if (!room || placedItems.length < 2) return
      const separated = separateOverlappingItems(room, placedItems)
      if (
        separated.some(
          (item, index) =>
            item.x !== placedItems[index].x || item.y !== placedItems[index].y,
        )
      ) {
        set({ placedItems: separated })
      }
    },

    /** Fresh design: clears every element, annotation, slope and view setting. */
    resetProject: () => {
      const shape = get().room?.shape ?? "open-l"
      set({
        room: {
          shape,
          width: 4000,
          height: 4000,
          name: "Area 1",
          type: "Kitchen",
          floorHeight: 0,
          ceilingHeight: 2500,
          area: 16,
        },
        placedItems: [],
        waterSupplies: [],
        slopedCeilings: [],
        annotations: [],
        selectedItemId: null,
        viewMode: "2d",
        zoom: 1,
        activeTool: "select",
        showSearchPanel: false,
        showAreaPanel: false,
        showPriceBreakdown: false,
        showProductList: false,
        showMeasurePanel: false,
        measureMode: false,
        measureSelection: [],
        showDesignCheck: false,
        showAnnotations: false,
        showPhotoStudio: false,
        showViewModeOptions: false,
        showWaterSupplyModal: false,
        showSuggestionsModal: false,
        showRoomShapeModal: false,
        cameraAction: null,
        history: [],
        historyIndex: -1,
      })
    },
    }),
    {
      name: "kitchen-planner-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        room: state.room,
        placedItems: state.placedItems,
        waterSupplies: state.waterSupplies,
        slopedCeilings: state.slopedCeilings,
        annotations: state.annotations,
        viewMode: state.viewMode,
        zoom: state.zoom,
        showGrid: state.showGrid,
        showDimensions: state.showDimensions,
      }),
      skipHydration: true,
    },
  ),
)
