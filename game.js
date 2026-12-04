const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score-val');
const waveEl = document.getElementById('wave-val');
const hpBarEl = document.getElementById('hp-bar');
const shieldValEl = document.getElementById('shield-val');
const weaponNameEl = document.getElementById('weapon-name');
const ammoValEl = document.getElementById('ammo-val');
const bossHudEl = document.getElementById('boss-hud');
const bossNameEl = document.getElementById('boss-name');
const bossHpBarEl = document.getElementById('boss-hp-bar');
const activeBuffsEl = document.getElementById('active-buffs');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');

let obstacles = [];

function buildObstacles() {
    const w = canvas.width;
    const h = canvas.height;
    const wallT = 22;

    obstacles = [
        { x: w * 0.5 - 45, y: h * 0.5 - 24, w: 90, h: 48 },
        { x: w * 0.24 - wallT / 2, y: h * 0.22, w: wallT, h: h * 0.22 },
        { x: w * 0.24 - wallT / 2, y: h * 0.56, w: wallT, h: h * 0.22 },
        { x: w * 0.76 - wallT / 2, y: h * 0.22, w: wallT, h: h * 0.22 },
        { x: w * 0.76 - wallT / 2, y: h * 0.56, w: wallT, h: h * 0.22 },
        { x: w * 0.34, y: h * 0.24 - wallT / 2, w: w * 0.12, h: wallT },
        { x: w * 0.54, y: h * 0.24 - wallT / 2, w: w * 0.12, h: wallT },
        { x: w * 0.34, y: h * 0.76 - wallT / 2, w: w * 0.12, h: wallT },
        { x: w * 0.54, y: h * 0.76 - wallT / 2, w: w * 0.12, h: wallT },
        { x: w * 0.10, y: h * 0.16, w: 68, h: 36 },
        { x: w * 0.90 - 68, y: h * 0.16, w: 68, h: 36 },
        { x: w * 0.10, y: h * 0.84 - 36, w: 68, h: 36 },
        { x: w * 0.90 - 68, y: h * 0.84 - 36, w: 68, h: 36 }
    ];
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    buildObstacles();
}
window.addEventListener('resize', resize);

const WEAPONS = {
    rifle:   { name: 'ШТУРМОВА ГВИНТІВКА', mag: 24, reloadTime: 65, fireRate: 11, speed: 14, damage: 22, pellets: 1, spread: 0.04, color: '#00f0ff' },
    shotgun: { name: 'БОЙОВИЙ ДРОБОВИК',   mag: 8,  reloadTime: 85, fireRate: 28, speed: 12, damage: 16, pellets: 6, spread: 0.28, color: '#f97316' },
    smg:     { name: 'КУЛЕМЕТ «ВУЛИК»',    mag: 45, reloadTime: 75, fireRate: 5,  speed: 15, damage: 13, pellets: 1, spread: 0.11, color: '#facc15' }
};

const BUFF_DEFS = {
    speed:  { label: 'ШВИДКІСТЬ',    color: '#38bdf8', duration: 480 },
    damage: { label: '2X УРОН',      color: '#f97316', duration: 480 }
};

let gameRunning = false;
let score = 0;
let kills = 0;
let wave = 1;
let enemiesToSpawn = 10;
let spawnTimer = 0;
let ambientBuffTimer = 0;
let screenShake = 0;

const keys = {};
let mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, down: false };

window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyR' && gameRunning) startReload();
});
window.addEventListener('keyup', e => keys[e.code] = false);

canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});
canvas.addEventListener('mousedown', e => { if (e.button === 0) mouse.down = true; });
window.addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });

const player = {
    x: window.innerWidth / 2,
    y: window.innerHeight - 110,
    radius: 16,
    baseSpeed: 4.5,
    hp: 100,
    maxHp: 100,
    shield: 0,
    angle: 0,
    weaponKey: 'rifle',
    ammo: 24,
    fireCooldown: 0,
    reloadTimer: 0,
    invuln: 0,
    buffs: {}
};

let bullets = [];
let enemies = [];
let pickups = [];
let particles = [];
let floatingTexts = [];
let boss = null;

function rectCircleCollide(rx, ry, rw, rh, cx, cy, cr) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return (dx * dx + dy * dy) < (cr * cr);
}

function findSafeSpawnPoint(radius = 20) {
    for (let attempt = 0; attempt < 35; attempt++) {
        const px = 80 + Math.random() * Math.max(100, canvas.width - 160);
        const py = 95 + Math.random() * Math.max(100, canvas.height - 190);
        const blocked = obstacles.some(o => rectCircleCollide(o.x, o.y, o.w, o.h, px, py, radius + 12));
        if (!blocked) return { x: px, y: py };
    }
    return { x: canvas.width / 2, y: canvas.height - 110 };
}

