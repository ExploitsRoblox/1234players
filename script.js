const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// ==========================================
// SISTEMA DE ÁUDIO (Web Audio API)
// ==========================================
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(freq, type, duration, volume = 0.1) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

const sfx = {
    beep: () => playSound(440, 'sine', 0.2),
    go: () => playSound(880, 'sine', 0.5),
    point: () => playSound(600, 'triangle', 0.3),
    win: () => {
        playSound(523.25, 'square', 0.2);
        setTimeout(() => playSound(659.25, 'square', 0.2), 100);
        setTimeout(() => playSound(783.99, 'square', 0.4), 200);
    }
};

// ==========================================
// VARIÁVEIS GLOBAIS
// ==========================================
const keys = {};
window.addEventListener('keydown', e => {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    keys[e.code] = true;
});
window.addEventListener('keyup', e => keys[e.code] = false);

let numPlayers = 2;
let maxRounds = 7;
let currentRound = 0;
let globalScores = [0, 0, 0];
const playerColors = ['#ff5555', '#5555ff', '#55ff55'];
const playerKeys = [
    { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' },
    { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' },
    { up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL' }
];

let currentGame = null;
let animationId;
let msgTimer = 0;
let countdown = 0;
let isPaused = false;

function showMessage(text, time = 2000) {
    const msg = document.getElementById('msg');
    msg.innerText = text;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => msg.innerText = '', time);
}


// ==========================================
// GERENCIAMENTO DO TORNEIO
// ==========================================
function startGame() {
    numPlayers = parseInt(document.getElementById('playerCount').value);
    maxRounds = parseInt(document.getElementById('totalRounds').value);
    globalScores = [0, 0, 0]; currentRound = 0;
    document.getElementById('mainMenu').classList.add('hidden');
    showNextGameScreen();
}

function showNextGameScreen() {
    document.getElementById('scoreMenu').classList.add('hidden');
    if (currentRound >= maxRounds) {
        alert("Fim do Torneio!"); location.reload(); return;
    }
    currentRound++;
    const nameEl = document.getElementById('selectedGameName');
    document.getElementById('selectionMenu').classList.remove('hidden');
    
    let count = 0;
    let roulette = setInterval(() => {
        nameEl.innerText = games[Math.floor(Math.random() * games.length)].gameName;
        sfx.beep();
        if (count++ > 12) {
            clearInterval(roulette);
            const SelectedClass = games[Math.floor(Math.random() * games.length)];
            nameEl.innerText = "👉 " + SelectedClass.gameName + " 👈";
            setTimeout(() => {
                document.getElementById('selectionMenu').classList.add('hidden');
                currentGame = new SelectedClass();
                startCountdown();
            }, 1000);
        }
    }, 100);
}

function startCountdown() {
    isPaused = true; countdown = 3;
    let timer = setInterval(() => {
        if (countdown > 0) { sfx.beep(); countdown--; }
        else { sfx.go(); clearInterval(timer); isPaused = false; }
    }, 800);
    loop();
}

function endRound(winnerIndex) {
    if (winnerIndex !== -1) globalScores[winnerIndex]++;
    document.getElementById('scoreTitle').innerText = winnerIndex !== -1 ? `P${winnerIndex+1} venceu o Round!` : "Empate!";
    const sc = document.getElementById('scoreCards');
    sc.innerHTML = globalScores.slice(0, numPlayers).map((s, i) => 
        `<div class="score-card" style="background:${playerColors[i]}">P${i+1}<br>${s}</div>`).join('');
    document.getElementById('scoreMenu').classList.remove('hidden');
    cancelAnimationFrame(animationId);
}

function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (currentGame) {
        if (!isPaused) currentGame.update();
        currentGame.draw(ctx);
        if (isPaused) {
            ctx.fillStyle = "white"; ctx.font = "bold 100px Arial"; ctx.textAlign = "center";
            ctx.fillText(countdown > 0 ? countdown : "GO!", canvas.width/2, canvas.height/2);
        }
        if (currentGame.isFinished) {
            setTimeout(() => endRound(currentGame.winner), 500);
            return;
        }
    }
    animationId = requestAnimationFrame(loop);
}

class Player {
    constructor(id) {
        this.id = id; this.color = playerColors[id]; this.alive = true; this.score = 0;
        this.x = 0; this.y = 0; this.size = 30; this.ctrl = playerKeys[id];
    }
}

// ==========================================
// MINIGAMES (Com sfx adicionado)
// ==========================================

class SumoGame {
    static gameName = "Sumô";
    constructor() {
        this.isFinished = false;
        this.winner = -1;
        this.radius = Math.min(canvas.width, canvas.height) * 0.4;
        this.cx = canvas.width / 2;
        this.cy = canvas.height / 2;
        this.players = [];
        this.scores = [0, 0, 0];
        this.roundOverTimer = 0;
        this.initRound();
    }

    initRound() {
        this.players = [];
        const angles = [Math.PI, 0, Math.PI/2];
        for (let i = 0; i < numPlayers; i++) {
            let p = new Player(i);
            p.score = this.scores[i];
            p.x = this.cx + Math.cos(angles[i]) * 150;
            p.y = this.cy + Math.sin(angles[i]) * 150;
            p.vx = 0; p.vy = 0; p.r = 30;
            this.players.push(p);
        }
    }

    update() {
        if (this.roundOverTimer > 0) {
            this.roundOverTimer--;
            if (this.roundOverTimer === 0) {
                let roundWinner = this.players.find(p => p.score >= 2);
                if (roundWinner) {
                    this.winner = roundWinner.id;
                    this.isFinished = true;
                } else {
                    this.initRound();
                }
            }
            return;
        }

        let aliveCount = 0;
        let lastAlive = -1;

        this.players.forEach(p => {
            if (!p.alive) return;
            
            let accel = 0.6;
            if (keys[p.ctrl.up]) p.vy -= accel;
            if (keys[p.ctrl.down]) p.vy += accel;
            if (keys[p.ctrl.left]) p.vx -= accel;
            if (keys[p.ctrl.right]) p.vx += accel;

            p.vx *= 0.96; p.vy *= 0.96;
            p.x += p.vx; p.y += p.vy;

            let distToCenter = Math.hypot(p.x - this.cx, p.y - this.cy);
            if (distToCenter > this.radius) {
                p.alive = false;
                sfx.beep();
            }

            if (p.alive) { aliveCount++; lastAlive = p.id; }
        });

        // Colisões
        for (let i = 0; i < this.players.length; i++) {
            for (let j = i + 1; j < this.players.length; j++) {
                let p1 = this.players[i], p2 = this.players[j];
                if (!p1.alive || !p2.alive) continue;
                let dx = p1.x - p2.x, dy = p1.y - p2.y, dist = Math.hypot(dx, dy);
                if (dist < p1.r + p2.r) {
                    let angle = Math.atan2(dy, dx);
                    let force = 2.5;
                    p1.vx += Math.cos(angle) * force; p1.vy += Math.sin(angle) * force;
                    p2.vx -= Math.cos(angle) * force; p2.vy -= Math.sin(angle) * force;
                    playSound(200, 'square', 0.1, 0.05);
                }
            }
        }

        if (aliveCount <= 1 && numPlayers > 1 || aliveCount === 0) {
            if (aliveCount === 1) {
                this.scores[lastAlive]++;
                this.players[lastAlive].score++;
                sfx.point();
                showMessage(`P${lastAlive+1} Ponto!`);
            }
            this.roundOverTimer = 60;
        }
    }

    draw(ctx) {
        // Fundo com gradiente
        let gradient = ctx.createRadialGradient(this.cx, this.cy, 50, this.cx, this.cy, this.radius + 50);
        gradient.addColorStop(0, '#444');
        gradient.addColorStop(1, '#1a1a1a');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Arena do sumô
        ctx.beginPath();
        ctx.arc(this.cx, this.cy, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#333'; 
        ctx.fill();
        ctx.strokeStyle = '#ff5252'; 
        ctx.lineWidth = 10; 
        ctx.stroke();
        
        // Sombra interna
        ctx.strokeStyle = 'rgba(255, 82, 82, 0.3)';
        ctx.lineWidth = 20;
        ctx.stroke();

        this.players.forEach((p, i) => {
            ctx.fillStyle = 'white'; 
            ctx.font = '20px Arial'; 
            ctx.textAlign = 'left';
            ctx.fillText(`P${i+1}: ${p.score}/2`, 20, 50 + i * 30);
            if (!p.alive) return;
            
            // Sombra do jogador
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + p.r + 15, p.r * 0.8, p.r * 0.3, 0, 0, Math.PI * 2);
            ctx.fill();
            
            // Corpo do jogador
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = p.color; 
            ctx.fill();
            ctx.strokeStyle = 'white'; 
            ctx.lineWidth = 3; 
            ctx.stroke();
            
            // Brilho
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.beginPath();
            ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.3, 0, Math.PI * 2);
            ctx.fill();
        });
    }
}

