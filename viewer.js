"use strict";

const byId = (id) => document.getElementById(id);
const angleInput = byId("angle");
const canvas = byId("trajectory");
const presetButtons = [...document.querySelectorAll("[data-angle]")];
const directionButtons = [...document.querySelectorAll("[data-field]")];
let activeField = "center";
let currentPlot;

const languageSwitch = byId("language-switch");
const localizedText = [...document.querySelectorAll("[data-en]")]
  .map(element => [element, element.textContent]);
const localizedLabels = [...document.querySelectorAll("[data-en-label]")]
  .map(element => [element, element.getAttribute("aria-label")]);
const chineseTitle = document.title;
let english = false;

function translate(chinese, englishText) {
  return english ? englishText : chinese;
}

languageSwitch.hidden = false;
languageSwitch.addEventListener("click", () => {
  english = !english;
  document.documentElement.lang = translate("zh-Hant", "en");
  document.title = translate(chineseTitle, "Will it clear the wall? | Xinzhuang Baseball Stadium");
  languageSwitch.lang = translate("en", "zh-Hant");
  languageSwitch.textContent = translate("English", "繁體中文");

  for (const [element, chinese] of localizedText) {
    element.textContent = translate(chinese, element.dataset.en);
  }
  for (const [element, chinese] of localizedLabels) {
    element.setAttribute("aria-label", translate(chinese, element.dataset.enLabel));
  }
  update();
});

function plot({points, field, angle}) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  if (!points.length) {
    const message = translate("搜尋範圍內無過牆軌跡", "No wall-clearing trajectory in the search range");
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillStyle = "#4d6466";
    ctx.fillText(message, 12, 24);
    canvas.setAttribute("aria-label", message);
    return;
  }

  const left = 35;
  const right = width - 17;
  const top = 23;
  const bottom = height - 36;
  const maxX = 130;
  const peak = Math.max(...points.map(([, y]) => y));
  const yStep = peak > 38 ? 15 : peak > 21 ? 10 : 5;
  const maxY = Math.ceil((peak + 2) / yStep) * yStep;
  const xAt = (m) => left + m / maxX * (right - left);
  const yAt = (m) => bottom - m / maxY * (bottom - top);

  ctx.font = "12px system-ui, sans-serif";
  ctx.fillStyle = "#4d6466";
  ctx.textAlign = "left";
  ctx.fillText(translate("高度 (m)", "Height (m)"), 0, 13);
  for (let m = 0; m <= maxY; m += yStep) {
    const y = yAt(m);
    ctx.strokeStyle = m ? "#e5ebe4" : "#9eaea5";
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(m, left - 6, y + 4);
  }
  ctx.textAlign = "center";
  const xStep = width < 400 ? 30 : 20;
  for (let m = 0; m <= 120; m += xStep) {
    ctx.fillText(m, xAt(m), bottom + 15);
  }
  ctx.fillText(translate("距本壘 (m)", "Distance from home plate (m)"), (left + right) / 2, height - 3);

  const wallX = xAt(field.distance);
  const wallY = yAt(wallHeight);
  ctx.beginPath();
  ctx.moveTo(xAt(points[0][0]), bottom);
  for (const [x, y] of points) ctx.lineTo(xAt(x), yAt(y));
  ctx.lineTo(wallX, bottom);
  ctx.closePath();
  const shading = ctx.createLinearGradient(0, top, 0, bottom);
  shading.addColorStop(0, "#dcefd3");
  shading.addColorStop(1, "#f4f8ed");
  ctx.fillStyle = shading;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(xAt(points[0][0]), yAt(points[0][1]));
  for (const [x, y] of points.slice(1)) ctx.lineTo(xAt(x), yAt(y));
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#16634d";
  ctx.stroke();

  ctx.fillStyle = "#a04825";
  ctx.fillRect(wallX - 2, wallY, 4, bottom - wallY);
  ctx.beginPath();
  ctx.arc(wallX, wallY, 4, 0, Math.PI * 2);
  ctx.fill();

  const fieldLabel = byId("row-" + activeField).querySelector("th").textContent;
  canvas.setAttribute("aria-label", translate(
    `${angle} 度${fieldLabel}的過牆軌跡，最高點約 ${peak.toFixed(1)} 公尺，在距本壘 ${field.distance} 公尺處達到牆高 ${wallHeight} 公尺`,
    `${angle}° trajectory to ${fieldLabel}. Peak height ${peak.toFixed(1)} m. Reaches the ${wallHeight} m wall at ${field.distance} m.`
  ));
}