function resetGame() {
    score = 0;
    kills = 0;
    wave = 1;
    enemiesToSpawn = 10;
    spawnTimer = 35;
    ambientBuffTimer = 260;
    const spawn = findSafeSpawnPoint(player.radius);
    player.x = spawn.x;
    player.y = spawn.y;
    player.hp = 100;
    player.shield = 0;
    player.weaponKey = 'rifle';
    player.ammo = WEAPONS.rifle.mag;
    player.fireCooldown = 0;
    player.reloadTimer = 0;
    player.invuln = 0;
    player.buffs = {};
    bullets = [];
    enemies = [];
    pickups = [];
    particles = [];
    floatingTexts = [];
    boss = null;
    bossHudEl.classList.add('hidden');
    updateHUD();
}

resize();

function startReload() {
    const w = WEAPONS[player.weaponKey];
    if (player.reloadTimer > 0 || player.ammo === w.mag) return;
    player.reloadTimer = w.reloadTime;
    addFloatingText(player.x, player.y - 28, 'ПЕРЕЗАРЯДКА...', '#94a3b8');
}

function addFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, life: 55 });
}

function createParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = Math.random() * 4.5 + 1;
        particles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 24,
            maxLife: 24,
            color,
            size: Math.random() * 3.5 + 1.5
        });
    }
}

function damagePlayer(amount) {
    if (player.invuln > 0) return;

    if (player.shield > 0) {
        const absorbed = Math.min(player.shield, amount);
        player.shield -= absorbed;
        const leftover = amount - absorbed;
        player.invuln = 22;
        screenShake = 6;
        if (leftover > 0) {
            player.hp = Math.max(0, player.hp - leftover);
        } else {
            addFloatingText(player.x, player.y - 26, 'ЩИТ!', '#2dd4bf');
            if (player.hp <= 0) endGame();
            return;
        }
    } else {
        player.hp = Math.max(0, player.hp - amount);
        player.invuln = 28;
        screenShake = 10;
    }

    createParticles(player.x, player.y, '#ef4444', 10);
    if (player.hp <= 0) {
        endGame();
    }
}

function spawnEnemy() {
    const edge = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    if (edge === 0) { x = Math.random() * canvas.width; y = -25; }
    if (edge === 1) { x = canvas.width + 25; y = Math.random() * canvas.height; }
    if (edge === 2) { x = Math.random() * canvas.width; y = canvas.height + 25; }
    if (edge === 3) { x = -25; y = Math.random() * canvas.height; }

    const isRusher = Math.random() < 0.34 + wave * 0.03;
    enemies.push({
        x, y,
        radius: isRusher ? 13 : 17,
        speed: isRusher ? 2.6 + wave * 0.12 : 1.5 + wave * 0.08,
        hp: isRusher ? 30 + wave * 6 : 55 + wave * 10,
        isRusher,
        color: isRusher ? '#f43f5e' : '#a855f7',
        shootTimer: Math.random() * 70 + 45
    });
}

function spawnBoss() {
    const bossLevel = Math.floor(wave / 3);
    const names = ['ВАРДЕН-01', 'КОЛОС «ТИТАН»', 'ОМЕГА-ШТУРМОВИК'];
    const spot = findSafeSpawnPoint(30);
    const maxHp = 650 + bossLevel * 450;

    boss = {
        x: spot.x,
        y: spot.y,
        radius: 28,
        speed: 1.85 + bossLevel * 0.15,
        hp: maxHp,
        maxHp,
        name: `${names[(bossLevel - 1) % names.length]} (РІВЕНЬ ${bossLevel})`,
        attackTimer: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0
    };

    bossNameEl.textContent = boss.name;
    bossHpBarEl.style.width = '100%';
    bossHudEl.classList.remove('hidden');
    addFloatingText(canvas.width / 2, 120, `⚠️ БОС: ${boss.name} ⚠️`, '#ff2a55');
}