class MonsterGame {
    static gameName = "Órbita do Monstro";
    constructor() {
        this.isFinished = false; this.winner = -1; this.angle = 0;
        this.bullets = [];
        this.players = Array.from({length: numPlayers}, (_, i) => ({
            id: i, angle: (Math.PI * 2 / numPlayers) * i, dist: 150, dir: 1, alive: true
        }));
    }
    update() {
        this.angle += 0.02;
        if (Math.random() < 0.05) this.bullets.push({x: canvas.width/2, y: canvas.height/2, vx: Math.cos(this.angle)*5, vy: Math.sin(this.angle)*5});
        this.bullets.forEach(b => { b.x += b.vx; b.y += b.vy; });
        this.players.forEach(p => {
            if (!p.alive) return;
            if (keys[playerKeys[p.id].up]) { p.dir *= -1; keys[playerKeys[p.id].up] = false; }
            p.angle += 0.05 * p.dir;
            let px = canvas.width/2 + Math.cos(p.angle) * p.dist;
            let py = canvas.height/2 + Math.sin(p.angle) * p.dist;
            this.bullets.forEach(b => { if (Math.hypot(px - b.x, py - b.y) < 20) p.alive = false; });
        });
        let alive = this.players.filter(p => p.alive);
        if (alive.length <= 1) { this.winner = alive.length ? alive[0].id : -1; this.isFinished = true; }
    }
    draw(ctx) {
        // Fundo com gradiente
        let gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#2a1a4e');
        gradient.addColorStop(0.5, '#1a0a3e');
        gradient.addColorStop(1, '#2a1a4e');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Monstro no centro
        ctx.fillStyle = '#7d5fff'; 
        ctx.beginPath(); 
        ctx.arc(canvas.width/2, canvas.height/2, 40, 0, Math.PI*2); 
        ctx.fill();
        ctx.strokeStyle = '#aa7fff';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // Olhos do monstro
        ctx.fillStyle = '#ffff00';
        ctx.beginPath();
        ctx.arc(canvas.width/2 - 12, canvas.height/2 - 10, 8, 0, Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(canvas.width/2 + 12, canvas.height/2 - 10, 8, 0, Math.PI*2);
        ctx.fill();
        
        // Balas
        this.bullets.forEach(b => { 
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'; 
            ctx.beginPath(); 
            ctx.arc(b.x, b.y, 5, 0, Math.PI*2); 
            ctx.fill();
            // Trilha da bala
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(b.x - b.vx * 10, b.y - b.vy * 10);
            ctx.stroke();
        });
        
        this.players.forEach(p => {
            if (!p.alive) return;
            ctx.fillStyle = playerColors[p.id];
            let px = canvas.width/2 + Math.cos(p.angle) * p.dist;
            let py = canvas.height/2 + Math.sin(p.angle) * p.dist;
            
            // Sombra
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.beginPath();
            ctx.arc(px, py + 20, 12, 0, Math.PI*2);
            ctx.fill();
            
            ctx.fillStyle = playerColors[p.id];
            ctx.beginPath(); 
            ctx.arc(px, py, 15, 0, Math.PI*2); 
            ctx.fill();
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.stroke();
        });
    }
}

class TankGame {
    static gameName = "Duelo de Tanques";
    constructor() {
        this.isFinished = false; this.winner = -1;
        this.bullets = [];
        this.players = Array.from({length: numPlayers}, (_, i) => ({
            id: i, x: i === 0 ? 100 : canvas.width - 100, y: canvas.height/2, 
            angle: 0, alive: true, holdTime: 0, rotationSpeed: 0.02 + Math.random() * 0.02
        }));
    }
    update() {
        this.players.forEach(p => {
            if (!p.alive) return;
            
            // Rotação automática contínua
            p.angle += p.rotationSpeed;
            
            // Se pressionar a tecla, carrega para disparar ou acelera rotação
            if (keys[playerKeys[p.id].up]) {
                p.holdTime++;
                p.angle += 0.08; // Rotação mais rápida quando segura a tecla
            } else if (p.holdTime > 0) {
                if (p.holdTime < 15) { // Curto: Atira
                    this.bullets.push({ x: p.x, y: p.y, vx: Math.cos(p.angle)*10, vy: Math.sin(p.angle)*10, owner: p.id });
                    sfx.go();
                } else { // Longo: Anda
                    p.x += Math.cos(p.angle) * 50; p.y += Math.sin(p.angle) * 50;
                }
                p.holdTime = 0;
            }
        });
        this.bullets.forEach(b => {
            b.x += b.vx; b.y += b.vy;
            this.players.forEach(p => {
                if (p.alive && p.id !== b.owner && Math.hypot(p.x - b.x, p.y - b.y) < 30) p.alive = false;
            });
        });
        let alive = this.players.filter(p => p.alive);
        if (alive.length <= 1) { this.winner = alive.length ? alive[0].id : -1; this.isFinished = true; }
    }
    draw(ctx) {
        // Fundo com gradiente
        let gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#8B7355');
        gradient.addColorStop(0.5, '#A0826D');
        gradient.addColorStop(1, '#8B7355');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Grama
        ctx.fillStyle = '#228B22';
        for (let i = 0; i < canvas.width; i += 20) {
            ctx.fillRect(i, canvas.height - 40, 10, 40);
        }
        
        this.players.forEach(p => {
            if (!p.alive) return;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            
            // Corpo do tanque
            ctx.fillStyle = playerColors[p.id];
            ctx.fillRect(-20, -20, 40, 40);
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.strokeRect(-20, -20, 40, 40);
            
            // Canhão
            ctx.fillStyle = '#333';
            ctx.fillRect(0, -5, 30, 10);
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 1;
            ctx.strokeRect(0, -5, 30, 10);
            ctx.restore();
        });
        
        // Balas
        this.bullets.forEach(b => { 
            ctx.fillStyle = '#ffff00'; 
            ctx.beginPath(); 
            ctx.arc(b.x, b.y, 5, 0, Math.PI*2); 
            ctx.fill();
            ctx.strokeStyle = '#ffaa00';
            ctx.lineWidth = 2;
            ctx.stroke();
        });
    }
}

class CoinGame {
    static gameName = "Caça à Moeda";
    constructor() {
        this.isFinished = false;
        this.winner = -1;
        this.players = [];
        this.coin = { x: 0, y: 0, r: 15 };
        
        for (let i = 0; i < numPlayers; i++) {
            let p = new Player(i);
            p.x = canvas.width/2 + (i-1)*100; p.y = canvas.height/2;
            p.size = 30; p.speed = 8;
            this.players.push(p);
        }
        this.spawnCoin();
    }

