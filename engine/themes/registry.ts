import { buildPagodaSculpture } from "./pagoda/buildPagodaSculpture";
import { buildBlossomTreeSculpture } from "./tree/buildBlossomTreeSculpture";
import type { ThemeDefinition } from "./themeTypes";
import type { QrThemeId } from "@/types/editor";

const PAGODA_THEME: ThemeDefinition = {
  id: "pagoda",
  name: "Pagoda",
  subtitle: "Riverside Tea Pavilion",
  buildSculpture: buildPagodaSculpture,
  getCameraPresets(bounds) {
    const span = Math.max(bounds.matrixSpan, 29);
    return {
      perspective: {
        position: [span * 1.18, span * 0.78, span * 1.24],
        target: [0, Math.max(bounds.height * 0.34, 4.5), 0],
      },
    };
  },
};

const TREE_THEME: ThemeDefinition = {
  id: "tree",
  name: "Blossom Tree",
  subtitle: "Ancient Riverside Plum Tree",
  buildSculpture: buildBlossomTreeSculpture,
  getCameraPresets(bounds) {
    const span = Math.max(bounds.matrixSpan, 29);
    return {
      perspective: {
        position: [span * 1.16, span * 0.74, span * 1.22],
        target: [0, Math.max(bounds.height * 0.36, 4.8), 0],
      },
    };
  },
};

const THEME_MAP: Record<QrThemeId, ThemeDefinition> = {
  pagoda: PAGODA_THEME,
  tree: TREE_THEME,
};

export function getQrTheme(themeId: QrThemeId): ThemeDefinition {
  return THEME_MAP[themeId] ?? PAGODA_THEME;
}

export function listQrThemes(): ThemeDefinition[] {
  return [PAGODA_THEME, TREE_THEME];
}
