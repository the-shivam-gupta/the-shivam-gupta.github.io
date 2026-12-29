// Minimal DOM painter: draws an element's boxes, borders, text and inline
// SVG icons onto a canvas, so it can be used as a WebGL texture. It covers
// what the CTA and the booking pop-up use; it is not a general renderer.

const clear = (color: string) => color === "transparent" || /,\s*0\)$|\/\s*0\)$/.test(color);

function roundPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

function paintBox(
  ctx: CanvasRenderingContext2D,
  s: CSSStyleDeclaration,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const radius = s.borderTopLeftRadius.endsWith("%")
    ? Math.min(w, h) / 2
    : parseFloat(s.borderTopLeftRadius) || 0;

  if (!clear(s.backgroundColor)) {
    ctx.fillStyle = s.backgroundColor;
    roundPath(ctx, x, y, w, h, radius);
    ctx.fill();
  }

  const sides = [
    [s.borderTopWidth, s.borderTopStyle, s.borderTopColor, x, y, w, 0],
    [s.borderRightWidth, s.borderRightStyle, s.borderRightColor, x + w, y, 0, h],
    [s.borderBottomWidth, s.borderBottomStyle, s.borderBottomColor, x, y + h, w, 0],
    [s.borderLeftWidth, s.borderLeftStyle, s.borderLeftColor, x, y, 0, h],
  ] as const;
  const visible = sides.filter(
    ([width, style, color]) => parseFloat(width) > 0 && style !== "none" && !clear(color),
  );
  if (visible.length === 4) {
    ctx.strokeStyle = visible[0][2];
    ctx.lineWidth = parseFloat(visible[0][0]);
    roundPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.stroke();
    return;
  }
  visible.forEach(([width, , color, sx, sy, dx, dy]) => {
    ctx.fillStyle = color;
    const t = parseFloat(width);
    // Keep the line inside the box.
    const ox = dy && sx > x ? -t : 0;
    const oy = dx && sy > y ? -t : 0;
    ctx.fillRect(sx + ox, sy + oy, dx || t, dy || t);
  });
}

// Decorative ::before / ::after (accent rules, availability dots).
function paintPseudo(
  ctx: CanvasRenderingContext2D,
  el: Element,
  which: "::before" | "::after",
  box: DOMRect,
) {
  const s = getComputedStyle(el, which);
  if (s.content === "none" || s.display === "none" || s.opacity === "0") return;
  const w = parseFloat(s.width);
  const h = parseFloat(s.height);
  if (!w || !h) return;

  let x = which === "::before" ? box.left : box.right - w;
  let y = box.top + (box.height - h) / 2;
  if (s.position === "absolute") {
    const left = parseFloat(s.left);
    const top = parseFloat(s.top);
    if (!Number.isNaN(left)) x = box.left + left;
    if (!Number.isNaN(top)) y = box.top + top;
    if (s.transform !== "none") {
      const m = new DOMMatrix(s.transform);
      if (!m.a) return; // scaled away (hover fills at rest)
      x += m.e;
      y += m.f;
    }
    if (s.translate !== "none") {
      const [tx = "0", ty = "0"] = s.translate.split(" ");
      x += tx.endsWith("%") ? (parseFloat(tx) / 100) * w : parseFloat(tx);
      y += ty.endsWith("%") ? (parseFloat(ty) / 100) * h : parseFloat(ty);
    }
  }
  paintBox(ctx, s, x, y, w, h);
}

function paintText(ctx: CanvasRenderingContext2D, node: Text, s: CSSStyleDeclaration) {
  const content = node.textContent ?? "";
  if (!content.trim()) return;

  ctx.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  ctx.fillStyle = s.color;
  ctx.textBaseline = "middle";
  ctx.letterSpacing = s.letterSpacing === "normal" ? "0px" : s.letterSpacing;

  const range = document.createRange();
  for (const match of content.matchAll(/\S+/g)) {
    range.setStart(node, match.index);
    range.setEnd(node, match.index + match[0].length);
    const rect = range.getBoundingClientRect();
    if (!rect.width) continue;
    let word = match[0];
    if (s.textTransform === "uppercase") word = word.toUpperCase();
    ctx.fillText(word, rect.left, rect.top + rect.height / 2);
  }
}

function svgImage(svg: SVGElement, color: string, w: number, h: number) {
  const copy = svg.cloneNode(true) as SVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(w));
  copy.setAttribute("height", String(h));
  copy.removeAttribute("class");
  copy.setAttribute("style", `color:${color}`);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    new XMLSerializer().serializeToString(copy),
  )}`;
  return image.decode().then(
    () => image,
    () => null,
  );
}

async function paint(ctx: CanvasRenderingContext2D, el: Element, isRoot: boolean) {
  const s = getComputedStyle(el);
  if (s.display === "none" || s.visibility === "hidden") return;
  const box = el.getBoundingClientRect();

  ctx.save();
  // The root's own opacity belongs to the animation, not to the picture.
  if (!isRoot) ctx.globalAlpha *= parseFloat(s.opacity);

  if (el instanceof SVGElement) {
    const image = await svgImage(el, s.color, box.width, box.height);
    if (image) ctx.drawImage(image, box.left, box.top, box.width, box.height);
    ctx.restore();
    return;
  }

  paintBox(ctx, s, box.left, box.top, box.width, box.height);
  if (s.overflowX !== "visible" || s.overflowY !== "visible") {
    roundPath(ctx, box.left, box.top, box.width, box.height, parseFloat(s.borderTopLeftRadius) || 0);
    ctx.clip();
  }
  paintPseudo(ctx, el, "::before", box);

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const text = el.value || el.placeholder;
    ctx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    ctx.fillStyle = el.value ? s.color : "#98948a";
    ctx.textBaseline = "middle";
    const line = el instanceof HTMLInputElement ? box.height / 2 : parseFloat(s.fontSize) * 1.4;
    ctx.fillText(text, box.left + parseFloat(s.paddingLeft), box.top + line);
  } else {
    for (const child of Array.from(el.childNodes)) {
      if (child instanceof Text) paintText(ctx, child, s);
      else if (child instanceof Element) await paint(ctx, child, false);
    }
  }

  paintPseudo(ctx, el, "::after", box);
  ctx.restore();
}

// Paint `el` into a new canvas covering `area` (viewport coordinates).
export async function snapshot(
  el: Element,
  area: { left: number; top: number; width: number; height: number },
  options: { background?: string; skipRootBox?: boolean } = {},
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(area.width * dpr);
  canvas.height = Math.round(area.height * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  ctx.translate(-area.left, -area.top);

  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(area.left, area.top, area.width, area.height);
  }
  if (options.skipRootBox) {
    const s = getComputedStyle(el);
    for (const child of Array.from(el.childNodes)) {
      if (child instanceof Text) paintText(ctx, child, s);
      else if (child instanceof Element) await paint(ctx, child, false);
    }
  } else {
    await paint(ctx, el, true);
  }
  return canvas;
}