    spawnCoin() {
        this.coin.x = Math.random() * (canvas.width - 100) + 50;
        this.coin.y = Math.random() * (canvas.height - 100) + 50;
    }

    update() {
        this.players.forEach(p => {
            if (keys[p.ctrl.up]) p.y -= p.speed;
            if (keys[p.ctrl.down]) p.y += p.speed;
            if (keys[p.ctrl.left]) p.x -= p.speed;
            if (keys[p.ctrl.right]) p.x += p.speed;

            p.x = Math.max(0, Math.min(canvas.width - p.size, p.x));
            p.y = Math.max(0, Math.min(canvas.height - p.size, p.y));

            let centerX = p.x + p.size/2; let centerY = p.y + p.size/2;
            let dist = Math.hypot(centerX - this.coin.x, centerY - this.coin.y);
            
            if (dist < p.size/2 + this.coin.r) {
                p.score++;
                if (p.score >= 3) {
                    this.winner = p.id; this.isFinished = true;
                } else {
                    this.spawnCoin();
                }
            }
        });
    }

    draw(ctx) {
        // Fundo com gradiente
        let gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(1, '#E0F6FF');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Moeda
        ctx.save();
        ctx.translate(this.coin.x, this.coin.y);
        ctx.rotate(Date.now() / 500);
        ctx.beginPath();
        ctx.arc(0, 0, this.coin.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd32a'; 
        ctx.fill();
        ctx.lineWidth = 3; 
        ctx.strokeStyle = '#ffaa00'; 
        ctx.stroke();
        ctx.fillStyle = '#ffff00';
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 2);
        ctx.restore();

        ctx.fillStyle = 'white'; 
        ctx.font = '24px Arial';
        this.players.forEach((p, i) => {
            ctx.fillText(`P${i+1}: ${p.score}/3`, 20, 40 + i * 35);
            
            // Sombra
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.fillRect(p.x + 2, p.y + p.size + 2, p.size, 5);
            
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size);
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.size, p.size);
        });
    }
}

