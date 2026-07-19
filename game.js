(() => {
      const canvas = document.getElementById('gameCanvas');
      const ctx = canvas.getContext('2d');
      const nextCanvas = document.getElementById('nextCanvas');
      const nextCtx = nextCanvas.getContext('2d');
      const scoreEl = document.getElementById('score');
      const bestEl = document.getElementById('best');
      const toast = document.getElementById('toast');
      const langToggle = document.getElementById('langToggle');
      const soundToggle = document.getElementById('soundToggle');
      const gameArea = document.getElementById('gameArea');
      const W = 420;
      const H = 640;
      const SCALE = 2;
      const DROP_Y = 76;
      const DANGER_Y = 108;
      const FLOOR = 626;
      const GRAVITY = 980;
      const AIR = 0.999;
      const BOUNCE = 0.25;
      const fruits = [
        { name: '樱桃', en: 'Cherry', r: 16, color: '#e64d4d', shade: '#b72e3c', mark: '樱' },
        { name: '草莓', en: 'Strawberry', r: 22, color: '#f05c55', shade: '#c83843', mark: '莓' },
        { name: '橘子', en: 'Orange', r: 28, color: '#ff9c38', shade: '#e26b24', mark: '橘' },
        { name: '柠檬', en: 'Lemon', r: 34, color: '#f5d84f', shade: '#d2ac24', mark: '柠' },
        { name: '猕猴桃', en: 'Kiwi', r: 40, color: '#91b94d', shade: '#587c3b', mark: '猕' },
        { name: '番茄', en: 'Tomato', r: 47, color: '#e95c45', shade: '#b83732', mark: '番' },
        { name: '椰子', en: 'Coconut', r: 54, color: '#98704b', shade: '#684631', mark: '椰' },
        { name: '桃子', en: 'Peach', r: 62, color: '#f58f7a', shade: '#d76165', mark: '桃' },
        { name: '菠萝', en: 'Pineapple', r: 70, color: '#e9b942', shade: '#b97e25', mark: '菠' },
        { name: '哈密瓜', en: 'Melon', r: 79, color: '#b8d978', shade: '#72a858', mark: '瓜' },
        { name: '大西瓜', en: 'Watermelon', r: 90, color: '#5eaa65', shade: '#28734a', mark: '西' }
      ];

      const copy = {
        zh: { title: '合成大西瓜', lede: '让相同的果实相遇。越靠近西瓜，留给犹豫的空间就越少。', controls: '移动瞄准 · 点击落果', score: '分数', best: '最高', next: '下一颗水果', game: '合成大西瓜游戏', board: '游戏区域', restart: '重新开始', soundOn: '关闭音效', soundOff: '开启音效', fresh: '新果篮已备好', watermelon: '大西瓜达成！', overEyebrow: 'ORCHARD CLOSED', overTitle: '果篮满啦', overScore: '本局得分', playAgain: '再来一篮' },
        en: { title: '合成大西瓜', lede: 'Bring matching fruits together. The closer you get to a watermelon, the less room you have to hesitate.', controls: 'Move to aim · Tap to drop', score: 'SCORE', best: 'BEST', next: 'Next fruit', game: 'Watermelon merge game', board: 'Game board', restart: 'Restart', soundOn: 'Mute sound', soundOff: 'Enable sound', fresh: 'A fresh basket is ready', watermelon: 'Watermelon achieved!', overEyebrow: 'ORCHARD CLOSED', overTitle: 'Basket is full', overScore: 'Score this round', playAgain: 'Play again' }
      };
      let language = 'zh';

      let bodies = [];
      let particles = [];
      let aimX = W / 2;
      let currentType = 0;
      let nextType = 1;
      let score = 0;
      let best = 0;
      let lastTime = performance.now();
      let canDrop = true;
      let gameOver = false;
      let overTimer = 0;
      let shake = 0;
      let bodyId = 0;
      let toastTimer;
      let audioContext;
      let soundOn = true;
      const extensionStorage = globalThis.chrome?.storage?.local;

      function saveState(values) {
        if (extensionStorage) {
          extensionStorage.set(values);
          return;
        }
        if ('best' in values) localStorage.setItem('watermelon-best', String(values.best));
        if ('language' in values) localStorage.setItem('watermelon-language', values.language);
        if ('soundOn' in values) localStorage.setItem('watermelon-sound', values.soundOn ? 'on' : 'off');
      }

      async function loadState() {
        if (extensionStorage) return extensionStorage.get({ best: 0, language: 'zh', soundOn: true });
        return {
          best: Number(localStorage.getItem('watermelon-best') || 0),
          language: localStorage.getItem('watermelon-language') || 'zh',
          soundOn: localStorage.getItem('watermelon-sound') !== 'off'
        };
      }

      function t(key) { return copy[language][key]; }

      function applyLanguage() {
        document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
        document.title = '合成大西瓜';
        document.querySelectorAll('[data-i18n]').forEach(node => { node.textContent = t(node.dataset.i18n); });
        document.querySelector('.metric-label').textContent = t('score');
        document.querySelector('.metric:last-child .metric-label').textContent = t('best');
        document.querySelector('#nextCanvas').setAttribute('aria-label', t('next'));
        gameArea.setAttribute('aria-label', t('game'));
        canvas.setAttribute('aria-label', t('board'));
        const restart = document.getElementById('restart');
        restart.title = t('restart');
        restart.setAttribute('aria-label', t('restart'));
        soundToggle.title = soundOn ? t('soundOn') : t('soundOff');
        soundToggle.setAttribute('aria-label', soundToggle.title);
        soundToggle.textContent = soundOn ? '◖)))' : '◖×';
        langToggle.setAttribute('aria-label', language === 'zh' ? 'Switch to English' : '切换到中文');
        drawNext();
      }

      function ensureAudio() {
        if (!soundOn) return;
        if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
        if (audioContext.state === 'suspended') audioContext.resume();
      }

      function tone(frequency, duration, type = 'sine', volume = .045, delay = 0) {
        if (!soundOn) return;
        ensureAudio();
        const start = audioContext.currentTime + delay;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + .012);
        gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + duration + .02);
      }

      function playDrop() { tone(180, .08, 'triangle', .035); tone(105, .11, 'sine', .018, .035); }
      function playMerge(type) {
        const root = 240 + type * 22;
        tone(root, .12, 'sine', .045);
        tone(root * 1.25, .16, 'sine', .035, .055);
        tone(root * 1.5, .22, 'triangle', .03, .11);
      }
      function playGameOver() { tone(180, .24, 'sawtooth', .025); tone(120, .34, 'sine', .03, .16); }

      bestEl.textContent = best;

      function randomStarter() {
        const roll = Math.random();
        return roll < .42 ? 0 : roll < .72 ? 1 : roll < .91 ? 2 : 3;
      }

      function reset() {
        bodies = [];
        particles = [];
        aimX = W / 2;
        currentType = randomStarter();
        nextType = randomStarter();
        score = 0;
        gameOver = false;
        overTimer = 0;
        canDrop = true;
        scoreEl.textContent = '0';
        drawNext();
      }

      function showToast(message) {
        clearTimeout(toastTimer);
        toast.textContent = message;
        toast.classList.add('show');
        toastTimer = setTimeout(() => toast.classList.remove('show'), 1500);
      }

      function drawFruit(target, x, y, type, scale = 1, rotation = 0, alpha = 1) {
        const f = fruits[type];
        const r = f.r * scale;
        target.save();
        target.globalAlpha = alpha;
        target.translate(x, y);
        target.rotate(rotation);

        const gradient = target.createRadialGradient(-r * .35, -r * .4, r * .08, 0, 0, r);
        gradient.addColorStop(0, '#fff3');
        gradient.addColorStop(.18, f.color);
        gradient.addColorStop(1, f.shade);
        target.fillStyle = gradient;
        if (type === 0) {
          [-.52, .52].forEach(offset => { target.beginPath(); target.arc(offset * r, .12 * r, .58 * r, 0, Math.PI * 2); target.fill(); });
          target.strokeStyle = '#3f7748'; target.lineWidth = Math.max(1.5, r * .1);
          target.beginPath(); target.moveTo(-.18 * r, -.28 * r); target.quadraticCurveTo(-.08 * r, -.88 * r, -.42 * r, -1.04 * r); target.moveTo(.18 * r, -.28 * r); target.quadraticCurveTo(.08 * r, -.88 * r, -.42 * r, -1.04 * r); target.stroke();
          target.fillStyle = '#7cb45b'; target.beginPath(); target.ellipse(-.17 * r, -1.03 * r, .34 * r, .13 * r, -.3, 0, Math.PI * 2); target.fill();
        } else if (type === 1) {
          target.beginPath(); target.moveTo(0, r); target.bezierCurveTo(-.95 * r, .53 * r, -.9 * r, -.28 * r, 0, -.72 * r); target.bezierCurveTo(.9 * r, -.28 * r, .95 * r, .53 * r, 0, r); target.fill();
          target.fillStyle = '#6ca44d'; target.beginPath(); for (let i = -2; i <= 2; i++) { target.lineTo(i * .25 * r, -.68 * r - Math.abs(i) * .08 * r); target.lineTo((i + .12) * .25 * r, -.98 * r); } target.fill();
          target.fillStyle = '#ffe4a3'; [-.4, 0, .4].forEach(px => { target.beginPath(); target.ellipse(px * r, -.05 * r, .055 * r, .11 * r, px, 0, Math.PI * 2); target.fill(); });
        } else if (type === 2) {
          target.beginPath(); target.arc(0, 0, r - 1, 0, Math.PI * 2); target.fill();
          target.fillStyle = '#f7c26b'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; target.beginPath(); target.arc(Math.cos(a) * .67 * r, Math.sin(a) * .67 * r, Math.max(1, r * .035), 0, Math.PI * 2); target.fill(); }
          target.fillStyle = '#5a9b56'; target.beginPath(); target.ellipse(0, -r * .9, r * .16, r * .3, -.35, 0, Math.PI * 2); target.fill();
        } else if (type === 3) {
          target.beginPath(); target.ellipse(0, 0, .76 * r, r, 0, 0, Math.PI * 2); target.fill();
          target.strokeStyle = 'rgba(161,111,22,.45)'; target.lineWidth = Math.max(1, r * .03); for (let i = -2; i <= 2; i++) { target.beginPath(); target.moveTo(i * .2 * r, -.64 * r); target.quadraticCurveTo(i * .3 * r, 0, i * .2 * r, .64 * r); target.stroke(); }
          target.fillStyle = '#6ca44d'; target.beginPath(); target.ellipse(.05 * r, -1.01 * r, .16 * r, .32 * r, -.55, 0, Math.PI * 2); target.fill();
        } else if (type === 4) {
          target.beginPath(); target.arc(0, 0, r - 1, 0, Math.PI * 2); target.fill();
          target.fillStyle = '#b9d870'; target.beginPath(); target.arc(0, 0, .72 * r, 0, Math.PI * 2); target.fill();
          target.fillStyle = '#f7e9c8'; target.beginPath(); target.arc(0, 0, .62 * r, 0, Math.PI * 2); target.fill();
          target.fillStyle = '#334c35'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; target.beginPath(); target.ellipse(Math.cos(a) * .43 * r, Math.sin(a) * .43 * r, .035 * r, .09 * r, a, 0, Math.PI * 2); target.fill(); }
        } else if (type === 5) {
          target.beginPath(); target.moveTo(0, -.93 * r); target.bezierCurveTo(.3 * r, -1.1 * r, .8 * r, -.83 * r, .92 * r, -.2 * r); target.bezierCurveTo(1.08 * r, .6 * r, .55 * r, .98 * r, 0, .93 * r); target.bezierCurveTo(-.55 * r, .98 * r, -1.08 * r, .6 * r, -.92 * r, -.2 * r); target.bezierCurveTo(-.8 * r, -.83 * r, -.3 * r, -1.1 * r, 0, -.93 * r); target.fill();
          target.fillStyle = '#4e944e'; target.beginPath(); target.moveTo(0, -.65 * r); target.lineTo(-.45 * r, -.94 * r); target.lineTo(-.08 * r, -.96 * r); target.lineTo(0, -.72 * r); target.lineTo(.08 * r, -.96 * r); target.lineTo(.45 * r, -.94 * r); target.closePath(); target.fill();
        } else if (type === 6) {
          target.beginPath(); target.ellipse(0, 0, .87 * r, r, 0, 0, Math.PI * 2); target.fill();
          target.strokeStyle = 'rgba(53,31,22,.35)'; target.lineWidth = Math.max(1, r * .035); target.beginPath(); target.ellipse(0, 0, .62 * r, .8 * r, 0, 0, Math.PI * 2); target.stroke(); target.beginPath(); target.arc(0, -.38 * r, .16 * r, 0, Math.PI * 2); target.stroke();
        } else if (type === 7) {
          target.beginPath(); target.moveTo(0, .98 * r); target.bezierCurveTo(-.98 * r, .72 * r, -.92 * r, -.58 * r, -.12 * r, -.96 * r); target.bezierCurveTo(.15 * r, -1.06 * r, .96 * r, -.62 * r, .92 * r, .2 * r); target.bezierCurveTo(.88 * r, .68 * r, .42 * r, .94 * r, 0, .98 * r); target.fill();
          target.strokeStyle = 'rgba(166,67,67,.5)'; target.lineWidth = Math.max(1, r * .03); target.beginPath(); target.moveTo(0, -.82 * r); target.quadraticCurveTo(-.22 * r, 0, 0, .84 * r); target.stroke();
          target.fillStyle = '#5d984e'; target.beginPath(); target.ellipse(.03 * r, -.96 * r, .2 * r, .34 * r, -.45, 0, Math.PI * 2); target.fill();
        } else if (type === 8) {
          target.beginPath(); target.moveTo(-.66 * r, -.45 * r); target.lineTo(-.52 * r, .68 * r); target.quadraticCurveTo(0, 1.02 * r, .52 * r, .68 * r); target.lineTo(.66 * r, -.45 * r); target.closePath(); target.fill();
          target.strokeStyle = 'rgba(126,79,26,.45)'; target.lineWidth = Math.max(1, r * .035); for (let i = -2; i <= 2; i++) { target.beginPath(); target.moveTo(i * .25 * r - .28 * r, -.45 * r); target.lineTo(i * .25 * r + .28 * r, .7 * r); target.stroke(); target.beginPath(); target.moveTo(i * .25 * r + .28 * r, -.45 * r); target.lineTo(i * .25 * r - .28 * r, .7 * r); target.stroke(); }
          target.fillStyle = '#4f9b50'; target.beginPath(); for (let i = -3; i <= 3; i++) { target.lineTo(i * .23 * r, -1.03 * r - Math.abs(i % 2) * .08 * r); target.lineTo((i + .22) * .23 * r, -.62 * r); } target.fill();
        } else if (type === 9) {
          target.beginPath(); target.ellipse(0, 0, .8 * r, r, 0, 0, Math.PI * 2); target.fill();
          target.strokeStyle = 'rgba(52,117,67,.36)'; target.lineWidth = Math.max(1, r * .03); for (let i = -2; i <= 2; i++) { target.beginPath(); target.ellipse(i * .22 * r, 0, .38 * r, .92 * r, 0, 0, Math.PI * 2); target.stroke(); }
        } else {
          target.beginPath(); target.arc(0, 0, r - 1, 0, Math.PI * 2); target.fill();
          target.strokeStyle = 'rgba(13,91,54,.58)'; target.lineWidth = Math.max(1, r * .035); for (let i = -2; i <= 2; i++) { target.beginPath(); target.arc(i * .28 * r, 0, .62 * r, -1.12, 1.12); target.stroke(); }
          target.fillStyle = '#292d25'; [-.34, -.1, .18, .43].forEach(px => { target.beginPath(); target.ellipse(px * r, .22 * r, .035 * r, .09 * r, px, 0, Math.PI * 2); target.fill(); });
        }

        target.fillStyle = '#fff5';
        target.beginPath(); target.ellipse(-r * .35, -r * .42, Math.max(2, r * .1), Math.max(2, r * .14), -.45, 0, Math.PI * 2); target.fill();
        target.restore();
      }

      function drawNext() {
        nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
        const f = fruits[nextType];
        const s = Math.min(1.25, 35 / f.r);
        drawFruit(nextCtx, 48, 50, nextType, s);
      }

      function setAim(clientX) {
        if (gameOver) return;
        const rect = canvas.getBoundingClientRect();
        const x = (clientX - rect.left) / rect.width * W;
        const r = fruits[currentType].r;
        aimX = Math.max(r + 3, Math.min(W - r - 3, x));
      }

      function drop() {
        if (!canDrop || gameOver) return;
        const f = fruits[currentType];
        bodies.push({ id: ++bodyId, type: currentType, x: aimX, y: DROP_Y, vx: 0, vy: 30, rotation: 0, vr: (Math.random() - .5) * .5, sleep: 0, merged: false });
        playDrop();
        currentType = nextType;
        nextType = randomStarter();
        canDrop = false;
        drawNext();
        const newR = fruits[currentType].r;
        aimX = Math.max(newR + 3, Math.min(W - newR - 3, aimX));
        setTimeout(() => { if (!gameOver) canDrop = true; }, 420);
      }

      function addScore(points) {
        score += points;
        scoreEl.textContent = score;
        scoreEl.animate([{ transform: 'scale(1.24)', color: '#c8f04b' }, { transform: 'scale(1)', color: '#f4f0df' }], { duration: 280 });
        if (score > best) {
          best = score;
          bestEl.textContent = best;
          saveState({ best });
        }
      }

      function burst(x, y, type) {
        const f = fruits[type];
        for (let i = 0; i < 12; i++) {
          const a = Math.PI * 2 * i / 12 + Math.random() * .2;
          const speed = 55 + Math.random() * 95;
          particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: .55, color: i % 2 ? f.color : '#fff2b2', size: 2 + Math.random() * 4 });
        }
        shake = Math.min(8, 2 + type * .55);
      }

      function mergeBodies(a, b) {
        if (a.merged || b.merged || a.type !== b.type || a.type >= fruits.length - 1) return false;
        a.merged = b.merged = true;
        const total = fruits[a.type].r + fruits[b.type].r;
        const x = (a.x * fruits[a.type].r + b.x * fruits[b.type].r) / total;
        const y = (a.y + b.y) / 2;
        const next = a.type + 1;
        bodies.push({ id: ++bodyId, type: next, x, y, vx: (a.vx + b.vx) * .35, vy: Math.min(-80, (a.vy + b.vy) * .1 - 45), rotation: (a.rotation + b.rotation) / 2, vr: (a.vr + b.vr) * .3, sleep: 0, merged: false });
        burst(x, y, next);
        playMerge(next);
        addScore((next + 1) * 10);
        if (next === fruits.length - 1) showToast(t('watermelon'));
        return true;
      }

      function physics(dt) {
        for (const b of bodies) {
          if (b.merged) continue;
          const r = fruits[b.type].r;
          b.vy += GRAVITY * dt;
          b.vx *= AIR;
          b.vy *= AIR;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.rotation += b.vr * dt;

          if (b.x - r < 4) { b.x = r + 4; b.vx = Math.abs(b.vx) * BOUNCE; b.vr *= .8; }
          if (b.x + r > W - 4) { b.x = W - r - 4; b.vx = -Math.abs(b.vx) * BOUNCE; b.vr *= .8; }
          if (b.y + r > FLOOR) {
            b.y = FLOOR - r;
            b.vy = -Math.abs(b.vy) * BOUNCE;
            b.vx *= .86;
            b.vr *= .9;
            if (Math.abs(b.vy) < 12) b.vy = 0;
          }
        }

        for (let pass = 0; pass < 4; pass++) {
          for (let i = 0; i < bodies.length; i++) {
            const a = bodies[i];
            if (a.merged) continue;
            for (let j = i + 1; j < bodies.length; j++) {
              const b = bodies[j];
              if (b.merged) continue;
              const ar = fruits[a.type].r;
              const br = fruits[b.type].r;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const min = ar + br;
              const d2 = dx * dx + dy * dy;
              if (d2 >= min * min) continue;
              if (a.type === b.type && mergeBodies(a, b)) break;

              const d = Math.sqrt(d2) || .001;
              const nx = dx / d;
              const ny = dy / d;
              const overlap = min - d;
              const push = overlap * .5 + .05;
              a.x -= nx * push;
              a.y -= ny * push;
              b.x += nx * push;
              b.y += ny * push;

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const along = rvx * nx + rvy * ny;
              if (along < 0) {
                const impulse = -(1 + BOUNCE) * along * .5;
                a.vx -= impulse * nx;
                a.vy -= impulse * ny;
                b.vx += impulse * nx;
                b.vy += impulse * ny;
              }
            }
          }
          bodies = bodies.filter(b => !b.merged);
        }

        let danger = false;
        for (const b of bodies) {
          const top = b.y - fruits[b.type].r;
          const moving = Math.abs(b.vx) + Math.abs(b.vy) > 38;
          if (top < DANGER_Y && !moving) danger = true;
        }
        if (danger && canDrop) overTimer += dt;
        else overTimer = Math.max(0, overTimer - dt * 2.5);
        if (overTimer > 1.65 && !gameOver) { gameOver = true; playGameOver(); }

        for (const p of particles) {
          p.vy += 220 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);
        shake *= Math.pow(.01, dt);
      }

      function roundRect(target, x, y, w, h, r) {
        target.beginPath();
        target.roundRect(x, y, w, h, r);
      }

      function draw() {
        ctx.save();
        ctx.scale(SCALE, SCALE);
        const sx = shake ? (Math.random() - .5) * shake : 0;
        const sy = shake ? (Math.random() - .5) * shake : 0;
        ctx.translate(sx, sy);

        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#fff9e8');
        bg.addColorStop(1, '#efe6c2');
        ctx.fillStyle = bg;
        ctx.fillRect(-10, -10, W + 20, H + 20);

        ctx.strokeStyle = 'rgba(34,74,54,.055)';
        ctx.lineWidth = 1;
        for (let y = 0; y < H; y += 20) {
          ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke();
        }

        ctx.save();
        ctx.setLineDash([6, 7]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = overTimer > .1 ? `rgba(226,72,64,${.28 + Math.min(.55, overTimer / 2)})` : 'rgba(26,78,51,.2)';
        ctx.beginPath(); ctx.moveTo(8, DANGER_Y); ctx.lineTo(W - 8, DANGER_Y); ctx.stroke();
        ctx.restore();

        if (!gameOver) {
          const r = fruits[currentType].r;
          ctx.save();
          ctx.setLineDash([3, 7]);
          ctx.strokeStyle = 'rgba(12,63,43,.25)';
          ctx.beginPath(); ctx.moveTo(aimX, DROP_Y + r + 8); ctx.lineTo(aimX, Math.min(FLOOR, DROP_Y + r + 94)); ctx.stroke();
          ctx.restore();
          drawFruit(ctx, aimX, DROP_Y, currentType, 1, 0, canDrop ? .84 : .24);
        }

        for (const b of [...bodies].sort((a, b) => a.y - b.y)) {
          drawFruit(ctx, b.x, b.y, b.type, 1, b.rotation);
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.min(1, p.life * 2);
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (gameOver) {
          ctx.fillStyle = 'rgba(9,32,25,.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#c8f04b';
          ctx.font = '900 14px "Avenir Next", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('ORCHARD CLOSED', W / 2, 265);
          ctx.fillStyle = '#fff9e8';
          ctx.font = '900 42px "STKaiti", "KaiTi", serif';
          ctx.fillText(t('overTitle'), W / 2, 315);
          ctx.font = '600 14px "Avenir Next", sans-serif';
          ctx.fillStyle = 'rgba(255,249,232,.76)';
          ctx.fillText(`${t('overScore')} ${score}`, W / 2, 348);
          ctx.fillStyle = '#c8f04b';
          roundRect(ctx, W / 2 - 66, 382, 132, 42, 4);
          ctx.fill();
          ctx.fillStyle = '#092019';
          ctx.font = '900 14px "Avenir Next", sans-serif';
          ctx.fillText(t('playAgain'), W / 2, 409);
        }
        ctx.restore();
      }

      function loop(now) {
        const dt = Math.min(.025, (now - lastTime) / 1000);
        lastTime = now;
        if (!gameOver) physics(dt);
        else {
          for (const p of particles) p.life -= dt;
          particles = particles.filter(p => p.life > 0);
        }
        draw();
        requestAnimationFrame(loop);
      }

      canvas.addEventListener('pointermove', e => setAim(e.clientX));
      canvas.addEventListener('pointerdown', e => {
        e.preventDefault();
        ensureAudio();
        if (gameOver) {
          const rect = canvas.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width * W;
          const y = (e.clientY - rect.top) / rect.height * H;
          if (x > W / 2 - 90 && x < W / 2 + 90 && y > 360 && y < 445) reset();
          return;
        }
        setAim(e.clientX);
        drop();
      });
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      document.getElementById('restart').addEventListener('click', () => {
        ensureAudio();
        reset();
        showToast(t('fresh'));
      });
      langToggle.addEventListener('click', () => {
        language = language === 'zh' ? 'en' : 'zh';
        saveState({ language });
        applyLanguage();
      });
      soundToggle.addEventListener('click', () => {
        soundOn = !soundOn;
        saveState({ soundOn });
        if (soundOn) { ensureAudio(); tone(520, .1, 'sine', .035); }
        applyLanguage();
      });
      window.addEventListener('keydown', e => {
        if (e.key === ' ' || e.key === 'Enter') ensureAudio();
        if (e.key === 'ArrowLeft') { aimX -= 12; setAim(canvas.getBoundingClientRect().left + aimX / W * canvas.getBoundingClientRect().width); }
        if (e.key === 'ArrowRight') { aimX += 12; setAim(canvas.getBoundingClientRect().left + aimX / W * canvas.getBoundingClientRect().width); }
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); gameOver ? reset() : drop(); }
      });

      loadState().then(saved => {
        best = Number(saved.best) || 0;
        language = saved.language === 'en' ? 'en' : 'zh';
        soundOn = saved.soundOn !== false;
        bestEl.textContent = best;
        applyLanguage();
        reset();
        requestAnimationFrame(loop);
      });
    })();
