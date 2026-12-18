"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { WuxiaEnvironment } from "@/components/environment/WuxiaEnvironment";
import { sceneController } from "@/engine/camera/sceneController";
import { disposeGeneratedModel } from "@/engine/geometry/disposeModel";
import type { ModelBounds, QrSceneModel } from "@/engine/geometry/geometryTypes";
import { QR_PAPER_HEX, setQrValidationRenderMode } from "@/engine/geometry/materials";
import { createQrMatrix } from "@/engine/qr/createQrMatrix";
import { QrGenerationError, type QrMatrix } from "@/engine/qr/qrTypes";
import { buildQrSceneModel } from "@/engine/themes/buildQrSceneModel";
import { validateRendered3dQrMultiRes } from "@/engine/validation/validateRenderedQr";
import { useEditorStore } from "@/store/editorStore";
import { CameraController } from "./CameraController";
import { Lighting } from "./Lighting";

const FALLBACK_BOUNDS: ModelBounds = {
  width: 37,
  height: 15,
  depth: 37,
  matrixSpan: 29,
  baseHeight: 0.9,
};

interface MatrixAttempt {
  matrix: QrMatrix | null;
  darkModuleCount: number;
  errorMessage: string | null;
}

export function Scene() {
  const payload = useEditorStore((s) => s.payload);
  const selectedThemeId = useEditorStore((s) => s.selectedThemeId);
  const errorCorrectionLevel = useEditorStore((s) => s.errorCorrectionLevel);
  const quietZone = useEditorStore((s) => s.quietZone);
  const selectedView = useEditorStore((s) => s.selectedView);
  const setGenerationResult = useEditorStore((s) => s.setGenerationResult);

  const { gl, scene } = useThree();
  const wantQr = selectedView === "qr";

  // Smooth 0 (3D Wuxia scene) -> 1 (calibrated Ink-on-Rice-Paper QR) reveal morph
  const morphRef = useRef(0);
  const modelRef = useRef<QrSceneModel | null>(null);
  const [qrLockedVisual, setQrLockedVisual] = useState(false);

  const matrixAttempt = useMemo<MatrixAttempt>(() => {
    try {
      const matrix = createQrMatrix(payload, {
        errorCorrectionLevel,
        quietZone,
      });

      let darkModuleCount = 0;
      for (const row of matrix.modules) {
        for (const cell of row) {
          if (cell === 1) darkModuleCount += 1;
        }
      }

      return { matrix, darkModuleCount, errorMessage: null };
    } catch (err) {
      const message =
        err instanceof QrGenerationError || err instanceof Error
          ? err.message
          : "Failed to generate QR matrix.";
      return { matrix: null, darkModuleCount: 0, errorMessage: message };
    }
  }, [payload, errorCorrectionLevel, quietZone]);

  const model = useMemo<QrSceneModel | null>(() => {
    if (!matrixAttempt.matrix) return null;
    return buildQrSceneModel(matrixAttempt.matrix, {
      themeId: selectedThemeId,
      moduleSize: 1,
    });
  }, [matrixAttempt.matrix, selectedThemeId]);

  useEffect(() => {
    modelRef.current = model;
    return () => {
      modelRef.current = null;
      disposeGeneratedModel(model);
    };
  }, [model]);

  // Apply calibrated Ink-on-Rice-Paper QR materials once the smooth morph settles overhead.
  useEffect(() => {
    const current = modelRef.current;
    if (!current) return;
    setQrValidationRenderMode(current, qrLockedVisual);
    if (!qrLockedVisual) {
      current.sculptureLayer.scale.y = current.preservesOverheadQrGeometry
        ? 1
        : Math.max(0.001, 1 - morphRef.current);
    }
  }, [qrLockedVisual, model]);

  // Drive smooth 3D <-> QR reveal animation at 60fps without React re-renders per frame.
  // For the distorted Pagoda (preservesOverheadQrGeometry = true), the building stays
  // upright at full height as the camera glides overhead so its roofs align directly into the QR!
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const speed = 2.4;
    const current = modelRef.current;
    const shouldFold = current ? !current.preservesOverheadQrGeometry : true;

    if (wantQr && morphRef.current < 1) {
      morphRef.current = Math.min(1, morphRef.current + dt * speed);
      const t = morphRef.current;
      const smooth = t * t * (3 - 2 * t);
      if (current) {
        current.sculptureLayer.scale.y = shouldFold
          ? Math.max(0.001, 1 - smooth)
          : 1;
      }
      if (morphRef.current >= 0.99 && !qrLockedVisual) {
        setQrLockedVisual(true);
      }
    } else if (!wantQr) {
      if (qrLockedVisual) {
        setQrLockedVisual(false);
      }
      if (morphRef.current > 0) {
        morphRef.current = Math.max(0, morphRef.current - dt * speed);
        const t = morphRef.current;
        const smooth = t * t * (3 - 2 * t);
        if (current) {
          current.sculptureLayer.scale.y = shouldFold
            ? Math.max(0.001, 1 - smooth)
            : 1;
        }
      } else if (current && current.sculptureLayer.scale.y !== 1) {
        current.sculptureLayer.scale.y = 1;
      }
    }
  });

  const runValidation = useCallback(() => {
    if (!model || !matrixAttempt.matrix) return;

    const activeMatrix = matrixAttempt.matrix;
    const validationResult = validateRendered3dQrMultiRes(gl, scene, model, [
      8, 16,
    ]);

    setGenerationResult({
      status: "ready",
      matrixSummary: {
        size: activeMatrix.size,
        version: activeMatrix.version,
        quietZone: activeMatrix.quietZone,
        errorCorrectionLevel: activeMatrix.errorCorrectionLevel,
        darkModuleCount: matrixAttempt.darkModuleCount,
        totalModuleCount: activeMatrix.size * activeMatrix.size,
      },
      validationStatus: validationResult.valid ? "valid" : "invalid",
      validationResult,
      errorMessage: null,
    });
  }, [model, matrixAttempt, gl, scene, setGenerationResult]);

  useEffect(() => {
    if (!model) {
      sceneController.register(null);
      return;
    }
    sceneController.register({
      gl,
      scene,
      model,
      revalidate: runValidation,
    });
    return () => {
      sceneController.register(null);
    };
  }, [gl, scene, model, runValidation]);

  useEffect(() => {
    if (!model || !matrixAttempt.matrix) {
      setGenerationResult({
        status: "error",
        matrixSummary: null,
        validationStatus: "not-tested",
        validationResult: null,
        errorMessage: matrixAttempt.errorMessage,
      });
      return;
    }

    let cancelled = false;
    const frameId = requestAnimationFrame(() => {
      if (cancelled) return;
      runValidation();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
    };
  }, [model, matrixAttempt, runValidation, setGenerationResult]);

  const activeBounds = model?.bounds ?? FALLBACK_BOUNDS;
  const boardSpan = Math.max(activeBounds.width, activeBounds.depth);

  return (
    <>
      {qrLockedVisual ? (
        <color attach="background" args={[QR_PAPER_HEX]} />
      ) : (
        <fogExp2 attach="fog" args={["#E7EDE7", 0.0052]} />
      )}

      <CameraController
        bounds={activeBounds}
        themeId={selectedThemeId}
        isLockedQrMode={qrLockedVisual}
        isTransitioningToQr={wantQr && !qrLockedVisual}
      />

      <Lighting
        isQrView={qrLockedVisual}
        boardSpan={boardSpan}
        themeId={selectedThemeId}
      />

      <WuxiaEnvironment
        visible={!qrLockedVisual}
        matrixSpan={activeBounds.matrixSpan}
      />

      {model && <primitive object={model.group} />}
    </>
  );
}
