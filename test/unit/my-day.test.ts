import { describe, expect, it } from "vitest";
import { tilesFor } from "../../src/features/work/MyDay";

const keys = (today: object | null, modules: string[]) => tilesFor(today as any, modules).map((t) => t.key);

describe("my day: what each person sees", () => {
  it("shows only what the server gave and the person can open", () => {
    expect(keys({ myOpenTasks: 1, activeDeliveries: 2 }, ["tasks", "deliveries", "attendance"])).toEqual(["myOpenTasks", "activeDeliveries"]);
    expect(keys({ myOpenTasks: 1, lowStock: 4 }, ["tasks"])).toEqual(["myOpenTasks"]);
  });
  it("mentions late tasks only when there are some, and first", () => {
    expect(keys({ myOpenTasks: 3, myOverdueTasks: 0 }, ["tasks"])).toEqual(["myOpenTasks"]);
    expect(keys({ myOpenTasks: 3, myOverdueTasks: 2 }, ["tasks"])).toEqual(["myOverdueTasks", "myOpenTasks"]);
  });
  it("is empty, not wrong, before the numbers arrive", () => expect(keys(null, ["tasks"])).toEqual([]));
});
