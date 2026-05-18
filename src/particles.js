// Lightweight particle system for fire trails and dunk impacts.
const particles = [];

export function emitFireTrail(x, y) {
  particles.push({
    x, y,
    vx: (Math.random() - 0.5) * 0.6,
    vy: -0.8 - Math.random() * 0.8,
    life: 40 + Math.random() * 20,
    age: 0,
    size: 4 + Math.random() * 3,
    type: "fire",
  });
}

export function emitDunkBurst(x, y) {
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    particles.push({
      x, y,
      vx: Math.cos(a) * (2 + Math.random() * 2),
      vy: Math.sin(a) * (2 + Math.random() * 2) - 1,
      life: 30,
      age: 0,
      size: 5 + Math.random() * 3,
      type: "spark",
      color: i % 2 ? "#ffd166" : "#fff",
    });
  }
}

export function emitScorePop(x, y, color = "#ffd166") {
  for (let i = 0; i < 10; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 3,
      vy: -1 - Math.random() * 2,
      life: 30,
      age: 0,
      size: 3 + Math.random() * 2,
      type: "spark",
      color,
    });
  }
}

export function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age++;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.08;
    if (p.age > p.life) particles.splice(i, 1);
  }
}

export function drawParticles(ctx, camera) {
  for (const p of particles) {
    const t = 1 - p.age / p.life;
    ctx.globalAlpha = Math.max(0, t);
    const sx = p.x - camera.x;
    const sy = p.y;
    if (p.type === "fire") {
      const hue = 15 + (1 - t) * 30;
      ctx.fillStyle = `hsl(${hue}, 100%, ${40 + t * 40}%)`;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * t, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color || "#fff";
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * t, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