class FlappyGame {
    static gameName = "Flappy Cube";
    constructor() {
        this.isFinished = false;
        this.winner = -1;
        this.players = [];
        this.pipes = [];
        this.timer = 0;

        for (let i = 0; i < numPlayers; i++) {
            let p = new Player(i);
            p.x = 150 + i * 30; p.y = canvas.height / 2;
            p.vy = 0; p.size = 25;
            this.players.push(p);
        }
    }

    update() {
        this.timer++;
        if (this.timer % 100 === 0) {
            let gapY = Math.random() * (canvas.height - 350) + 100;
            this.pipes.push({ x: canvas.width, gapY: gapY, gapSize: 220, w: 70 });
        }

        this.pipes.forEach(p => p.x -= 6);

        let aliveCount = 0;
        let lastAlive = -1;

        this.players.forEach(p => {
            if (!p.alive) return;

            p.vy += 0.6; 
            if (keys[p.ctrl.up]) { p.vy = -9; keys[p.ctrl.up] = false; }
            p.y += p.vy;

            if (p.y < 0 || p.y > canvas.height) p.alive = false;

            for (let pipe of this.pipes) {
                if (p.x + p.size > pipe.x && p.x < pipe.x + pipe.w) {
                    if (p.y < pipe.gapY || p.y + p.size > pipe.gapY + pipe.gapSize) {
                        p.alive = false;
                    }
                }
            }
            if (p.alive) { aliveCount++; lastAlive = p.id; }
        });

        if (aliveCount <= 1 && numPlayers > 1 || aliveCount === 0) {
            this.winner = lastAlive; this.isFinished = true;
        }
    }

    draw(ctx) {
        // Fundo com gradiente
        let gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(1, '#E0F6FF');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Nuvens
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        for (let i = 0; i < 5; i++) {
            let x = (Date.now() / 50 + i * 200) % (canvas.width + 100);
            ctx.beginPath();
            ctx.ellipse(x, 50 + i * 80, 80, 30, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Tubos
        ctx.fillStyle = '#0be881';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        ctx.shadowBlur = 10;
        this.pipes.forEach(p => {
            ctx.fillRect(p.x, 0, p.w, p.gapY);
            ctx.fillRect(p.x, p.gapY + p.gapSize, p.w, canvas.height);
            // Bordas dos tubos
            ctx.strokeStyle = '#0a9d5e';
            ctx.lineWidth = 3;
            ctx.strokeRect(p.x, 0, p.w, p.gapY);
            ctx.strokeRect(p.x, p.gapY + p.gapSize, p.w, canvas.height - p.gapY - p.gapSize);
        });
        ctx.shadowColor = 'transparent';

        this.players.forEach(p => {
            if (!p.alive) return;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size);
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, p.size, p.size);
        });
    }
}

class CubeDashGame {
    static gameName = "Cubo Dash";
    constructor() {
        this.isFinished = false; this.winner = -1; this.timer = 0;
        this.obstacles = []; this.players = Array.from({length: numPlayers}, (_, i) => ({
            id: i, y: canvas.height-150, vy: 0, alive: true, size: 30
        }));
    }
    update() {
        this.timer++;
        if (this.timer % 60 === 0) this.obstacles.push({x: canvas.width, w: 40, h: 40});
        this.obstacles.forEach(o => o.x -= 10);
        this.players.forEach(p => {
            if (!p.alive) return;
            if (keys[playerKeys[p.id].up] && p.y >= canvas.height - 150) { p.vy = -18; sfx.beep(); }
            p.vy += 1; p.y += p.vy;
            if (p.y > canvas.height - 150) { p.y = canvas.height - 150; p.vy = 0; }
            this.obstacles.forEach(o => {
                if (100 < o.x + o.w && 100 + p.size > o.x && p.y < canvas.height - 110 && p.y + p.size > canvas.height - 150) p.alive = false;
            });
        });
        let alive = this.players.filter(p => p.alive);
        if (alive.length <= 1) { this.winner = alive.length ? alive[0].id : -1; this.isFinished = true; }
    }
    draw(ctx) {
        // Fundo com céu e terra
        let gradient = ctx.createLinearGradient(0, 0, 0, canvas.height - 110);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(1, '#E0F6FF');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height - 110);
        
        ctx.fillStyle = '#8B7355';
        ctx.fillRect(0, canvas.height - 110, canvas.width, 110);
        
