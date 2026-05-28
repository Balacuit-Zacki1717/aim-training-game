// 1. Database Setup Configuration
const SUPABASE_URL = 'https://jsmpkpgdrkdxskdbuziw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpzbXBrcGdkcmtkeHNrZGJ1eml3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5NjQzOTYsImV4cCI6MjA5NTU0MDM5Nn0.LejO6LskNH_ncLiax9QCoJoJ3T4AK2YtMyRWmhm36Bk';

window.supabase
if (typeof window.supabase !== 'undefined') {
  supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

// 2. Interface Document Elements Selectors
const gameArea = document.getElementById("gameArea");
const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const accEl = document.getElementById("accuracy");
const gameOver = document.getElementById("gameOver");
const finalScore = document.getElementById("finalScore");
const crosshair = document.getElementById("crosshair");
const gun = document.getElementById("gun");
const flash = document.getElementById("flash");
const menu = document.getElementById("menu");
const hud = document.getElementById("hud");
const difficultyText = document.getElementById("difficultyText");
const menuDifficulty = document.getElementById("menuDifficulty");
const playerNameInput = document.getElementById("playerName");

// 3. Application Metrics & Calibration Layouts
const difficulties = {
  EASY: { size: 70, speed: 1400 },
  MEDIUM: { size: 55, speed: 1000 },
  HARD: { size: 40, speed: 700 }
};

let currentDifficulty = "MEDIUM";
let score = 0;
let time = 15; 
let hits = 0;
let clicks = 0;
let gameRunning = false;
let localHistory = [];

// 4. Operational Setup Sequence Controllers
function changeDifficulty() {
  if (currentDifficulty === "EASY") currentDifficulty = "MEDIUM";
  else if (currentDifficulty === "MEDIUM") currentDifficulty = "HARD";
  else currentDifficulty = "EASY";

  if (difficultyText) difficultyText.textContent = currentDifficulty;
  if (menuDifficulty) menuDifficulty.textContent = currentDifficulty;
}

function startGame() {
  if (menu) menu.style.display = "none";
  if (hud) hud.style.display = "block";
  if (gameOver) gameOver.style.display = "none";

  score = 0;
  time = 15; 
  hits = 0;
  clicks = 0;
  gameRunning = true;

  if (scoreEl) scoreEl.textContent = score;
  if (timeEl) timeEl.textContent = time;
  if (accEl) accEl.textContent = 100;

  startTimer();
  spawnTarget();
}

function startTimer() {
  const timer = setInterval(() => {
    if (!gameRunning) {
      clearInterval(timer);
      return;
    }
    time--;
    if (timeEl) timeEl.textContent = time;

    if (time <= 0) {
      clearInterval(timer);
      endGame();
    }
  }, 1000);
}

function spawnTarget() {
  if (!gameRunning || !gameArea) return;

  const settings = difficulties[currentDifficulty];
  const target = document.createElement("div");
  target.classList.add("target");

  target.style.width = settings.size + "px";
  target.style.height = settings.size + "px";
  
  const x = Math.random() * (window.innerWidth - settings.size - 40) + (settings.size / 2) + 20;
  const y = Math.random() * (window.innerHeight - settings.size - 120) + (settings.size / 2) + 80;
  
  target.style.left = x + "px";
  target.style.top = y + "px";

  let alive = true;

  target.onclick = (e) => {
    e.stopPropagation();
    if (!alive) return;
    alive = false;

    hits++;
    clicks++;
    score++;
    if (scoreEl) scoreEl.textContent = score;
    if (accEl) accEl.textContent = getAccuracy();

    if (gun) {
      gun.style.transform = "scale(0.95) rotate(-4deg)";
      setTimeout(() => { gun.style.transform = "scale(1) rotate(0deg)"; }, 50);
    }

    if (flash) {
      flash.style.opacity = 0.15;
      setTimeout(() => { flash.style.opacity = 0; }, 50);
    }

    target.remove();
    spawnTarget();
  };

  gameArea.appendChild(target);

  setTimeout(() => {
    if (target.parentNode) {
      target.remove();
      spawnTarget();
    }
  }, settings.speed);
}

function getAccuracy() {
  if (clicks === 0) return 100;
  return Math.round((hits / clicks) * 100);
}

// 5. Native Desktop Coordinates & Clicking Observers
document.addEventListener("click", () => {
  if (!gameRunning) return;
  clicks++;
  if (accEl) accEl.textContent = getAccuracy();
});

document.addEventListener("mousemove", (e) => {
  if (crosshair) {
    crosshair.style.left = e.clientX + "px";
    crosshair.style.top = e.clientY + "px";
  }
  if (gun) {
    gun.style.left = (e.clientX - 120) + "px";
    gun.style.top = (e.clientY - 30) + "px";
  }
});

// 6. Data Stream Metric Management
async function endGame() {
  gameRunning = false;
  if (finalScore) finalScore.textContent = score;
  if (gameOver) gameOver.style.display = "flex";
  switchTab('leaderboard');

  const finalAcc = getAccuracy();
  let userCallsign = playerNameInput && playerNameInput.value.trim() !== "" ? playerNameInput.value.trim() : "Anonymous";

  if (supabase) {
    try {
      await supabase.from('scores_history').insert([
        { username: userCallsign, score: score, accuracy: finalAcc, difficulty: currentDifficulty }
      ]);
    } catch (err) {
      console.warn("Database sync missed: ", err);
    }
  }

  localHistory.unshift({
    date: new Date().toLocaleDateString(),
    score: score,
    accuracy: finalAcc,
    diff: currentDifficulty
  });

  updateLeaderboardUI();
  updateHistoryUI();
  calculateAchievements(score, finalAcc, currentDifficulty);
}

async function updateLeaderboardUI() {
  if (!supabase) return;
  try {
    const { data, error } = await supabase
      .from('scores_history')
      .select('*')
      .order('score', { ascending: false })
      .limit(5);

    if (error) throw error;

    const container = document.getElementById("leaderboard-rows");
    if (container) {
      if (data && data.length > 0) {
        container.innerHTML = data.map((row, index) => `
          <tr>
            <td>#${index + 1}</td>
            <td>${row.username || 'Anonymous'}</td>
            <td>${row.score}</td>
            <td>${row.accuracy}%</td>
            <td>${row.difficulty}</td>
          </tr>
        `).join('');
      } else {
        container.innerHTML = `<tr><td colspan="5" style="text-align:center;">No runs on record yet!</td></tr>`;
      }
    }
  } catch (err) {
    console.error("Leaderboard component connection issue:", err);
  }
}

function updateHistoryUI() {
  const container = document.getElementById("history-rows");
  if (container) {
    container.innerHTML = localHistory.map(row => `
      <tr><td>${row.date}</td><td>${row.score}</td><td>${row.accuracy}%</td><td>${row.diff}</td></tr>
    `).join('');
  }
}

function calculateAchievements(fScore, fAcc, diff) {
  const box = document.getElementById("achievements-box");
  if (!box) return;
  
  const rules = [
    { title: 'First Drop', desc: 'Complete 1 training session.', cond: true },
    { title: 'Cyber Marksman', desc: 'Finish with 90%+ accuracy.', cond: fAcc >= 90 && clicks > 2 },
    { title: 'Grid Master', desc: 'Secure 15 points or more.', cond: fScore >= 15 }
  ];

  box.innerHTML = rules.map(ach => `
    <div class="achievement-card ${ach.cond ? 'unlocked' : ''}">
      <div>
        <div class="ach-title">${ach.title}</div>
        <div class="ach-desc">${ach.desc}</div>
      </div>
      <div style="font-size:11px; font-weight:bold; color: ${ach.cond ? '#00e5ff' : '#444'}">
        ${ach.cond ? 'UNLOCKED' : 'LOCKED'}
      </div>
    </div>
  `).join('');
}

// 7. Global Window View Mode Modifiers
window.switchTab = function(tabName) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.panel').forEach(panel => panel.classList.remove('active'));

  const activeBtn = document.querySelector(`[onclick="switchTab('${tabName}')"]`);
  if (activeBtn) activeBtn.classList.add('active');
  
  const activePanel = document.getElementById(`${tabName}-panel`);
  if (activePanel) activePanel.classList.add('active');
};

function restartGame() {
  document.querySelectorAll(".target").forEach(t => t.remove());
  startGame();
}

function exitGame() {
  gameRunning = false;
  document.querySelectorAll(".target").forEach(t => t.remove());
  if (hud) hud.style.display = "none";
  if (gameOver) gameOver.style.display = "none";
  if (menu) menu.style.display = "flex";
}

window.startGame = startGame;
window.changeDifficulty = changeDifficulty;
window.restartGame = restartGame;
window.exitGame = exitGame;