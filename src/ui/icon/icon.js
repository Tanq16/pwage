async function firstDecodable(sources) {
  for (const src of sources) {
    const img = new Image();
    img.src = src;
    try {
      await img.decode();
      return img;
    } catch {}
  }
  return null;
}

function hue(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return h % 360;
}

function drawImage(g, img, px) {
  const w = img.naturalWidth || px;
  const h = img.naturalHeight || px;
  const scale = Math.min(px / w, px / h);
  const dw = w * scale;
  const dh = h * scale;
  g.drawImage(img, (px - dw) / 2, (px - dh) / 2, dw, dh);
}

function drawMonogram(g, name, px) {
  const k = px / 512;
  g.fillStyle = `hsl(${hue(name)} 29% 22%)`;
  g.beginPath();
  g.roundRect(36 * k, 36 * k, 440 * k, 440 * k, 96 * k);
  g.fill();
  const letter = ([...name.trim()][0] || 'W').toUpperCase();
  g.fillStyle = '#ffffff';
  g.font = `600 ${220 * k}px -apple-system, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const m = g.measureText(letter);
  g.fillText(letter, px / 2, px / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

async function renderIcon(sources, name, sizes) {
  const img = await firstDecodable(sources);
  const out = {};
  for (const px of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (img) drawImage(g, img, px);
    else drawMonogram(g, name, px);
    out[px] = canvas.toDataURL('image/png');
  }
  return out;
}
