import type { QrErrorCorrectionLevel } from "@/engine/qr/qrTypes";
import type { QrValidationResult } from "@/engine/validation/validateQrBuffer";

export type QrThemeId = "pagoda" | "tree";

export type ViewMode = "3d" | "qr";

export type GenerationStatus = "idle" | "generating" | "ready" | "error";

export type ValidationStatus = "not-tested" | "valid" | "invalid";

export interface QrMatrixSummary {
  size: number;
  version: number;
  quietZone: number;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  darkModuleCount: number;
  totalModuleCount: number;
}

export interface EditorState {
  payload: string;
  selectedThemeId: QrThemeId;
  selectedView: ViewMode;
  cameraResetToken: number;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  quietZone: number;

  generationStatus: GenerationStatus;
  validationStatus: ValidationStatus;
  validationResult: QrValidationResult | null;
  matrixSummary: QrMatrixSummary | null;
  errorMessage: string | null;

  setPayload: (payload: string) => void;
  setThemeId: (themeId: QrThemeId) => void;
  setView: (view: ViewMode) => void;
  triggerCameraReset: () => void;
  setErrorCorrectionLevel: (level: QrErrorCorrectionLevel) => void;
  setQuietZone: (quietZone: number) => void;
  setGenerationResult: (params: {
    status: GenerationStatus;
    matrixSummary: QrMatrixSummary | null;
    validationStatus: ValidationStatus;
    validationResult: QrValidationResult | null;
    errorMessage: string | null;
  }) => void;
}
