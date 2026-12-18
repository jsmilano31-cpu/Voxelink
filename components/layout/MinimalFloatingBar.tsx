"use client";

import { useEffect, useRef, useState } from "react";
import {
  Box,
  QrCode,
  Download,
  FileBox,
  Image as ImageIcon,
  Loader2,
  Landmark,
  Trees,
} from "lucide-react";
import { sceneController } from "@/engine/camera/sceneController";
import { downloadModelGlb } from "@/engine/export/exportGlb";
import {
  downloadCreatureViewPng,
  downloadQrViewPng,
} from "@/engine/export/exportPng";
import { useEditorStore } from "@/store/editorStore";

const DEBOUNCE_MS = 140;

/**
 * Minimal translucent Xuan-paper floating dock — keeps >95% of the screen pure
 * Wuxia riverside 3D scene while giving instant access to URL input, Pagoda/Tree
 * switching, smooth 3D↔QR scan reveal, and clean exports.
 */
export function MinimalFloatingBar() {
  const payload = useEditorStore((s) => s.payload);
  const setPayload = useEditorStore((s) => s.setPayload);
  const selectedThemeId = useEditorStore((s) => s.selectedThemeId);
  const setThemeId = useEditorStore((s) => s.setThemeId);
  const selectedView = useEditorStore((s) => s.selectedView);
  const setView = useEditorStore((s) => s.setView);
  const generationStatus = useEditorStore((s) => s.generationStatus);
  const validationStatus = useEditorStore((s) => s.validationStatus);
  const validationResult = useEditorStore((s) => s.validationResult);

  const [draft, setDraft] = useState(payload);
  const [prevStorePayload, setPrevStorePayload] = useState(payload);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  if (payload !== prevStorePayload) {
    setPrevStorePayload(payload);
    setDraft(payload);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleInputChange = (value: string) => {
    setDraft(value);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setPayload(value);
      timerRef.current = null;
    }, DEBOUNCE_MS);
  };

  const isQrView = selectedView === "qr";
  const canExport = generationStatus === "ready" && !exporting;

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const handleExport = async (kind: "glb" | "qr-png" | "3d-png") => {
    setMenuOpen(false);
    const handle = sceneController.getHandle();
    if (!handle) return;

    setExporting(true);
    try {
      if (kind === "glb") {
        const res = await downloadModelGlb(handle.model);
        notify(`Saved ${res.filename}`);
      } else if (kind === "qr-png") {
        await downloadQrViewPng(handle.gl, handle.scene, handle.model);
        notify("Saved verified QR PNG");
      } else {
        await downloadCreatureViewPng(handle.gl, handle.scene, handle.model);
        notify("Saved 3D Scene PNG");
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex flex-col items-center gap-2 px-4">
      {toast && (
        <div
          role="status"
          className="pointer-events-auto rounded-full bg-[#1C252B]/90 px-3.5 py-1 text-[11px] font-medium text-[#FAF7F0] shadow-lg backdrop-blur-md"
        >
          {toast}
        </div>
      )}

      <div className="pointer-events-auto relative flex w-full max-w-lg items-center gap-1.5 rounded-full border border-[#1C252B]/12 bg-[#FAF7F0]/80 p-1.5 pl-3.5 shadow-xl shadow-[#1C252B]/10 backdrop-blur-xl">
        <span
          title={
            validationStatus === "valid"
              ? `Verified scannable QR: ${validationResult?.decodedText ?? ""}`
              : validationStatus === "invalid"
                ? validationResult?.error ?? "QR decode failed"
                : "Checking QR"
          }
          className="flex shrink-0 items-center gap-1.5"
        >
          <span
            className={`h-2 w-2 rounded-full transition-colors ${
              validationStatus === "valid"
                ? "bg-emerald-600"
                : validationStatus === "invalid"
                  ? "bg-rose-600"
                  : "bg-stone-400"
            }`}
          />
          {isQrView && validationStatus === "valid" && (
            <span className="hidden font-mono text-[10px] font-semibold uppercase tracking-wide text-emerald-700 sm:inline">
              Scan Ready
            </span>
          )}
        </span>

        <input
          type="text"
          value={draft}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Enter URL or text..."
          spellCheck={false}
          aria-label="QR URL or text payload"
          className="min-w-0 flex-1 bg-transparent text-xs text-[#1C252B] placeholder:text-stone-400 focus:outline-none"
        />

        {/* Compact 2-way architectural / botanical theme toggle */}
        <div
          className="flex shrink-0 items-center rounded-full bg-[#1C252B]/6 p-0.5"
          role="group"
          aria-label="Sculpture theme"
        >
          <button
            type="button"
            onClick={() => setThemeId("pagoda")}
            aria-pressed={selectedThemeId === "pagoda"}
            title="Riverside Tea Pagoda"
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              selectedThemeId === "pagoda"
                ? "bg-white text-[#1C252B] shadow-xs"
                : "text-stone-600 hover:text-[#1C252B]"
            }`}
          >
            <Landmark className="h-3 w-3" />
            <span className="hidden sm:inline">Pagoda</span>
          </button>

          <button
            type="button"
            onClick={() => setThemeId("tree")}
            aria-pressed={selectedThemeId === "tree"}
            title="Ancient Plum Blossom Tree"
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              selectedThemeId === "tree"
                ? "bg-white text-[#1C252B] shadow-xs"
                : "text-stone-600 hover:text-[#1C252B]"
            }`}
          >
            <Trees className="h-3 w-3" />
            <span className="hidden sm:inline">Tree</span>
          </button>
        </div>

        {/* Smooth 3D <-> Ink-on-Rice-Paper QR reveal */}
        <button
          type="button"
          onClick={() => setView(isQrView ? "3d" : "qr")}
          title={
            isQrView
              ? "Unfold 3D riverside scene"
              : "Reveal scannable Ink-on-Rice-Paper QR"
          }
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
            isQrView
              ? "bg-[#161D22] text-[#FAF7F0]"
              : "bg-[#1C252B]/10 text-[#1C252B] hover:bg-[#1C252B]/18"
          }`}
        >
          {isQrView ? (
            <>
              <Box className="h-3.5 w-3.5" />
              <span>3D</span>
            </>
          ) : (
            <>
              <QrCode className="h-3.5 w-3.5" />
              <span>QR</span>
            </>
          )}
        </button>

        {/* Minimal Export popover */}
        <div className="relative">
          <button
            type="button"
            disabled={!canExport}
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Export"
            aria-expanded={menuOpen}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1C252B]/10 text-[#1C252B] transition hover:bg-[#1C252B]/18 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
          </button>

          {menuOpen && canExport && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
              />
              <div
                role="menu"
                className="absolute right-0 bottom-11 z-50 w-44 rounded-2xl border border-[#1C252B]/12 bg-[#FAF7F0]/95 p-1.5 shadow-2xl backdrop-blur-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport("glb")}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-[#1C252B] transition hover:bg-[#1C252B]/8"
                >
                  <FileBox className="h-3.5 w-3.5 text-stone-600" />
                  <span>3D Model (.GLB)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport("qr-png")}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-[#1C252B] transition hover:bg-[#1C252B]/8"
                >
                  <QrCode className="h-3.5 w-3.5 text-stone-600" />
                  <span>Scannable QR (.PNG)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport("3d-png")}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-[#1C252B] transition hover:bg-[#1C252B]/8"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-stone-600" />
                  <span>3D Scene (.PNG)</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