        // Nuvens decorativas
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        for (let i = 0; i < 3; i++) {
            let x = (Date.now() / 100 + i * 300) % (canvas.width + 100);
            ctx.beginPath();
            ctx.ellipse(x, 50, 60, 25, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Linha do chão
        ctx.fillStyle = '#333';
        ctx.fillRect(0, canvas.height - 110, canvas.width, 10);
        
        // Obstáculos
        this.obstacles.forEach(o => { 
            ctx.fillStyle = '#ff3e3e';
            ctx.fillRect(o.x, canvas.height - 150, o.w, o.h);
            ctx.strokeStyle = '#cc0000';
            ctx.lineWidth = 2;
            ctx.strokeRect(o.x, canvas.height - 150, o.w, o.h);
        });
        
        // Jogadores
        this.players.forEach(p => { 
            if (p.alive) { 
                ctx.fillStyle = playerColors[p.id]; 
                ctx.fillRect(100, p.y, p.size, p.size);
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 2;
                ctx.strokeRect(100, p.y, p.size, p.size);
            }
        });
    }
}
// 2. SUSHI STACK (Empilhamento)
class SushiGame {
    static gameName = "Sushi Stacker";
    constructor() {
        this.isFinished = false; this.winner = -1;
        this.timer = 60 * 60; // 60 segundos em frames (60fps)
        this.players = Array.from({length: numPlayers}, (_, i) => ({
            id: i, x: (canvas.width / (numPlayers + 1)) * (i + 1),
            stack: [], currentX: 0, dir: 1, score: 0, alive: true,
            fallingBlocks: [] // Blocos caindo
        }));
    }
    update() {
        this.timer--;
        if (this.timer <= 0) {
            // Tempo acabou - quem tem mais blocos ganha
            let maxScore = Math.max(...this.players.map(p => p.score));
            this.winner = this.players.findIndex(p => p.score === maxScore);
            this.isFinished = true;
            return;
        }

        this.players.forEach(p => {
            if (!p.alive) return;

            // Atualizar blocos caindo
            p.fallingBlocks.forEach(block => {
                block.y += block.vy;
                block.vy += 0.5; // Gravidade
                if (block.y > canvas.height) {
                    p.fallingBlocks = p.fallingBlocks.filter(b => b !== block);
                }
            });

            // Movimento da peça atual
            p.currentX += 8 * p.dir;
            if (p.currentX > 100 || p.currentX < -100) p.dir *= -1;

            if (keys[playerKeys[p.id].up]) {
                keys[playerKeys[p.id].up] = false;
                let last = p.stack[p.stack.length - 1] || { x: 0, w: 120 };
                let newX = p.currentX;

                if (Math.abs(newX - last.x) > last.w * 0.8) {
                    // Bloco mal posicionado - cai!
                    p.fallingBlocks.push({
                        x: newX, y: 100, w: last.w * 0.9, vy: 0,
                        color: p.color
                    });
                    sfx.beep();
                } else {
                    // Bloco bem posicionado - adiciona à torre
                    p.stack.push({ x: newX, w: last.w * 0.9, y: canvas.height - 70 - (p.stack.length * 20) });
                    p.score++;
                    sfx.point();
                }
            }
        });
    }
    draw(ctx) {
        // Fundo estilo sushi bar
        let gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#2d1810');
        gradient.addColorStop(1, '#1a0f08');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Timer
        let timeLeft = Math.ceil(this.timer / 60);
        ctx.fillStyle = timeLeft < 10 ? '#ff4444' : 'white';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`Tempo: ${timeLeft}s`, canvas.width / 2, 30);

        this.players.forEach(p => {
            let baseX = p.x;

            // Prato base
            ctx.fillStyle = '#fff8dc';
            ctx.beginPath();
            ctx.ellipse(baseX, canvas.height - 35, 65, 15, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#d4a574';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Empilhamento de sushi (torre estável)
            p.stack.forEach((s, i) => {
                let y = s.y || (canvas.height - 70 - (i * 20));
                ctx.fillStyle = p.color;
                ctx.fillRect(baseX + s.x - s.w/2, y, s.w, 15);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.lineWidth = 1;
                ctx.strokeRect(baseX + s.x - s.w/2, y, s.w, 15);
            });

            // Blocos caindo
            p.fallingBlocks.forEach(block => {
                ctx.fillStyle = block.color;
                ctx.fillRect(baseX + block.x - block.w/2, block.y, block.w, 15);
                ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
                ctx.lineWidth = 1;
                ctx.strokeRect(baseX + block.x - block.w/2, block.y, block.w, 15);
            });

            // Peça sendo movida
            if (p.alive && this.timer > 0) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
                ctx.shadowBlur = 10;
                ctx.fillRect(baseX + p.currentX - 50, 100, 100, 15);
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.strokeRect(baseX + p.currentX - 50, 100, 100, 15);
                ctx.shadowColor = 'transparent';
            }

            // Score
            ctx.fillStyle = 'white';
            ctx.font = '18px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(`P${p.id + 1}: ${p.score}`, baseX, 60);
        });
    }
}
// Os outros jogos (GravityGame, FlappyGame, CoinGame) seguem a mesma lógica. 
// Para economizar espaço, as classes são similares, mas você deve adicionar:
// sfx.point() quando alguém pegar moeda ou vencer o percurso.
// playSound() curto quando pular.

// (Mantendo as classes anteriores mas integrando o sfx)

