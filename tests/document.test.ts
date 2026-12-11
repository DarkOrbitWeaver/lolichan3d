import { describe, it, expect } from "vitest";
import { fresh, validate, model, layer } from "../src/core/document";
import { History } from "../src/core/history";
describe("document model", () => {
  it("round trips editable artwork", () => {
    const p = fresh();
    p.objects.push(model("bowl"));
    p.objects[0].layers.push(layer());
    expect(validate(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
  it("rejects invalid versions and transform", () => {
    expect(() => validate({ version: 2 })).toThrow();
    const p = fresh();
    p.objects[0].scale[0] = 0;
    expect(() => validate(p)).toThrow();
  });
  it("rejects invalid marks", () => {
    const p = fresh();
    p.objects[0].layers[0].dabs.push({
      u: 0,
      v: 0,
      size: 1,
      color: "#ffffff",
      opacity: 1,
      erase: false,
    });
    expect(() => validate(p)).toThrow();
  });
});
describe("history", () => {
  it("undoes, redoes and clears redo after divergent edits", () => {
    const h = new History(0, 2);
    h.commit(1);
    h.commit(2);
    h.commit(3);
    expect(h.undo()).toBe(2);
    expect(h.undo()).toBe(1);
    expect(h.undo()).toBe(1);
    expect(h.redo()).toBe(2);
    h.commit(4);
    expect(h.canRedo).toBe(false);
    expect(h.current).toBe(4);
  });
});
