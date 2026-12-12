/** Read dimensions before allocating decoded pixels. Only PNG/JPEG are accepted. */
export function imageDimensions(bytes: Uint8Array): {
  width: number;
  height: number;
} {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (
    bytes.length >= 24 &&
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(12) === 0x49484452
  )
    return { width: v.getUint32(16), height: v.getUint32(20) };
  if (bytes.length > 4 && v.getUint16(0) === 0xffd8) {
    let i = 2;
    while (i + 4 < bytes.length) {
      if (bytes[i++] !== 255) break;
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (i + 2 > bytes.length) break;
      const size = v.getUint16(i);
      if (size < 2 || i + size > bytes.length) break;
      if (
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
          0xce, 0xcf,
        ].includes(marker) &&
        size >= 8
      )
        return { height: v.getUint16(i + 3), width: v.getUint16(i + 5) };
      i += size;
    }
  }
  throw Error("Choose a valid PNG or JPEG image.");
}

const checked = new WeakMap<
  object,
  { data: string; width: number; height: number }
>();
export function validateImage(im: {
  data: string;
  width: number;
  height: number;
}) {
  if (
    !im ||
    typeof im.data !== "string" ||
    im.data.length > 6 * 1024 * 1024 ||
    !Number.isInteger(im.width) ||
    !Number.isInteger(im.height) ||
    im.width < 1 ||
    im.height < 1 ||
    im.width > 1024 ||
    im.height > 1024
  )
    throw Error("Invalid image plane.");
  const prior = checked.get(im);
  if (
    prior &&
    prior.data === im.data &&
    prior.width === im.width &&
    prior.height === im.height
  )
    return;
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
    im.data,
  );
  if (!m) throw Error("Invalid image encoding.");
  const raw = atob(m[2]),
    bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0)),
    size = imageDimensions(bytes);
  if (
    size.width !== im.width ||
    size.height !== im.height ||
    (m[1] === "png") !== (bytes[0] === 137)
  )
    throw Error("Invalid embedded image dimensions.");
  checked.set(im, { ...im });
}