class GravityGame {
    static gameName = "Galinha (HARDCORE)";
    constructor() {
        this.isFinished = false; this.winner = -1; this.timer = 0;
        this.speed = 12; // Começa muito mais rápido
        this.obstacles = []; this.players = [];
        for (let i = 0; i < numPlayers; i++) {
            let p = new Player(i); p.x = 80; p.y = canvas.height - 130;
            p.vy = 0; p.grav = 1; p.size = 25; this.players.push(p);
        }
    }
    update() {
        this.timer++;
        this.speed += 0.005; // Aceleração constante
        if (this.timer % Math.max(15, 40 - Math.floor(this.timer/200)) === 0) {
            this.obstacles.push({ x: canvas.width, y: Math.random() > 0.5 ? 100 : canvas.height - 140, w: 30, h: 40 });
        }
        this.obstacles.forEach(o => o.x -= this.speed);
        this.players.forEach(p => {
            if (!p.alive) return;
            if (keys[playerKeys[p.id].up]) { p.grav *= -1; keys[playerKeys[p.id].up] = false; sfx.beep(); }
            p.vy += 1.2 * p.grav; p.y += p.vy;
            if (p.y > canvas.height - 130) { p.y = canvas.height - 130; p.vy = 0; }
            if (p.y < 100) { p.y = 100; p.vy = 0; }
            this.obstacles.forEach(o => {
                if (p.x < o.x + o.w && p.x + p.size > o.x && p.y < o.y + o.h && p.y + p.size > o.y) p.alive = false;
            });
        });
        let alive = this.players.filter(p => p.alive);
        if (alive.length <= 1) { this.winner = alive.length ? alive[0].id : -1; this.isFinished = true; }
    }
    draw(ctx) {
        // Céu superior e inferior
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, canvas.width, 100);
        ctx.fillRect(0, canvas.height - 100, canvas.width, 100);
        
        // Área intermediária
        let gradient = ctx.createLinearGradient(0, 100, 0, canvas.height - 100);
        gradient.addColorStop(0, '#222');
        gradient.addColorStop(0.5, '#333');
        gradient.addColorStop(1, '#222');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 100, canvas.width, canvas.height - 200);
        
        // Bordas decorativas
        ctx.strokeStyle = '#ff6b6b';
        ctx.lineWidth = 3;
        ctx.strokeRect(0, 100, canvas.width, canvas.height - 200);
        
        // Obstáculos com efeito
        ctx.fillStyle = '#ff3e3e';
        ctx.shadowColor = 'rgba(255, 0, 0, 0.5)';
        ctx.shadowBlur = 15;
        this.obstacles.forEach(o => {
            ctx.fillRect(o.x, o.y, o.w, o.h);
            ctx.strokeStyle = '#ff0000';
            ctx.lineWidth = 2;
            ctx.strokeRect(o.x, o.y, o.w, o.h);
        });
        ctx.shadowColor = 'transparent';
        
        // Jogadores
        this.players.forEach(p => {
            if (p.alive) {
                // Sombra
                ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                ctx.fillRect(p.x - 2, p.y + p.size + 2, p.size, 5);
                
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x, p.y, p.size, p.size);
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 2;
                ctx.strokeRect(p.x, p.y, p.size, p.size);
            }
        });
    }
}
// ==========================================
// NOVOS MINIGAMES
// ==========================================

class PingPongGame {
    static gameName = "Ping Pong";
    constructor() {
        this.isFinished = false;
        this.winner = -1;
        this.ball = { x: canvas.width / 2, y: canvas.height / 2, vx: 4, vy: 4, r: 8 };
        this.players = Array.from({length: numPlayers}, (_, i) => ({
            id: i, x: i === 0 ? 20 : canvas.width - 20, y: canvas.height / 2, w: 15, h: 100, score: 0
        }));
    }
    update() {
        this.ball.x += this.ball.vx;
        this.ball.y += this.ball.vy;
        
        if (this.ball.y - this.ball.r < 0 || this.ball.y + this.ball.r > canvas.height) {
            this.ball.vy *= -1;
        }
        
        this.players.forEach((p, i) => {
            let moveUp = i === 0 ? keys[playerKeys[i].up] : keys[playerKeys[i].up];
            let moveDown = i === 0 ? keys[playerKeys[i].down] : keys[playerKeys[i].down];
            if (moveUp) p.y = Math.max(0, p.y - 6);
            if (moveDown) p.y = Math.min(canvas.height - p.h, p.y + 6);
            
            if (this.ball.x + this.ball.r > p.x && this.ball.x - this.ball.r < p.x + p.w &&
                this.ball.y > p.y && this.ball.y < p.y + p.h) {
                this.ball.vx *= -1.05;
                this.ball.vy += (this.ball.y - (p.y + p.h/2)) * 0.1;
                sfx.point();
            }
        });
        
        if (this.ball.x < 0) { this.players[1].score++; this.resetBall(); }
        if (this.ball.x > canvas.width) { this.players[0].score++; this.resetBall(); }
        
        if (this.players.some(p => p.score >= 5)) {
            this.winner = this.players.reduce((a, b) => a.score > b.score ? a : b).id;
            this.isFinished = true;
        }
    }
    resetBall() {
        this.ball.x = canvas.width / 2;
        this.ball.y = canvas.height / 2;
        this.ball.vx = (Math.random() > 0.5 ? 1 : -1) * 4;
        this.ball.vy = (Math.random() - 0.5) * 4;
    }
    draw(ctx) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#fff';
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(canvas.width / 2, 0);
        ctx.lineTo(canvas.width / 2, canvas.height);
        ctx.stroke();
        ctx.setLineDash([]);
        
