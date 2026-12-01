import { darken, getContrastRatio, lighten } from "@mui/material/styles";

/** Keep the chosen hue, adjusting text accents for the page's two surfaces. */
export function companyBrand(color: string) {
  const base = /^#[0-9a-f]{6}$/i.test(color) ? color : "#203c78";
  function readable(dark: boolean) {
    const surfaces = dark ? ["#0e1626", "#172238"] : ["#f7f9fc", "#ffffff"];
    let accent = base;
    for (let step = 0; step < 40; step++) {
      if (surfaces.every((surface) => getContrastRatio(accent, surface) >= 4.6))
        break;
      accent = dark ? lighten(accent, 0.12) : darken(accent, 0.12);
    }
    return accent;
  }
  return { base, light: readable(false), dark: readable(true) };
}
