import { validate, type Project } from "./document";
export interface Revision {
  id: string;
  number: number;
  created: number;
  json: string;
  sha256: string;
}
export async function digest(text: string | Uint8Array): Promise<string> {
  const bytes =
    typeof text === "string"
      ? new TextEncoder().encode(text)
      : new Uint8Array(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function decodeRevision(record: Revision): Promise<Project> {
  if (
    !record ||
    typeof record.json !== "string" ||
    record.json.length > 40 * 1024 * 1024 ||
    (await digest(record.json)) !== record.sha256
  )
    throw Error("Artwork checksum mismatch.");
  return validate(JSON.parse(record.json));
}
export async function newestValid(
  records: Revision[],
): Promise<{ project: Project; revision: Revision; recovered: boolean }> {
  const sorted = [...records].sort((a, b) => b.number - a.number);
  for (let i = 0; i < sorted.length; i++) {
    try {
      return {
        project: await decodeRevision(sorted[i]),
        revision: sorted[i],
        recovered: i !== 0,
      };
    } catch {}
  }
  throw Error(
    "No valid saved revision. Your original files have been retained.",
  );
}