function spawnPickup(x, y, forcedType = null) {
    const pool = [
        { type: 'heal',    badge: '+HP', label: '+30 HP',     color: '#4ade80' },
        { type: 'shield',  badge: 'SHD', label: '+40 ЩИТ',    color: '#2dd4bf' },
        { type: 'speed',   badge: 'SPD', label: 'ШВИДКІСТЬ!', color: '#38bdf8' },
        { type: 'damage',  badge: '2X',  label: '2X УРОН!',   color: '#f97316' },
        { type: 'shotgun', badge: 'SG',  label: 'ДРОБОВИК!',  color: '#fb923c' },
        { type: 'smg',     badge: 'SMG', label: 'КУЛЕМЕТ!',   color: '#facc15' },
        { type: 'rifle',   badge: 'AR',  label: 'ГВИНТІВКА!', color: '#00f0ff' }
    ];
    const item = forcedType ? pool.find(p => p.type === forcedType) : pool[Math.floor(Math.random() * pool.length)];
    if (!item) return;
    pickups.push({ x, y, radius: 15, ...item });
}

function shoot() {
    const w = WEAPONS[player.weaponKey];
    if (player.reloadTimer > 0 || player.fireCooldown > 0) return;

    if (player.ammo <= 0) {
        startReload();
        return;
    }

    player.ammo--;
    player.fireCooldown = w.fireRate;
    const dmgMult = player.buffs.damage > 0 ? 2 : 1;
    screenShake = Math.max(screenShake, player.weaponKey === 'shotgun' ? 6 : 2.5);

    for (let i = 0; i < w.pellets; i++) {
        const spreadAngle = player.angle + (Math.random() - 0.5) * w.spread;
        bullets.push({
            x: player.x + Math.cos(player.angle) * 20,
            y: player.y + Math.sin(player.angle) * 20,
            vx: Math.cos(spreadAngle) * w.speed,
            vy: Math.sin(spreadAngle) * w.speed,
            damage: w.damage * dmgMult,
            color: player.buffs.damage > 0 ? '#ff2a55' : w.color,
            fromPlayer: true,
            life: 72
        });
    }

    if (player.ammo === 0) startReload();
}

function moveWithObstacles(entity, nextX, nextY) {
    const clampedX = Math.max(entity.radius + 6, Math.min(canvas.width - entity.radius - 6, nextX));
    const clampedY = Math.max(entity.radius + 6, Math.min(canvas.height - entity.radius - 6, nextY));

    const hitX = obstacles.some(o => rectCircleCollide(o.x, o.y, o.w, o.h, clampedX, entity.y, entity.radius));
    if (!hitX) entity.x = clampedX;

    const hitY = obstacles.some(o => rectCircleCollide(o.x, o.y, o.w, o.h, entity.x, clampedY, entity.radius));
    if (!hitY) entity.y = clampedY;

    return hitX || hitY;
}

function updateHUD() {
    const w = WEAPONS[player.weaponKey];
    scoreEl.textContent = score.toLocaleString();
    waveEl.textContent = wave;
    hpBarEl.style.width = `${(player.hp / player.maxHp) * 100}%`;
    shieldValEl.textContent = `Щит: ${Math.round(player.shield)}`;
    weaponNameEl.textContent = w.name;
    ammoValEl.textContent = player.reloadTimer > 0 ? 'RELOAD' : `${player.ammo} / ${w.mag}`;

    activeBuffsEl.innerHTML = '';
    for (const [key, time] of Object.entries(player.buffs)) {
        if (time > 0 && BUFF_DEFS[key]) {
            const def = BUFF_DEFS[key];
            const div = document.createElement('div');
            div.className = 'buff-badge';
            div.style.borderLeftColor = def.color;
            div.style.color = def.color;
            div.textContent = `${def.label} — ${(time / 60).toFixed(1)}с`;
            activeBuffsEl.appendChild(div);
        }
    }
}

