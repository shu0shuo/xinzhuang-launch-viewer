"use strict";

const byId = (id) => document.getElementById(id);
const angleInput = byId("angle");
const canvas = byId("trajectory");
const presetButtons = [...document.querySelectorAll("[data-angle]")];
const directionButtons = [...document.querySelectorAll("[data-field]")];
let activeField = "center";
let currentPlot;

function plot({points, field, angle}) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);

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
  ctx.fillText("高度 (m)", 0, 13);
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
  ctx.fillText("距本壘 (m)", (left + right) / 2, height - 3);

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

  canvas.setAttribute("aria-label", angle + " 度" + field.name + "的過牆軌跡，最高點約 " +
    peak.toFixed(1) + " 公尺，在距本壘 " + field.distance + " 公尺處達到牆高 2.5 公尺");
}

function update() {
  const angle = Number(angleInput.value);
  const field = fields[activeField];
  const speedByDistance = new Map();
  for (const [id, {distance}] of Object.entries(fields)) {
    if (!speedByDistance.has(distance)) speedByDistance.set(distance, threshold(angle, distance));
    byId("speed-" + id).textContent = (speedByDistance.get(distance) * mphToKmh).toFixed(1);
    byId("row-" + id).classList.toggle("active", id === activeField);
  }

  const mph = speedByDistance.get(field.distance);
  byId("angle-value").textContent = angle + "°";
  angleInput.setAttribute("aria-valuetext", angle + " 度");
  const progress = (angle - Number(angleInput.min)) / (Number(angleInput.max) - Number(angleInput.min)) * 100;
  angleInput.style.background = "linear-gradient(to right, var(--accent) " + progress + "%, #e2eae1 " + progress + "%)";
  byId("speed").textContent = (mph * mphToKmh).toFixed(1);
  byId("mph").textContent = mph.toFixed(1) + " mph";
  byId("wall-label").textContent = field.distance.toFixed(1) + " m 距離／" + wallHeight.toFixed(1) + " m 高";

  for (const button of presetButtons) {
    button.setAttribute("aria-pressed", Number(button.dataset.angle) === angle);
  }
  for (const button of directionButtons) {
    button.setAttribute("aria-pressed", button.dataset.field === activeField);
  }

  const points = [];
  trajectory(mph, angle, field.distance, points);
  currentPlot = {points, field, angle};
  plot(currentPlot);
}

angleInput.addEventListener("input", update);
for (const button of presetButtons) {
  button.addEventListener("click", () => { angleInput.value = button.dataset.angle; update(); });
}
for (const button of directionButtons) {
  button.addEventListener("click", () => { activeField = button.dataset.field; update(); });
}
new ResizeObserver(() => { if (currentPlot) plot(currentPlot); }).observe(canvas);
update();
