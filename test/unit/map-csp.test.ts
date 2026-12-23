import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mapCsp } from "../../src/components/maps/mapHosts";

describe("maps and the production security policy", () => {
  it("allows every map address the code uses", () => {
    expect(mapCsp()).toEqual({
      connect: "https://tiles.openfreemap.org https://nominatim.openstreetmap.org",
      img: "https://tiles.openfreemap.org https://tile.openstreetmap.org",
    });
    expect(mapCsp("https://maps.example.com/style.json").connect).toContain("https://maps.example.com");
  });
  it("keeps map addresses in one file", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.endsWith("mapHosts.ts"));
    const strays = files.filter((f) => /https:\/\/(tiles?|nominatim)\.open/.test(readFileSync(join("src", f), "utf8")));
    expect(strays).toEqual([]);
  });
});
