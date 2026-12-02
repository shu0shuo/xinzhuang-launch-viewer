"use strict";

// The 2016 BattedBallTrajectory worksheet uses feet, seconds and mph.
function trajectory(exitMph, angle, targetMeters, points = null, windMps = 0) {
  const radians = angle * Math.PI / 180;
  const target = targetMeters / feetToMeters;
  const windFps = windMps / feetToMeters;
  const dt = 0.01;
  const airDensityLbFt3 = 0.07356366554796565; // Worksheet defaults at 78 °F.
  const aeroScale = 0.07182 * airDensityLbFt3;
  const backspinRpm = 2072 * (exitMph / 100) * (angle - 7.2) / (27.5 - 7.2);
  const surfaceSpeed = (9.125 / (2 * Math.PI * 12)) * backspinRpm * Math.PI / 30;
  const baseDrag = 0.4105 * (1 + 0.0044 * (100 - exitMph));
  let x = 2;
  let height = 3;
  let vx = 1.467 * exitMph * Math.cos(radians);
  let vy = 1.467 * exitMph * Math.sin(radians);

  points?.push([x * feetToMeters, height * feetToMeters]);
  for (let step = 0; step < 1050; step++) {
    const airVx = vx - windFps;
    const speed = Math.hypot(airVx, vy);
    const spin = surfaceSpeed / speed * Math.exp(-step * dt * speed / (25 * 146.7));
    const drag = baseDrag * (1 + 0.2017 * spin ** 2);
    const lift = 1 / (2.32 + 0.4 / spin);
    const ax = aeroScale * speed * (-drag * airVx - lift * vy);
    const ay = aeroScale * speed * (-drag * vy + lift * airVx) - 32.174;
    const nextX = x + (vx + 0.5 * ax * dt) * dt;
    const nextHeight = height + (vy + 0.5 * ay * dt) * dt;

    if (nextX >= target) {
      const atWall = (height + (nextHeight - height) * (target - x) / (nextX - x)) * feetToMeters;
      points?.push([targetMeters, atWall]);
      return atWall;
    }
    if (nextHeight <= 0) return -Infinity;
    x = nextX;
    height = nextHeight;
    vx += ax * dt;
    vy += ay * dt;
    points?.push([x * feetToMeters, height * feetToMeters]);
  }
  return -Infinity;
}

function threshold(angle, distance, windMps = 0) {
  let below = 40;
  let above = 155;
  if (trajectory(above, angle, distance, null, windMps) < wallHeight) return null;
  for (let step = 0; step < 26; step++) {
    const speed = (below + above) / 2;
    if (trajectory(speed, angle, distance, null, windMps) >= wallHeight) above = speed;
    else below = speed;
  }
  return above;
}
