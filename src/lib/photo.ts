const TARGET_W = 600;
const TARGET_H = 800;

/** Center-crops an image to passport ratio (3:4) and returns a compressed JPEG data URL. Browser only. */
export async function toPassportJpeg(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > 20 * 1024 * 1024) throw new Error("This photo is too large (max 20 MB).");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("This image could not be opened. Try a JPG or PNG."));
      i.src = url;
    });
    const ratio = TARGET_W / TARGET_H;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (sw / sh > ratio) {
      const nw = sh * ratio;
      sx = (sw - nw) / 2;
      sw = nw;
    } else {
      const nh = sw / ratio;
      sy = (sh - nh) / 4; // keep a little more of the top (faces)
      sh = nh;
    }
    const canvas = document.createElement("canvas");
    canvas.width = TARGET_W;
    canvas.height = TARGET_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not process this photo.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, TARGET_W, TARGET_H);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TARGET_W, TARGET_H);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