function update() {
    if (!gameRunning) return;

    if (screenShake > 0) screenShake *= 0.84;
    if (player.invuln > 0) player.invuln--;
    if (player.fireCooldown > 0) player.fireCooldown--;

    for (const key in player.buffs) {
        if (player.buffs[key] > 0) player.buffs[key]--;
    }

    if (player.reloadTimer > 0) {
        player.reloadTimer--;
        if (player.reloadTimer === 0) {
            player.ammo = WEAPONS[player.weaponKey].mag;
        }
    }

    // Періодична поява бустів на арені
    ambientBuffTimer--;
    if (ambientBuffTimer <= 0 && pickups.length < 4) {
        ambientBuffTimer = 320;
        const spot = findSafeSpawnPoint(16);
        spawnPickup(spot.x, spot.y);
    }

    // Рух гравця
    let mx = 0, my = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) my += 1;

    const currentSpeed = player.baseSpeed * (player.buffs.speed > 0 ? 1.45 : 1);
    if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        moveWithObstacles(player, player.x + (mx / len) * currentSpeed, player.y + (my / len) * currentSpeed);
    }

    player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    if (mouse.down) shoot();

    // Хвилі та спавн ворогів / босів
    if (!boss) {
        if (enemiesToSpawn > 0) {
            spawnTimer--;
            if (spawnTimer <= 0) {
                spawnEnemy();
                enemiesToSpawn--;
                spawnTimer = Math.max(22, 60 - wave * 3);
            }
        } else if (enemies.length === 0) {
            wave++;
            if (wave % 3 === 0) {
                spawnBoss();
            } else {
                enemiesToSpawn = 10 + wave * 3;
                addFloatingText(canvas.width / 2, canvas.height / 2 - 45, `ХВИЛЯ ${wave}!`, '#facc15');
            }
        }
    }

    // Логіка Боса
    if (boss) {
        const angToPlayer = Math.atan2(player.y - boss.y, player.x - boss.x);
        boss.attackTimer++;

        if (boss.dashTimer > 0) {
            boss.dashTimer--;
            const hitObstacle = moveWithObstacles(boss, boss.x + boss.dashVx, boss.y + boss.dashVy);
            if (hitObstacle) boss.dashTimer = 0;
        } else {
            const nextX = boss.x + Math.cos(angToPlayer) * boss.speed;
            const nextY = boss.y + Math.sin(angToPlayer) * boss.speed;
            const hitObstacle = moveWithObstacles(boss, nextX, nextY);
            if (hitObstacle) {
                moveWithObstacles(boss, boss.x + Math.cos(angToPlayer + Math.PI / 2) * boss.speed, boss.y + Math.sin(angToPlayer + Math.PI / 2) * boss.speed);
            }
        }

        // Ривок боса кожні 240 тіків
        if (boss.attackTimer % 240 === 180) {
            boss.dashTimer = 18;
            boss.dashVx = Math.cos(angToPlayer) * 8.5;
            boss.dashVy = Math.sin(angToPlayer) * 8.5;
        }

        // Віяло куль боса
        if (boss.attackTimer % 75 === 0) {
            for (let offset = -0.32; offset <= 0.32; offset += 0.16) {
                const shotAng = angToPlayer + offset;
                bullets.push({
                    x: boss.x + Math.cos(shotAng) * (boss.radius + 6),
                    y: boss.y + Math.sin(shotAng) * (boss.radius + 6),
                    vx: Math.cos(shotAng) * 5.8,
                    vy: Math.sin(shotAng) * 5.8,
                    damage: 16,
                    color: '#ff2a55',
                    fromPlayer: false,
                    life: 110
                });
            }
        }

        // Контакт з босом
        if (Math.hypot(boss.x - player.x, boss.y - player.y) < boss.radius + player.radius) {
            damagePlayer(25);
        }
    }

    // Оновлення куль
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx;
        b.y += b.vy;
        b.life--;

        const hitWall = obstacles.some(o => b.x > o.x && b.x < o.x + o.w && b.y > o.y && b.y < o.y + o.h);
        if (hitWall || b.life <= 0 || b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) {
            if (hitWall) createParticles(b.x, b.y, b.color, 4);
            bullets.splice(i, 1);
            continue;
        }

        if (b.fromPlayer) {
            let hitTarget = false;

            // Попадання в боса
            if (boss && Math.hypot(b.x - boss.x, b.y - boss.y) < boss.radius + 4) {
                boss.hp -= b.damage;
                hitTarget = true;
                createParticles(b.x, b.y, b.color, 5);
                bossHpBarEl.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;

                if (boss.hp <= 0) {
                    kills++;
                    const bossPts = 1200;
                    score += bossPts;
                    screenShake = 20;
                    createParticles(boss.x, boss.y, '#ff2a55', 45);
                    addFloatingText(boss.x, boss.y, `БОС ЗНИЩЕНИЙ! +${bossPts}`, '#facc15');
                    spawnPickup(boss.x - 24, boss.y, 'heal');
                    spawnPickup(boss.x + 24, boss.y, 'damage');
                    boss = null;
                    bossHudEl.classList.add('hidden');
                    wave++;
                    enemiesToSpawn = 10 + wave * 3;
                }
            }

            // Попадання у звичайних ворогів
            if (!hitTarget) {
                for (let j = enemies.length - 1; j >= 0; j--) {
                    const e = enemies[j];
                    if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + 4) {
                        e.hp -= b.damage;
                        hitTarget = true;
                        createParticles(b.x, b.y, b.color, 5);

                        if (e.hp <= 0) {
                            kills++;
                            const pts = e.isRusher ? 120 : 180;
                            score += pts;
                            createParticles(e.x, e.y, e.color, 18);
                            addFloatingText(e.x, e.y, `+${pts}`, '#00f0ff');
                            if (Math.random() < 0.30) spawnPickup(e.x, e.y);
                            enemies.splice(j, 1);
                        }
                        break;
                    }
                }
            }

            if (hitTarget) {
                bullets.splice(i, 1);
                continue;
            }
        } else {
            if (Math.hypot(b.x - player.x, b.y - player.y) < player.radius + 3) {
                bullets.splice(i, 1);
                damagePlayer(b.damage);
            }
        }
    }

    // Оновлення звичайних ворогів
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const ang = Math.atan2(player.y - e.y, player.x - e.x);
        const stepX = e.x + Math.cos(ang) * e.speed;
        const stepY = e.y + Math.sin(ang) * e.speed;

        const hitObstacle = moveWithObstacles(e, stepX, stepY);
        if (hitObstacle) {
            moveWithObstacles(e, e.x + Math.cos(ang + Math.PI / 2) * e.speed, e.y + Math.sin(ang + Math.PI / 2) * e.speed);
        }

        if (Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius) {
            damagePlayer(20);
        }

        if (!e.isRusher) {
            e.shootTimer--;
            if (e.shootTimer <= 0) {
                e.shootTimer = 95;
                bullets.push({
                    x: e.x + Math.cos(ang) * 18,
                    y: e.y + Math.sin(ang) * 18,
                    vx: Math.cos(ang) * 5.2,
                    vy: Math.sin(ang) * 5.2,
                    damage: 12,
                    color: '#ff2a55',
                    fromPlayer: false,
                    life: 95
                });
            }
        }
    }

    // Підбір бустів та зброї
    for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        if (Math.hypot(player.x - p.x, player.y - p.y) < player.radius + p.radius + 6) {
            if (p.type === 'heal') {
                player.hp = Math.min(player.maxHp, player.hp + 30);
            } else if (p.type === 'shield') {
                player.shield = Math.min(100, player.shield + 40);
            } else if (BUFF_DEFS[p.type]) {
                player.buffs[p.type] = BUFF_DEFS[p.type].duration;
            } else {
                player.weaponKey = p.type;
                player.ammo = WEAPONS[p.type].mag;
                player.reloadTimer = 0;
            }
            addFloatingText(p.x, p.y - 16, p.label, p.color);
            pickups.splice(i, 1);
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life--;
        if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y -= 0.9;
        ft.life--;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    updateHUD();
}

