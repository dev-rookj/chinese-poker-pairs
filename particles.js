/* ==========================================================================
   VELOUR ROYALE - DYNAMIC CANVAS PARTICLE ENGINE
   ========================================================================== */

class Particle {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'coin', 'star', 'chip', 'sparkle'
        
        // Random velocity
        const angle = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * 8;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed - 2; // Bias upwards
        
        // Physical attributes
        this.gravity = 0.22;
        this.friction = 0.98;
        this.alpha = 1.0;
        this.decay = 0.01 + Math.random() * 0.015;
        this.size = 5 + Math.random() * 12;
        
        // Coin/Chip spin properties
        this.rotation = Math.random() * Math.PI * 2;
        this.spinSpeed = (Math.random() - 0.5) * 0.2;
        this.scaleY = 1.0;
        this.scaleYSpeed = 0.05 + Math.random() * 0.1;

        // Visual Colors
        this.goldGradients = ['#ffd700', '#ffd700', '#ffd700', '#dfb128', '#b8860b'];
        this.redGradients = ['#ff3344', '#cc0022', '#ff6677', '#8b0000'];
        this.color = type === 'coin' || type === 'star' && Math.random() > 0.3
            ? this.goldGradients[Math.floor(Math.random() * this.goldGradients.length)]
            : this.redGradients[Math.floor(Math.random() * this.redGradients.length)];
            
        if (type === 'sparkle') {
            this.color = Math.random() > 0.5 ? '#00f0ff' : '#ffffff';
            this.size = 2 + Math.random() * 4;
            this.vx *= 0.5;
            this.vy *= 0.5;
            this.decay = 0.02 + Math.random() * 0.02;
        }
    }

    update() {
        this.vx *= this.friction;
        this.vy *= this.friction;
        this.vy += this.gravity;
        
        this.x += this.vx;
        this.y += this.vy;
        
        this.alpha -= this.decay;
        
        this.rotation += this.spinSpeed;
        this.scaleY = Math.sin(Date.now() * this.scaleYSpeed);
        
        return this.alpha > 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        ctx.shadowBlur = this.type === 'sparkle' ? 8 : 4;
        ctx.shadowColor = this.color;

        if (this.type === 'coin') {
            // Draw spinning gold coin
            ctx.scale(1, Math.abs(this.scaleY));
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(0, 0, this.size, 0, Math.PI * 2);
            ctx.fill();
            // Coin inner circle
            ctx.strokeStyle = 'rgba(0,0,0,0.2)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, this.size * 0.6, 0, Math.PI * 2);
            ctx.stroke();
        } 
        else if (this.type === 'chip') {
            // Draw Poker Chip
            ctx.scale(1, Math.abs(this.scaleY));
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(0, 0, this.size, 0, Math.PI * 2);
            ctx.fill();
            // Chip dashes
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.setLineDash([this.size * 0.3, this.size * 0.3]);
            ctx.beginPath();
            ctx.arc(0, 0, this.size * 0.75, 0, Math.PI * 2);
            ctx.stroke();
            // Inner core
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.arc(0, 0, this.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
        } 
        else if (this.type === 'star') {
            // Draw Star shape
            ctx.fillStyle = this.color;
            ctx.beginPath();
            const spikes = 5;
            const outerRadius = this.size;
            const innerRadius = this.size * 0.4;
            let rot = Math.PI / 2 * 3;
            let cx = 0, cy = 0;
            const step = Math.PI / spikes;

            ctx.moveTo(0, -outerRadius);
            for (let i = 0; i < spikes; i++) {
                cx = Math.cos(rot) * outerRadius;
                cy = Math.sin(rot) * outerRadius;
                ctx.lineTo(cx, cy);
                rot += step;

                cx = Math.cos(rot) * innerRadius;
                cy = Math.sin(rot) * innerRadius;
                ctx.lineTo(cx, cy);
                rot += step;
            }
            ctx.lineTo(0, -outerRadius);
            ctx.closePath();
            ctx.fill();
        } 
        else {
            // Sparkle dot
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(0, 0, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    }
}

class TextParticle {
    constructor(x, y, text, color = '#ffd700', size = 28) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.size = size;
        this.vy = -1.5 - Math.random() * 2;
        this.vx = (Math.random() - 0.5) * 1.5;
        this.alpha = 1.0;
        this.decay = 0.012;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.alpha -= this.decay;
        return this.alpha > 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.font = `900 ${this.size}px 'Outfit', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = this.color;
        // Text neon glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

class CasinoParticles {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.particles = [];
        this.textParticles = [];
        this.animationFrame = null;
        this.isLooping = false;
    }

    init() {
        this.canvas = document.getElementById('particles-canvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        if (!this.canvas) return;
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    spawnBurst(x, y, count = 40) {
        const types = ['coin', 'star', 'chip', 'sparkle'];
        
        for (let i = 0; i < count; i++) {
            const type = types[Math.floor(Math.random() * types.length)];
            this.particles.push(new Particle(x, y, type));
        }
        
        // Add sparkles around the burst
        for (let i = 0; i < count / 2; i++) {
            this.particles.push(new Particle(x, y, 'sparkle'));
        }

        this.startLoop();
    }

    spawnBigWin(text = 'BIG WIN!') {
        const x = window.innerWidth / 2;
        const y = window.innerHeight / 2 - 50;
        
        // Spawn text
        this.textParticles.push(new TextParticle(x, y, text, '#ffd700', 48));
        
        // Spawn coin fireworks
        let bursts = 0;
        const triggerBurst = () => {
            const bx = x + (Math.random() - 0.5) * 300;
            const by = y + (Math.random() - 0.5) * 150;
            this.spawnBurst(bx, by, 30);
            bursts++;
            if (bursts < 6) {
                setTimeout(triggerBurst, 150 + Math.random() * 200);
            }
        };
        
        triggerBurst();
    }

    spawnScoreFloater(text, x, y, isPositive = true) {
        const color = isPositive ? '#22c55e' : '#ff3344';
        this.textParticles.push(new TextParticle(x, y, text, color, 24));
        this.spawnBurst(x, y, 10);
    }

    clear() {
        this.particles = [];
        this.textParticles = [];
        this.stopLoop();
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    startLoop() {
        if (this.isLooping) return;
        this.isLooping = true;
        this.tick();
    }

    stopLoop() {
        this.isLooping = false;
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    }

    tick() {
        if (!this.isLooping) return;
        
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Update & Draw standard particles
        this.particles = this.particles.filter(p => {
            const alive = p.update();
            if (alive) p.draw(this.ctx);
            return alive;
        });

        // Update & Draw text particles
        this.textParticles = this.textParticles.filter(tp => {
            const alive = tp.update();
            if (alive) tp.draw(this.ctx);
            return alive;
        });

        if (this.particles.length === 0 && this.textParticles.length === 0) {
            this.stopLoop();
        } else {
            this.animationFrame = requestAnimationFrame(() => this.tick());
        }
    }
}

// Global particle engine reference
const ParticleEngine = new CasinoParticles();
