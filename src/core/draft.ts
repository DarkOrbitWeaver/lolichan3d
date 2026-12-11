import { validate, type Project, type Dab } from "./document";
import { digest } from "./revisions";
export interface StrokeDraft {
  baseHash: string;
  object: string;
  layer: string;
  dabs: Dab[];
}
const hashes = new WeakMap<Project, Promise<string>>();
export function projectHash(p: Project) {
  let h = hashes.get(p);
  if (!h) {
    h = digest(JSON.stringify(p));
    hashes.set(p, h);
  }
  return h;
}
export async function makeDraft(
  p: Project,
  object: string,
  layer: string,
  dabs: Dab[],
): Promise<StrokeDraft> {
  return { baseHash: await projectHash(p), object, layer, dabs };
}
export async function applyDraft(
  p: Project,
  value: unknown,
): Promise<Project | null> {
  const d = value as StrokeDraft;
  if (
    !d ||
    typeof d.baseHash !== "string" ||
    typeof d.object !== "string" ||
    typeof d.layer !== "string" ||
    !Array.isArray(d.dabs) ||
    !d.dabs.length ||
    d.dabs.length > 10000
  )
    return null;
  if ((await projectHash(p)) !== d.baseHash) return null;
  const o = p.objects.find((o) => o.id === d.object),
    l = o?.layers.find((l) => l.id === d.layer);
  if (!l || l.locked || !l.visible || !o?.visible) return null;
  try {
    return validate({
      ...p,
      objects: p.objects.map((o) =>
        o.id === d.object
          ? {
              ...o,
              layers: o.layers.map((l) =>
                l.id === d.layer ? { ...l, dabs: [...l.dabs, ...d.dabs] } : l,
              ),
            }
          : o,
      ),
    });
  } catch {
    return null;
  }
}
