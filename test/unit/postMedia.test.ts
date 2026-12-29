import { describe, expect, it } from "vitest";
import { clock, isVideoUrl, MAX_VIDEO_BYTES, videoAdvice, videoProblem, videoType } from "../../src/os/social/postMedia";

const t = (en: string) => en;
const tall = { seconds: 15, width: 1080, height: 1920, bytes: 5_000_000 };

describe("a video is checked before it is uploaded", () => {
  it("a normal phone video passes for a Reel and a Story", () => {
    expect(videoProblem(tall, "reel", true, t)).toBeNull();
    expect(videoProblem(tall, "story", true, t)).toBeNull();
  });
  it("says what is wrong: size, too short, too long for the kind", () => {
    expect(videoProblem({ ...tall, bytes: MAX_VIDEO_BYTES + 1 }, "reel", false, t)).toContain("50 MB");
    expect(videoProblem({ ...tall, seconds: 2.4 }, "reel", false, t)).toContain("at least 3 seconds");
    expect(videoProblem({ ...tall, seconds: 75 }, "reel", false, t)).toBeNull();
    expect(videoProblem({ ...tall, seconds: 75 }, "story", false, t)).toContain("60 seconds");
    expect(videoProblem({ ...tall, seconds: 90.03 }, "reel", false, t)).toBeNull();
    expect(videoProblem({ ...tall, seconds: 95 }, "reel", false, t)).toContain("90 seconds");
  });
  it("a wide video is stopped for Facebook only, and Instagram gets advice", () => {
    const wide = { ...tall, width: 1920, height: 1080 };
    expect(videoProblem(wide, "reel", true, t)).toContain("Turn Facebook off");
    expect(videoProblem(wide, "reel", false, t)).toBeNull();
    expect(videoAdvice(wide, t)).toContain("empty space");
    expect(videoAdvice(tall, t)).toBeNull();
  });
  it("knows videos by address and by file", () => {
    expect(isVideoUrl("https://x.test/a.MP4?v=1")).toBe(true);
    expect(isVideoUrl("https://x.test/a.jpg")).toBe(false);
    expect(videoType({ name: "IMG_1.MOV", type: "" } as File)).toBe("video/quicktime");
    expect(videoType({ name: "a.webm", type: "video/webm" } as File)).toBeNull();
    expect(clock(75.4)).toBe("1:15");
  });
});
