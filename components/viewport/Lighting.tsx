"use client";

import type { QrThemeId } from "@/types/editor";

interface LightingProps {
  isQrView: boolean;
  boardSpan: number;
  themeId: QrThemeId;
}

export function Lighting({ isQrView, boardSpan, themeId }: LightingProps) {
  if (isQrView) {
    return <ambientLight intensity={1.0} />;
  }

  const shadowExtent = Math.max(26, boardSpan * 0.72);

  return (
    <>
      {/* Serene misty Song-dynasty dawn sky & jade river bounce fill */}
      <hemisphereLight args={["#F5F7F2", "#697D79", 1.05]} />

      {/* Warm morning sun low behind the eastern karst peaks */}
      <directionalLight
        position={[-boardSpan * 0.65, boardSpan * 1.05, -boardSpan * 0.75]}
        intensity={1.65}
        color="#FFF3DF"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={2}
        shadow-camera-far={boardSpan * 4.5}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-bias={-0.0004}
      />

      {/* Soft front-right dawn fill so front eaves & blossoms read cleanly */}
      <directionalLight
        position={[boardSpan * 0.8, boardSpan * 0.55, boardSpan * 0.9]}
        intensity={0.75}
        color="#F8EFE2"
      />

      {/* Subtle warm interior lantern glow inside the Riverside Tea Pagoda */}
      {themeId === "pagoda" && (
        <pointLight
          position={[0, 4.2, 0]}
          intensity={14}
          distance={18}
          decay={2}
          color="#F7B966"
        />
      )}
    </>
  );
}
