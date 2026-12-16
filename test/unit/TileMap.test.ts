import { describe, expect, it } from "vitest";
import { fit, project, unproject } from "../../src/components/maps/TileMap";

describe("TileMap projection", () => {
  it("round-trips a Cairo coordinate at street zoom", () => {
    const p = { lat: 30.0444, lng: 31.2357 };
    const q = project(p, 15);
    const back = unproject(q.x, q.y, 15);
    expect(back.lat).toBeCloseTo(p.lat, 6);
    expect(back.lng).toBeCloseTo(p.lng, 6);
  });

  it("puts lat/lng 0,0 in the middle of the world", () => {
    const q = project({ lat: 0, lng: 0 }, 1);
    expect(q.x).toBeCloseTo(256);
    expect(q.y).toBeCloseTo(256);
  });
});

describe("TileMap fit", () => {
  const shop = { lat: 29.96, lng: 31.103 };
  const customer = { lat: 30.0626, lng: 31.2197 };

  it("frames a single pin at street level", () => {
    expect(fit([shop], [], 600, 300)).toEqual({ center: shop, zoom: 15 });
  });

  it("zooms out until shop and customer both fit, centred between them", () => {
    const v = fit([shop, customer], [], 600, 300);
    expect(v.zoom).toBeLessThan(15);
    expect(v.zoom).toBeGreaterThan(8);
    for (const p of [shop, customer]) {
      const c = project(v.center, v.zoom), q = project(p, v.zoom);
      expect(Math.abs(q.x - c.x)).toBeLessThanOrEqual(300 - 56);
      expect(Math.abs(q.y - c.y)).toBeLessThanOrEqual(150 - 56);
    }
  });

  it("keeps a geofence circle fully in view", () => {
    const v = fit([], [{ id: "g", lat: shop.lat, lng: shop.lng, radiusM: 2000 }], 400, 300);
    expect(v.zoom).toBeLessThanOrEqual(13);
  });
});
