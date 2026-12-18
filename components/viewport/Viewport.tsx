"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const DynamicViewportCanvas = dynamic(
  () => import("./ViewportCanvas").then((mod) => mod.ViewportCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="wuxia-mist-backdrop flex h-full w-full items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-stone-500" />
      </div>
    ),
  },
);

export function Viewport() {
  return <DynamicViewportCanvas />;
}
