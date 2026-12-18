"use client";

import { useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { AlertTriangle } from "lucide-react";
import { useEditorStore } from "@/store/editorStore";
import { Scene } from "./Scene";

export function ViewportCanvas() {
  const generationStatus = useEditorStore((s) => s.generationStatus);
  const errorMessage = useEditorStore((s) => s.errorMessage);
  const [contextLost, setContextLost] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    const handleVisibility = () => {
      setPageVisible(!document.hidden);
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return (
    <div className="wuxia-mist-backdrop relative h-full w-full overflow-hidden">
      <Canvas
        shadows
        frameloop={pageVisible ? "always" : "never"}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          const domElement = gl.domElement;
          domElement.addEventListener("webglcontextlost", (event) => {
            event.preventDefault();
            setContextLost(true);
          });
          domElement.addEventListener("webglcontextrestored", () => {
            setContextLost(false);
          });
        }}
      >
        <Scene />
      </Canvas>

      {generationStatus === "error" && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#E8EDE7]/80 p-6 text-center backdrop-blur-xs">
          <AlertTriangle className="h-7 w-7 text-rose-700" />
          <p className="max-w-sm text-xs font-medium text-stone-800">
            {errorMessage}
          </p>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#E8EDE7]/92 p-6 text-center">
          <AlertTriangle className="h-7 w-7 text-amber-700" />
          <p className="text-sm font-medium text-stone-900">
            WebGL Context Lost
          </p>
        </div>
      )}
    </div>
  );
}
