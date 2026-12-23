/**
 * Every outside address the maps use. The production Content-Security-Policy
 * (vite.config.ts) is built from this list, so a map cannot work in development and
 * be blocked once it is live.
 */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const PLACE_SEARCH_URL = "https://nominatim.openstreetmap.org/search";

const origin = (url: string) => new URL(url.replace(/[{}]/g, "")).origin;
/** @param styleUrl VITE_MAP_STYLE_URL, when a deployment uses its own map style. */
export const mapCsp = (styleUrl?: string) => {
  const style = origin(styleUrl || MAP_STYLE_URL);
  return { connect: `${style} ${origin(PLACE_SEARCH_URL)}`, img: `${style} ${origin(TILE_URL)}` };
};