function draw() {
    ctx.save();
    if (screenShake > 0.4) {
        ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }

    obstacles.forEach(o => {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.strokeRect(o.x, o.y, o.w, o.h);
    });

    pickups.forEach(p => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.font = 'bold 10px Segoe UI';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.badge, p.x, p.y + 1);
        ctx.restore();
    });

    bullets.forEach(b => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.fromPlayer ? 3.5 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = b.color;
        ctx.fill();
        ctx.restore();
    });

    enemies.forEach(e => {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    });

    if (boss) {
        ctx.save();
        ctx.translate(boss.x, boss.y);
        ctx.beginPath();
        ctx.arc(0, 0, boss.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#2a0818';
        ctx.strokeStyle = '#ff2a55';
        ctx.lineWidth = 3.5;
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#ff2a55';
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fillStyle = boss.dashTimer > 0 ? '#facc15' : '#ff2a55';
        ctx.fill();
        ctx.restore();
    }

    if (gameRunning && (player.invuln === 0 || Math.floor(player.invuln / 4) % 2 === 0)) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);

        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(8, -3, 16, 6);

        ctx.beginPath();
        ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();

        if (player.shield > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, player.radius + 6, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(45, 212, 191, 0.75)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        ctx.restore();
    }

    particles.forEach(pt => {
        ctx.save();
        ctx.globalAlpha = pt.life / pt.maxLife;
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
        ctx.restore();
    });

    floatingTexts.forEach(ft => {
        ctx.save();
        ctx.globalAlpha = ft.life / 55;
        ctx.font = 'bold 13px Segoe UI';
        ctx.fillStyle = ft.color;
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    });

    ctx.restore();
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

function startGame() {
    resetGame();
    gameRunning = true;
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
}

function endGame() {
    gameRunning = false;
    document.getElementById('final-score').textContent = score.toLocaleString();
    document.getElementById('final-kills').textContent = kills;
    gameOverScreen.classList.remove('hidden');
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

loop();