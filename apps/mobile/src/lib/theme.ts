import { BRAND } from "@ijp/shared";

/** Premium industrial: black and white with INKJETPRINT green. Minimal text. */
export const C = {
  ...BRAND.colours,
  bg: "#FFFFFF",
  bgAlt: "#F4F4F4",
  card: "#FFFFFF",
  text: "#161616",
  muted: "#666666",
  faint: "#9A9A9A",
  border: "#E2E2E2",
  dark: "#141414",
  status: {
    printing: "#78BE20",
    idle: "#8A8A8A",
    alarm: "#D64545",
    not_reachable: "#E8A317",
    not_checked: "#BDBDBD",
  } as Record<string, string>,
};

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const R = { sm: 6, md: 10, lg: 16, pill: 999 };
export const F = { h1: 26, h2: 20, h3: 17, body: 15, small: 13, tiny: 11 };
