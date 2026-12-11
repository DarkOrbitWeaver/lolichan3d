import { describe, it, expect } from "vitest";
import { fresh } from "../src/core/document";
import {
  digest,
  newestValid,
  decodeRevision,
  type Revision,
} from "../src/core/revisions";
async function rec(number: number): Promise<Revision> {
  const p = fresh();
  p.name = "Revision " + number;
  const json = JSON.stringify(p);
  return {
    id: "project",
    number,
    created: 0,
    json,
    sha256: await digest(json),
  };
}
describe("recovery checkpoints", () => {
  it("recovers newest valid revision after corruption", async () => {
    const old = await rec(1),
      latest = await rec(2);
    latest.json += "broken";
    const r = await newestValid([old, latest]);
    expect(r.project.name).toBe("Revision 1");
    expect(r.recovered).toBe(true);
  });
  it("rejects all corrupt revisions", async () => {
    const r = await rec(1);
    r.sha256 = "wrong";
    await expect(newestValid([r])).rejects.toThrow();
  });
  it("rejects invalid schema even with valid checksum", async () => {
    const r = await rec(1);
    r.json = "{}";
    r.sha256 = await digest(r.json);
    await expect(decodeRevision(r)).rejects.toThrow();
  });
  it("chooses latest revision, including undo state", async () => {
    const a = await rec(1),
      b = await rec(2);
    expect((await newestValid([b, a])).project.name).toBe("Revision 2");
  });
});
