function luminance(hex) {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((pair) => {
      const c = parseInt(pair, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function check() {
  const out = document.querySelector("#results");
  out.replaceChildren();
  for (const line of document
    .querySelector("#pairs")
    .value.trim()
    .split(/\n/)) {
    const row = document.createElement("article");
    out.append(row);
    const match = line.trim().match(/^(\S+)\s+(#[\da-f]{6})\s+(#[\da-f]{6})$/i);
    if (!match) {
      row.textContent = "Invalid pair · " + line;
      continue;
    }
    const [, name, color, backgroundColor] = match;
    const sample = document.createElement("span");
    sample.textContent = "Aa";
    Object.assign(sample.style, { color, backgroundColor });
    const a = luminance(color),
      b = luminance(backgroundColor);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const result = document.createElement("strong");
    result.textContent =
      ratio.toFixed(3) + "∶1 · " + (ratio >= 4.5 ? "Pass" : "Below target");
    row.append(sample, name, result);
  }
}
document.querySelector("#check").onclick = check;
check();
