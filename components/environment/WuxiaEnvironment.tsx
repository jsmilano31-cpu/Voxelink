"use client";

import { DistantRiversidePagoda } from "./DistantRiversidePagoda";
import { InkWashMountains } from "./InkWashMountains";
import { InkWashSky } from "./InkWashSky";
import { MistyRiver } from "./MistyRiver";
import { TeaDockAndAtmosphere } from "./TeaDockAndAtmosphere";

interface WuxiaEnvironmentProps {
  visible: boolean;
  matrixSpan: number;
}

/**
 * Composes the serene Song-Dynasty Ink-Wash Dawn riverside world:
 * Sky gradient + 3 layered karst mountain ranges + shimmering misty river +
 * distant cliffside pagoda silhouette + cantilevered riverside tea dock & bamboo.
 * Tagged `excludeFromQrCapture` so overhead jsQR capture & QR PNG stay pure.
 */
export function WuxiaEnvironment({
  visible,
  matrixSpan,
}: WuxiaEnvironmentProps) {
  return (
    <group visible={visible} userData={{ excludeFromQrCapture: true }}>
      <InkWashSky />
      <InkWashMountains />
      <MistyRiver matrixSpan={matrixSpan} />
      <DistantRiversidePagoda />
      <TeaDockAndAtmosphere matrixSpan={matrixSpan} />
    </group>
  );
}
