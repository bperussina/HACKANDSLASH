export interface Ball {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export function kickBall(ball: Ball, x: number, z: number, radius = 1.2): boolean {
  const dx = ball.x - x;
  const dz = ball.z - z;
  const dist = Math.hypot(dx, dz);
  if (dist > radius || dist < 0.001) return false;
  const nx = dx / dist;
  const nz = dz / dist;
  ball.vx += nx * 8;
  ball.vz += nz * 8;
  const push = radius - dist + 0.04;
  ball.x += nx * push;
  ball.z += nz * push;
  return true;
}

export function stepBall(ball: Ball, dt: number, minX: number, maxX: number, minZ: number, maxZ: number): void {
  const drag = Math.max(0, 1 - dt * 1.7);
  ball.vx *= drag;
  ball.vz *= drag;
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  if (ball.x < minX) {
    ball.x = minX;
    ball.vx = Math.abs(ball.vx) * 0.65;
  } else if (ball.x > maxX) {
    ball.x = maxX;
    ball.vx = -Math.abs(ball.vx) * 0.65;
  }
  if (ball.z < minZ) {
    ball.z = minZ;
    ball.vz = Math.abs(ball.vz) * 0.65;
  } else if (ball.z > maxZ) {
    ball.z = maxZ;
    ball.vz = -Math.abs(ball.vz) * 0.65;
  }
}