        this.players.forEach((p, i) => {
            ctx.fillStyle = playerColors[i];
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = 'white';
            ctx.font = '24px Arial';
            ctx.textAlign = i === 0 ? 'left' : 'right';
            ctx.fillText(p.score, i === 0 ? 50 : canvas.width - 50, 50);
        });
        
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2);
        ctx.fill();
    }
}

class SnakeGame {
    static gameName = "Snake";
    constructor() {
        this.isFinished = false;
        this.winner = -1;
        this.gridSize = 20;
        this.snake = [{x: 10, y: 10}];
        this.food = {x: 15, y: 15};
        this.direction = {x: 1, y: 0};
        this.nextDirection = {x: 1, y: 0};
        this.timer = 0;
    }
    update() {
        this.timer++;
        if (this.timer % 5 !== 0) return;
        
        if (keys['KeyW'] || keys['ArrowUp']) this.nextDirection = {x: 0, y: -1};
        if (keys['KeyS'] || keys['ArrowDown']) this.nextDirection = {x: 0, y: 1};
        if (keys['KeyA'] || keys['ArrowLeft']) this.nextDirection = {x: -1, y: 0};
        if (keys['KeyD'] || keys['ArrowRight']) this.nextDirection = {x: 1, y: 0};
        
        if (this.nextDirection.x * this.direction.x + this.nextDirection.y * this.direction.y !== -1) {
            this.direction = this.nextDirection;
        }
        
        let head = {x: this.snake[0].x + this.direction.x, y: this.snake[0].y + this.direction.y};
        
        if (head.x < 0 || head.x >= canvas.width / this.gridSize || 
            head.y < 0 || head.y >= canvas.height / this.gridSize ||
            this.snake.some(s => s.x === head.x && s.y === head.y)) {
            this.winner = -1;
            this.isFinished = true;
            return;
        }
        
        this.snake.unshift(head);
        
        if (head.x === this.food.x && head.y === this.food.y) {
            sfx.point();
            this.food = {x: Math.floor(Math.random() * (canvas.width / this.gridSize)), 
                         y: Math.floor(Math.random() * (canvas.height / this.gridSize))};
        } else {
            this.snake.pop();
        }
    }
    draw(ctx) {
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = '#00ff00';
        this.snake.forEach((segment, i) => {
            let intensity = 100 + (i * 5) % 155;
            ctx.fillStyle = `rgb(0, ${intensity}, 0)`;
            ctx.fillRect(segment.x * this.gridSize + 2, segment.y * this.gridSize + 2, 
                         this.gridSize - 4, this.gridSize - 4);
        });
        
        ctx.fillStyle = '#ff3333';
        ctx.beginPath();
        ctx.arc((this.food.x + 0.5) * this.gridSize, (this.food.y + 0.5) * this.gridSize, 
                this.gridSize / 2 - 2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = 'white';
        ctx.font = '20px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`Comprimento: ${this.snake.length}`, 20, 30);
    }
}

class DodgeGame {
    static gameName = "Esquivar";
    constructor() {
        this.isFinished = false;
        this.winner = -1;
        this.players = Array.from({length: numPlayers}, (_, i) => ({
            id: i, x: (canvas.width / numPlayers) * i + 50, y: canvas.height - 60, size: 30, alive: true
        }));
        this.circles = [];
        this.timer = 0;
    }
    update() {
        this.timer++;
        if (this.timer % Math.max(20, 40 - Math.floor(this.timer / 100)) === 0) {
            this.circles.push({x: Math.random() * canvas.width, y: -20, r: 15, vy: 3 + this.timer / 500});
        }
        
        this.circles = this.circles.filter(c => c.y < canvas.height);
        this.circles.forEach(c => c.y += c.vy);
        
        this.players.forEach(p => {
            if (keys[playerKeys[p.id].left]) p.x = Math.max(0, p.x - 6);
            if (keys[playerKeys[p.id].right]) p.x = Math.min(canvas.width - p.size, p.x + 6);
            
            this.circles.forEach(c => {
                if (Math.hypot(p.x + p.size/2 - c.x, p.y + p.size/2 - c.y) < p.size/2 + c.r) {
                    p.alive = false;
                }
            });
        });
        
        let alive = this.players.filter(p => p.alive);
        if (alive.length <= 1) {
            this.winner = alive.length ? alive[0].id : -1;
            this.isFinished = true;
        }
    }
    draw(ctx) {
        let gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#1a1a3e');
        gradient.addColorStop(1, '#0d0d1f');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = '#ff6b6b';
        this.circles.forEach(c => {
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ff3333';
            ctx.lineWidth = 2;
            ctx.stroke();
        });
        
        this.players.forEach(p => {
            if (p.alive) {
                ctx.fillStyle = playerColors[p.id];
                ctx.fillRect(p.x, p.y, p.size, p.size);
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 2;
                ctx.strokeRect(p.x, p.y, p.size, p.size);
            }
        });
    }
}

class RaceGame {
    static gameName = "Corrida";
    constructor() {
        this.isFinished = false;
        this.winner = -1;
        this.players = Array.from({length: numPlayers}, (_, i) => ({
            id: i, x: 100 + i * 80, progress: 0, speed: 0, alive: true
        }));
        this.finishLine = canvas.width - 100;
    }
    update() {
        this.players.forEach(p => {
            if (keys[playerKeys[p.id].up]) p.speed = Math.min(p.speed + 0.8, 15);
            else p.speed = Math.max(p.speed - 0.5, 0);
            
            p.progress += p.speed;
            p.x = 100 + (p.progress / this.finishLine) * (canvas.width - 200);
            
            if (p.progress >= this.finishLine && p.alive) {
                p.alive = false;
                if (this.winner === -1) {
                    this.winner = p.id;
                    sfx.win();
                }
            }
        });
        
        if (this.winner !== -1 && this.players.filter(p => !p.alive).length >= numPlayers - 1) {
            this.isFinished = true;
        }
    }
    draw(ctx) {
        ctx.fillStyle = '#2d5016';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.strokeStyle = '#ffff00';
        ctx.setLineDash([20, 10]);
        ctx.lineWidth = 3;
        for (let i = 0; i < numPlayers; i++) {
            let y = 100 + i * 60;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
        ctx.setLineDash([]);
        
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(this.finishLine, 0);
        ctx.lineTo(this.finishLine, canvas.height);
        ctx.stroke();
        
        this.players.forEach(p => {
            let y = 100 + p.id * 60;
            ctx.fillStyle = playerColors[p.id];
            ctx.fillRect(p.x - 25, y - 20, 50, 40);
            ctx.fillStyle = 'black';
            ctx.fillRect(p.x - 20, y - 18, 15, 15);
            ctx.fillRect(p.x + 5, y - 18, 15, 15);
            
            ctx.fillStyle = 'white';
            ctx.font = '16px Arial';
            ctx.textAlign = 'left';
            ctx.fillText(`P${p.id + 1}`, 10, y + 5);
        });
    }
}

class BlocksGame {
    static gameName = "Quebra-Blocos";
    constructor() {
        this.isFinished = false;
        this.winner = -1;
        // paddles now vertical on left side
        this.players = Array.from({length: numPlayers}, (_, i) => ({
            id: i, x: 40, y: canvas.height / 2 - 30, w: 15, h: 60, balls: [], score: 0
        }));
        
        this.players.forEach(p => {
            // single ball starting to the right of paddle
            p.balls = [{x: p.x + p.w + 10, y: p.y + p.h/2, vx: 4, vy: 2}];
            p.blocks = [];
            // blocks arranged vertically on right side (6 rows x 3 columns)
            for (let row = 0; row < 6; row++) {
                for (let col = 0; col < 3; col++) {
                    let bx = canvas.width - 100 + row * 25;
                    let by = col * 80 + 40;
                    p.blocks.push({x: bx, y: by, w: 20, h: 60, alive: true});
                }
            }
        });
    }
    update() {
        this.players.forEach(p => {
            // paddle moves vertically now
            if (keys[playerKeys[p.id].up]) p.y = Math.max(0, p.y - 6);
            if (keys[playerKeys[p.id].down]) p.y = Math.min(canvas.height - p.h, p.y + 6);
            
            p.balls.forEach(ball => {
                ball.x += ball.vx;
                ball.y += ball.vy;
                
                // bounce off top/bottom
                if (ball.y - 5 < 0 || ball.y + 5 > canvas.height) ball.vy *= -1;
                // bounce off right wall
                if (ball.x + 5 > canvas.width) ball.vx *= -1;
                
                // paddle collision on left
                if (ball.x - 5 < p.x + p.w && ball.y > p.y && ball.y < p.y + p.h) {
                    ball.vx *= -1;
                    sfx.point();
                }

                // block collisions (invert vx)
                p.blocks.forEach(block => {
                    if (block.alive && ball.x + 5 > block.x && ball.x - 5 < block.x + block.w &&
                        ball.y > block.y && ball.y < block.y + block.h) {
                        block.alive = false;
                        ball.vx *= -1;
                        p.score++;
                        sfx.point();
                    }
                });
            });
            
            // remove off-screen balls and respawn if none
            p.balls = p.balls.filter(b => b.x > 0 && b.y > -20 && b.y < canvas.height + 20);
            if (p.balls.length === 0) {
                p.balls.push({x: p.x + p.w + 10, y: p.y + p.h/2, vx: 4, vy: (Math.random() - 0.5) * 4});
            }
        });
        
        let max = Math.max(...this.players.map(p => p.score));
        if (max >= 10 && this.players.some(p => p.score === max)) {
            this.winner = this.players.findIndex(p => p.score === max);
            this.isFinished = true;
        }
    }
    draw(ctx) {
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        this.players.forEach((p, i) => {
            let colors = ['#ff6b6b', '#4455ff', '#55ff55'];
            ctx.fillStyle = colors[i];
            p.blocks.forEach(block => {
                if (block.alive) {
                    ctx.fillRect(block.x, block.y, block.w, block.h);
                    ctx.strokeStyle = 'white';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(block.x, block.y, block.w, block.h);
                }
            });
            
            // paddle
            ctx.fillStyle = playerColors[p.id];
            ctx.fillRect(p.x, p.y, p.w, p.h);
            
            // balls
            ctx.fillStyle = '#ffff00';
            p.balls.forEach(ball => {
                ctx.beginPath();
                ctx.arc(ball.x, ball.y, 5, 0, Math.PI * 2);
                ctx.fill();
            });
            
            // score
            ctx.fillStyle = 'white';
            ctx.font = '16px Arial';
            ctx.textAlign = 'left';
            ctx.fillText(`P${p.id + 1}: ${p.score}`, 10, 30 + i*20);
        });
    }
}

const games = [GravityGame, SushiGame, MonsterGame, TankGame, CubeDashGame, SumoGame, CoinGame, FlappyGame, PingPongGame, SnakeGame, DodgeGame, RaceGame, BlocksGame];