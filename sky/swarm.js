const PULL = 0.06;
const DRAG = 0.84;
const JITTER = 0.8;

/** Particles that fly towards the points of a shape. No drawing here, only movement. */
export class Swarm {
  particles;

  constructor(count, width, height) {
    this.particles = Array.from({ length: count }, () => createParticle(width, height));
  }

  aim(points) {
    if (!points.length) return;
    this.particles.forEach((particle, index) => {
      const target = points[index % points.length];
      particle.targetX = target.x + spread(JITTER);
      particle.targetY = target.y + spread(JITTER);
      particle.speedX += spread(14);
      particle.speedY += spread(14);
    });
  }

  step() {
    this.particles.forEach(moveParticle);
  }

  /** Jumps straight to the shape, for people who asked for less motion. */
  settle() {
    this.particles.forEach((particle) => {
      particle.x = particle.targetX;
      particle.y = particle.targetY;
    });
  }

  burst(x, y) {
    this.particles.forEach((particle) => pushAway(particle, x, y));
  }
}

function createParticle(width, height) {
  const x = spread(width * 1.4);
  const y = spread(height * 1.4);
  return { x, y, targetX: x, targetY: y, speedX: 0, speedY: 0, scale: 0.8 + Math.random() * 0.3 };
}

function moveParticle(particle) {
  particle.speedX = (particle.speedX + (particle.targetX - particle.x) * PULL) * DRAG;
  particle.speedY = (particle.speedY + (particle.targetY - particle.y) * PULL) * DRAG;
  particle.x += particle.speedX;
  particle.y += particle.speedY;
}

function pushAway(particle, x, y) {
  const distanceX = particle.x - x;
  const distanceY = particle.y - y;
  const distance = Math.hypot(distanceX, distanceY) + 1;
  const force = (2600 / (distance + 70)) * (0.5 + Math.random());
  particle.speedX += (distanceX / distance) * force;
  particle.speedY += (distanceY / distance) * force;
}

/** A random number around zero. */
function spread(size) {
  return (Math.random() - 0.5) * size;
}
