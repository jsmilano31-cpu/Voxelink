"use client";

import { Viewport } from "@/components/viewport/Viewport";
import { MinimalFloatingBar } from "./MinimalFloatingBar";

export function AppShell() {
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <Viewport />
      <MinimalFloatingBar />
    </main>
  );
}