function update() {
  const angle = Number(angleInput.value);
  const field = fields[activeField];
  const windSpeedInput = byId("wind-speed");
  const windBearingInput = byId("wind-bearing");
  const windSpeed = Math.min(20, Math.max(0, Number(windSpeedInput.value)));
  const windBearing = Number(windBearingInput.value);
  const windByField = new Map();
  const speedByField = new Map();
  for (const [id, {distance, bearing}] of Object.entries(fields)) {
    const wind = windSpeed * Math.cos((windBearing - bearing) * Math.PI / 180);
    const mph = threshold(angle, distance, wind);
    windByField.set(id, wind);
    speedByField.set(id, mph);
    byId("speed-" + id).textContent = mph === null ? "—" : (mph * mphToKmh).toFixed(1);
    byId("row-" + id).classList.toggle("active", id === activeField);
  }

  const mph = speedByField.get(activeField);
  const wind = windByField.get(activeField);
  const baseline = threshold(angle, field.distance);
  const delta = mph === null || baseline === null ? null : (mph - baseline) * mphToKmh;
  byId("wind-summary").textContent = Math.abs(wind) < 0.05
    ? translate("沿擊球方向 0.0 m/s", "Along hit direction 0.0 m/s")
    : (wind > 0 ? translate("順風 ", "Tailwind ") : translate("逆風 ", "Headwind ")) + Math.abs(wind).toFixed(1) + " m/s";
  const roundedDelta = Number(delta?.toFixed(1));
  byId("wind-delta").textContent = delta === null ? "" : translate("較無風 ", "vs. calm air ") + (roundedDelta > 0 ? "+" : "")
    + roundedDelta.toFixed(1) + " km/h";
  byId("angle-value").textContent = angle + "°";
  angleInput.setAttribute("aria-valuetext", angle + translate(" 度", " degrees"));
  const progress = (angle - Number(angleInput.min)) / (Number(angleInput.max) - Number(angleInput.min)) * 100;
  angleInput.style.background = "linear-gradient(to right, var(--accent) " + progress + "%, #e2eae1 " + progress + "%)";
  byId("speed").textContent = mph === null ? "—" : (mph * mphToKmh).toFixed(1);
  byId("mph").textContent = mph === null ? translate("搜尋範圍內無過牆初速", "No qualifying speed in the search range") : mph.toFixed(1) + " mph";
  byId("wall-label").textContent = field.distance.toFixed(1) + translate(" m 距離／", " m away / ") + wallHeight.toFixed(1) + translate(" m 高", " m high");

  for (const button of presetButtons) {
    button.setAttribute("aria-pressed", Number(button.dataset.angle) === angle);
  }
  for (const button of directionButtons) {
    button.setAttribute("aria-pressed", button.dataset.field === activeField);
  }

  const points = [];
  if (mph !== null) trajectory(mph, angle, field.distance, points, wind);
  currentPlot = {points, field, angle};
  plot(currentPlot);
}

angleInput.addEventListener("input", update);
byId("wind-speed").addEventListener("input", update);
byId("wind-bearing").addEventListener("input", update);
for (const button of presetButtons) {
  button.addEventListener("click", () => { angleInput.value = button.dataset.angle; update(); });
}
for (const button of directionButtons) {
  button.addEventListener("click", () => { activeField = button.dataset.field; update(); });
}
new ResizeObserver(() => { if (currentPlot) plot(currentPlot); }).observe(canvas);
update();
