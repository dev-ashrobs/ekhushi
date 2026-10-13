import type { TemplateKey } from "./flow";

/**
 * The real colours each microsite is built from. The occasion list shows these
 * as swatches so people choose by seeing, and the live preview paints itself
 * with them — a gift picker where every option looks identical is not a picker.
 */
export const PALETTES: Record<TemplateKey, { pal: [string, string, string]; ink: string; label: string }> = {
  his_birthday_candlelit: { pal: ["#14161F", "#FFB454", "#C9A227"], ink: "#F4EDE2", label: "Candlelit" },
  her_birthday_blush: { pal: ["#FDEBEA", "#C2185B", "#D4A24C"], ink: "#7A2E45", label: "Blush" },
  couple_anniversary: { pal: ["#0F2830", "#FF7A66", "#F2B872"], ink: "#F2EDE4", label: "Counted" },
  surprise_dabba: { pal: ["#E8EEF2", "#93304A", "#E8A33D"], ink: "#1F2A44", label: "Dabba" },
  mum_garden: { pal: ["#FDF6F0", "#A54A63", "#6E8B6A"], ink: "#4A3A3F", label: "Garden" },
  dad_comic: { pal: ["#F6EFE0", "#C4241C", "#F2B01E"], ink: "#16213E", label: "Comic" },
  parents_anniversary: { pal: ["#FDF6E9", "#9B1B30", "#D4A73C"], ink: "#2E2419", label: "Phere" },
  brother_gully: { pal: ["#0F2E22", "#F5A524", "#B5232B"], ink: "#F3EDDF", label: "Gully" },
  sister_mehendi: { pal: ["#2E1020", "#F2A93B", "#E86A8A"], ink: "#F5E6E9", label: "Mehendi" },
  festival_dussehra:  { pal: ["#FFF4DC", "#C2560E", "#8A6410"], ink: "#3A2008", label: "Dussehra" },
  /* The three colours the Chhath page is actually built from: the cream it
     is read on, the sun it is about, and the river it stands in. */
  festival_chhath:    { pal: ["#FFF6E6", "#BF2E0B", "#1F6F7A"], ink: "#40180A", label: "Chhath" },
  special_her_subah:  { pal: ["#FFF7EE", "#C2561F", "#9A6B14"], ink: "#33261F", label: "Subah" },
  special_him_chhat:  { pal: ["#101827", "#F2A74B", "#7FA7D4"], ink: "#E9E4DA", label: "Chhat" },
  both_parents_crayon: { pal: ["#FFF8EC", "#C2381F", "#F5B301"], ink: "#3A3226", label: "Crayon" },
};
