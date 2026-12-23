const maxImageBytes = 16_000_000;
const maxPixels = 24_000_000;
export const acceptedImageTypes = "image/jpeg,image/png,image/webp";
export const maxAvatarLength = 65_536;

export function googleAvatarUrl(value: string | null | undefined) {
  if (!value || value.length > 2048) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
        /^lh[3-6]\.googleusercontent\.com$/.test(url.hostname)) return url.href;
  } catch {}
}

function jpegSize(data: DataView): [number, number] | undefined {
  const frameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 4 < data.byteLength && data.getUint8(offset++) === 0xff) {
    while (offset < data.byteLength && data.getUint8(offset) === 0xff) offset++;
    if (offset + 3 >= data.byteLength) return;
    const marker = data.getUint8(offset++);
    if (marker === 0xda || marker === 0xd9) return;
    const length = data.getUint16(offset);
    if (length < 2 || offset + length > data.byteLength) return;
    if (frameMarkers.has(marker) && length >= 8)
      return [data.getUint16(offset + 5), data.getUint16(offset + 3)];
    offset += length;
  }
}

function imageSize(data: DataView): [number, number] | undefined {
  if (data.byteLength < 30) return;
  if (data.getUint16(0) === 0xffd8) return jpegSize(data);
  if (data.getUint32(0) === 0x89504e47 && data.getUint32(4) === 0x0d0a1a0a &&
      data.getUint32(12) === 0x49484452)
    return [data.getUint32(16), data.getUint32(20)];
  if (data.getUint32(0) !== 0x52494646 || data.getUint32(8) !== 0x57454250) return;
  const chunk = data.getUint32(12);
  if (chunk === 0x56503858) {
    if ((data.getUint8(20) & 0x02) !== 0) return;
    const size = (offset: number) =>
      1 + data.getUint8(offset) + (data.getUint8(offset + 1) << 8) +
      (data.getUint8(offset + 2) << 16);
    return [size(24), size(27)];
  }
  if (chunk === 0x5650384c && data.getUint8(20) === 0x2f) {
    const bits = data.getUint32(21, true);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  }
  if (chunk === 0x56503820 && data.getUint8(23) === 0x9d && data.getUint16(24) === 0x012a)
    return [data.getUint16(26, true) & 0x3fff, data.getUint16(28, true) & 0x3fff];
}

export function hasSafeStoredJpeg(value: string) {
  const prefix = "data:image/jpeg;base64,";
  if (!value.startsWith(prefix) || value.length > 150_000) return false;
  try {
    const bytes = Uint8Array.from(atob(value.slice(prefix.length)), (char) => char.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    if (bytes.length < 30 || view.getUint16(0) !== 0xffd8) return false;
    const size = jpegSize(view);
    return !!size && size.every((n) => n > 0 && n <= 1_500);
  } catch {
    return false;
  }
}

export async function decodeJournalImage(file: File) {
  if (!file.size || file.size > maxImageBytes)
    throw Error("Choose a JPEG, PNG or WebP smaller than 16 MB.");
  const size = imageSize(new DataView(await file.slice(0, 1_000_000).arrayBuffer()));
  if (!size) throw Error("Choose a valid JPEG, PNG or WebP image.");
  const [width, height] = size;
  if (!width || !height || width > 12_000 || height > 12_000 || width * height > maxPixels)
    throw Error("Choose a photo under 24 megapixels.");
  const image = await createImageBitmap(file);
  if (image.width * image.height > maxPixels) {
    image.close();
    throw Error("Choose a photo under 24 megapixels.");
  }
  return image;
}

export async function createProfileAvatar(file: File) {
  const image = await decodeJournalImage(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(192, image.width, image.height);
    const context = canvas.getContext("2d");
    if (!context) throw Error("This device couldn’t prepare the photo.");
    const crop = Math.min(image.width, image.height);
    context.fillStyle = "#19241a";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, (image.width - crop) / 2, (image.height - crop) / 2, crop, crop,
      0, 0, canvas.width, canvas.height);
    const avatar = canvas.toDataURL("image/jpeg", 0.78);
    if (avatar.length > maxAvatarLength || !hasSafeStoredJpeg(avatar))
      throw Error("Choose a smaller profile photo.");
    return avatar;
  } finally {
    image.close();
  }
}
