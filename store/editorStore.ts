import { create } from "zustand";
import {
  DEFAULT_ERROR_CORRECTION_LEVEL,
  DEFAULT_QUIET_ZONE,
} from "@/engine/qr/qrOptions";
import type { EditorState } from "@/types/editor";

export const DEFAULT_PAYLOAD = "https://voxelink.studio/pagoda";

export const useEditorStore = create<EditorState>((set) => ({
  payload: DEFAULT_PAYLOAD,
  selectedThemeId: "pagoda",
  selectedView: "3d",
  cameraResetToken: 0,
  errorCorrectionLevel: DEFAULT_ERROR_CORRECTION_LEVEL,
  quietZone: DEFAULT_QUIET_ZONE,

  generationStatus: "idle",
  validationStatus: "not-tested",
  validationResult: null,
  matrixSummary: null,
  errorMessage: null,

  setPayload: (payload) => set({ payload }),
  setThemeId: (selectedThemeId) => set({ selectedThemeId }),
  setView: (selectedView) => set({ selectedView }),
  triggerCameraReset: () =>
    set((state) => ({ cameraResetToken: state.cameraResetToken + 1 })),
  setErrorCorrectionLevel: (errorCorrectionLevel) =>
    set({ errorCorrectionLevel }),
  setQuietZone: (quietZone) => set({ quietZone }),
  setGenerationResult: ({
    status,
    matrixSummary,
    validationStatus,
    validationResult,
    errorMessage,
  }) =>
    set({
      generationStatus: status,
      matrixSummary,
      validationStatus,
      validationResult,
      errorMessage,
    }),
}));
