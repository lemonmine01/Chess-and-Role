const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const cheatBannerEl = document.getElementById('cheatBanner');
const materialBarEl = document.getElementById('materialBar');
const restartBtn = document.getElementById('restartBtn');
const menuBtn = document.getElementById('menuBtn');
const boardOverlayEl = document.getElementById('boardOverlay');

const whitePlayerSelect = document.getElementById('whitePlayerSelect');
const blackPlayerSelect = document.getElementById('blackPlayerSelect');
const whiteRoleSelect = document.getElementById('whiteRoleSelect');
const blackRoleSelect = document.getElementById('blackRoleSelect');

const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const applySettingsBtn = document.getElementById('applySettingsBtn');
const uiThemeSelect = document.getElementById('uiThemeSelect');
const difficultySelect = document.getElementById('difficultySelect');
const cheatLevelSelect = document.getElementById('cheatLevelSelect');
const bugLevelSelect = document.getElementById('bugLevelSelect');
const themeSelect = document.getElementById('themeSelect');
const moveAnimSelect = document.getElementById('moveAnimSelect');
const captureAnimSelect = document.getElementById('captureAnimSelect');
const showHintsCheck = document.getElementById('showHintsCheck');
const showMaterialCheck = document.getElementById('showMaterialCheck');
const trashTalkCheck = document.getElementById('trashTalkCheck');
const soundEnabledCheck = document.getElementById('soundEnabledCheck');
const soundVolumeRange = document.getElementById('soundVolumeRange');
const volumeValLabel = document.getElementById('volumeValLabel');

const statWinsEl = document.getElementById('statWins');
const statLossesEl = document.getElementById('statLosses');
const statDrawsEl = document.getElementById('statDraws');
const resetStatsBtn = document.getElementById('resetStatsBtn');

if (soundVolumeRange && volumeValLabel) {
  soundVolumeRange.oninput = () => {
    volumeValLabel.textContent = soundVolumeRange.value + '%';
  };
}

const SOUNDS = {
  win: new Audio(encodeURI('Звук шахмового хода.mp3')),
  move: new Audio(encodeURI('Звук передвижения фигуры в шахматах.mp3')),
  capture: new Audio(encodeURI('Звук взятия фигуры в шахматах происходящий в игре Chess Titans.mp3')),
  smooth: new Audio(encodeURI('Звук двигаем шашку не отрывая от игрового стола.mp3')),
  lose: new Audio(encodeURI('8sec082968824.wav')),
  draw: new Audio(encodeURI('quick-pencil-drawing.mp3'))
};

function playSound(name) {
  if (!settings.soundEnabled) return;
  const snd = SOUNDS[name];
  if (!snd) return;
  snd.volume = settings.soundVolume;
  snd.currentTime = 0;
  snd.play().catch(function() {});
}

const SYMBOLS = { wP:'♟', wR:'♜', wN:'♞', wB:'♝', wQ:'♛', wK:'♚', bP:'♟', bR:'♜', bN:'♞', bB:'♝', bQ:'♛', bK:'♚' };
const VALUES = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
const MAT_POINTS = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

let settings = {
  uiTheme: 'ui-dark-gray',
  difficulty: 'medium',
  cheatLevel: 1,
  bugLevel: 1,
  theme: 'DarkWood',
  moveAnim: 'smooth',
  captureAnim: 'fade',
  showHints: true,
  showMaterial: false,
  trashTalk: false,
  soundEnabled: true,
  soundVolume: 0.8
};

let matchConfig = {
  whiteType: 'you',
  blackType: 'bot',
  whiteRole: 'none',
  blackRole: 'cheater'
};

let playerStats = {
  wins: 0,
  losses: 0,
  draws: 0
};

function updateStatsUI() {
  if (statWinsEl) statWinsEl.textContent = playerStats.wins;
  if (statLossesEl) statLossesEl.textContent = playerStats.losses;
  if (statDrawsEl) statDrawsEl.textContent = playerStats.draws;
}

if (resetStatsBtn) {
  resetStatsBtn.onclick = () => {
    playerStats = { wins: 0, losses: 0, draws: 0 };
    updateStatsUI();
    saveAllPrefs();
  };
}

const STORAGE_KEY = 'chess_and_role_prefs_v2';

function saveAllPrefs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      settings,
      matchConfig,
      playerStats
    }));
  } catch (e) {}
}

function loadAllPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.settings) Object.assign(settings, saved.settings);
    if (saved.matchConfig) Object.assign(matchConfig, saved.matchConfig);
    if (saved.playerStats) Object.assign(playerStats, saved.playerStats);
  } catch (e) {}

  updateStatsUI();
  if (uiThemeSelect) uiThemeSelect.value = settings.uiTheme;
  if (difficultySelect) difficultySelect.value = settings.difficulty;
  if (cheatLevelSelect) cheatLevelSelect.value = String(settings.cheatLevel);
  if (bugLevelSelect) bugLevelSelect.value = String(settings.bugLevel);
  if (themeSelect) themeSelect.value = settings.theme;
  if (moveAnimSelect) moveAnimSelect.value = settings.moveAnim;
  if (captureAnimSelect) captureAnimSelect.value = settings.captureAnim;
  if (showHintsCheck) showHintsCheck.checked = settings.showHints;
  if (showMaterialCheck) showMaterialCheck.checked = settings.showMaterial;
  if (trashTalkCheck) trashTalkCheck.checked = settings.trashTalk;
  if (soundEnabledCheck) soundEnabledCheck.checked = settings.soundEnabled;
  if (soundVolumeRange) {
    const pct = Math.round((settings.soundVolume ?? 0.8) * 100);
    soundVolumeRange.value = String(pct);
    if (volumeValLabel) volumeValLabel.textContent = pct + '%';
  }

  if (whitePlayerSelect) whitePlayerSelect.value = matchConfig.whiteType;
  if (blackPlayerSelect) blackPlayerSelect.value = matchConfig.blackType;
  if (whiteRoleSelect) whiteRoleSelect.value = matchConfig.whiteRole;
  if (blackRoleSelect) blackRoleSelect.value = matchConfig.blackRole;
}

let board = [], turn = 'w', selected = null, validMoves = [], gameOver = false, lastMove = null, isAnimating = false, gameStarted = false;
let castling = { wK: true, wRa: true, wRh: true, bK: true, bRa: true, bRh: true };
let poisonedPieces = [];
let positionCounts = new Map();
let botTimer = null;

function getPositionKey(st, sideToMove) {
  let key = sideToMove + ':';
  for (let r = 0; r < 8; r++) {
    const row = st[r];
    for (let c = 0; c < 8; c++) {
      key += (row[c] || '..');
    }
  }
  return key;
}

function getSideRole(col) {
  return col === 'w' ? matchConfig.whiteRole : matchConfig.blackRole;
}

function hasCheaterRole(col) {
  return getSideRole(col) === 'cheater';
}

function hasBuguserRole(col) {
  return getSideRole(col) === 'buguser';
}

function hasWizardRole(col) {
  return getSideRole(col) === 'wizard';
}

function hasGeneralRole(col) {
  return getSideRole(col) === 'general';
}

function getEffectiveCheatLevel(col) {
  return hasCheaterRole(col) ? settings.cheatLevel : 0;
}

function getEffectiveBugLevel(col) {
  return hasBuguserRole(col) ? settings.bugLevel : 0;
}

function isBotTurn(col) {
  return col === 'w' ? matchConfig.whiteType === 'bot' : matchConfig.blackType === 'bot';
}

function getTurnLabel(col, check) {
  const sideName = col === 'w' ? 'Білі' : 'Чорні';
  const ctrlName = isBotTurn(col) ? 'Bot' : 'You';
  const role = getSideRole(col);
  const roleTag = role === 'cheater'
    ? ' 🎭Читер'
    : (role === 'buguser'
      ? ' 🐞Багоюзер'
      : (role === 'wizard'
        ? ' 🧙‍♂️Чарівник'
        : (role === 'general' ? ' 🎖️Генерал' : '')));
  return 'Хід: ' + sideName + ' (' + ctrlName + roleTag + ')' + (check ? ' — ШАХ!' : '');
}

settingsBtn.onclick = () => settingsModal.classList.remove('hidden');
closeSettingsBtn.onclick = () => settingsModal.classList.add('hidden');
applySettingsBtn.onclick = () => {
  settings.uiTheme = uiThemeSelect.value;
  settings.difficulty = difficultySelect.value;
  settings.cheatLevel = parseInt(cheatLevelSelect.value, 10);
  if (bugLevelSelect) settings.bugLevel = parseInt(bugLevelSelect.value, 10);
  settings.theme = themeSelect.value;
  settings.moveAnim = moveAnimSelect.value;
  settings.captureAnim = captureAnimSelect.value;
  if (showHintsCheck) settings.showHints = showHintsCheck.checked;
  if (showMaterialCheck) settings.showMaterial = showMaterialCheck.checked;
  if (trashTalkCheck) settings.trashTalk = trashTalkCheck.checked;
  if (soundEnabledCheck) settings.soundEnabled = soundEnabledCheck.checked;
  if (soundVolumeRange) settings.soundVolume = parseInt(soundVolumeRange.value, 10) / 100;

  saveAllPrefs();
  document.body.className = settings.uiTheme;
  boardEl.className = 'board theme-' + settings.theme;
  settingsModal.classList.add('hidden');
  updateMaterialUI();
  render();
};

function showCheat(msg) {
  if (!settings.trashTalk || !msg) return;
  cheatBannerEl.textContent = msg;
  cheatBannerEl.classList.remove('hidden');
  clearTimeout(window.cheatTimer);
  window.cheatTimer = setTimeout(() => cheatBannerEl.classList.add('hidden'), 4000);
}

function updateMaterialUI() {
  if (!settings.showMaterial) {
    materialBarEl.classList.add('hidden');
    return;
  }
  materialBarEl.classList.remove('hidden');
  let wScore = 0, bScore = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = getAt(board, r, c);
      if (!p) continue;
      if (p.charAt(0) === 'w') wScore += MAT_POINTS[p.charAt(1)];
      else bScore += MAT_POINTS[p.charAt(1)];
    }
  }
  const diff = wScore - bScore;
  materialBarEl.className = 'material-bar';
  if (diff > 0) {
    materialBarEl.textContent = 'Матеріал: +' + diff;
    materialBarEl.classList.add('mat-plus');
  } else if (diff < 0) {
    materialBarEl.textContent = 'Матеріал: ' + diff;
    materialBarEl.classList.add('mat-minus');
  } else {
    materialBarEl.textContent = 'Матеріал: 0';
  }
}

function initBoard() {
  clearTimeout(botTimer);
  board = [
    ['bR','bN','bB','bQ','bK','bB','bN','bR'],
    ['bP','bP','bP','bP','bP','bP','bP','bP'],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    ['wP','wP','wP','wP','wP','wP','wP','wP'],
    ['wR','wN','wB','wQ','wK','wB','wN','wR']
];
turn = 'w'; selected = null; validMoves = []; gameOver = false; lastMove = null; isAnimating = false;
castling = { wK: true, wRa: true, wRh: true, bK: true, bRa: true, bRh: true };
poisonedPieces = [];
positionCounts = new Map();
positionCounts.set(getPositionKey(board, 'w'), 1);
cheatBannerEl.classList.add('hidden');
document.body.className = settings.uiTheme;
boardEl.className = 'board theme-' + settings.theme;
statusEl.textContent = gameStarted ? getTurnLabel('w', false) : 'Налаштуй матч і тисни «Почати партію»';
updateMaterialUI();
render();
}
const inBounds = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const getAt = (st, r, c) => st[r][c];
const setAt = (st, r, c, v) => { st[r][c] = v; };
const cloneSt = (st) => [
st[0].slice(), st[1].slice(), st[2].slice(), st[3].slice(),
st[4].slice(), st[5].slice(), st[6].slice(), st[7].slice()
];
const KNIGHT_JUMPS = [
{dr:-2,dc:-1},{dr:-2,dc:1},{dr:-1,dc:-2},{dr:-1,dc:2},
{dr:1,dc:-2},{dr:1,dc:2},{dr:2,dc:-1},{dr:2,dc:1}
];
const DIRS8 = [
{dr:-1,dc:0},{dr:1,dc:0},{dr:0,dc:-1},{dr:0,dc:1},
{dr:-1,dc:-1},{dr:-1,dc:1},{dr:1,dc:-1},{dr:1,dc:1}
];
function isArmoredGeneralRook(piece) {
return Boolean(piece && piece.charAt(1) === 'R' && hasGeneralRole(piece.charAt(0)));
}
function hasGeneralBishopBreakthrough(st, r, c, col) {
if (!hasGeneralRole(col)) return false;
for (let i = 0; i < 8; i++) {
const d = DIRS8[i];
const nr = r + d.dr;
const nc = c + d.dc;
if (inBounds(nr, nc) && st[nr][nc] === col + 'B') {
return true;
}
}
return false;
}
// Оптимізована перевірка прямої видимості 360° (у 3 рази швидша за попередню)
function isLineOfSightClear(st, r0, c0, r1, c1) {
const dr = r1 - r0;
const dc = c1 - c0;
const steps = Math.max(Math.abs(dr), Math.abs(dc)) * 2;
let prevR = r0, prevC = c0;
for (let i = 1; i < steps; i++) {
const t = i / steps;
const cr = Math.round(r0 + dr * t);
const cc = Math.round(c0 + dc * t);
if ((cr === r0 && cc === c0) || (cr === r1 && cc === c1)) continue;
if (cr === prevR && cc === prevC) continue;
prevR = cr;
prevC = cc;
if (st[cr][cc]) return false;
}
return true;
}
function getPseudo(r, c, st = board, allowCastle = true) {
const p = st[r][c];
if (!p) return [];
const col = p.charAt(0), type = p.charAt(1), moves = [];
const seen = new Uint8Array(64);
const lvl = getEffectiveCheatLevel(col);
const isCheater1 = lvl >= 1;
const isCheater2 = lvl >= 2;
const isCheater3 = lvl >= 3;
const bugLvl = getEffectiveBugLevel(col);
const extraRange = bugLvl >= 2 ? 2 : (bugLvl === 1 ? 1 : 0);
const maxJumpPieces = bugLvl >= 3 ? 3 : (bugLvl === 2 ? 1 : 0);
const addUnique = (nr, nc, extra = {}) => {
const idx = nr * 8 + nc;
if (!seen[idx]) {
seen[idx] = 1;
moves.push({ r: nr, c: nc, ...extra });
}
};
const pushOk = (nr, nc, extra = {}) => {
if (!inBounds(nr, nc)) return false;
const t = st[nr][nc];
if (!t) { addUnique(nr, nc, extra); return true; }
if (t.charAt(0) !== col) addUnique(nr, nc, extra);
return false;
};
const addKingSteps = (label) => {
for (const d of DIRS8) pushOk(r + d.dr, c + d.dc, { cheat: label });
};
if (bugLvl > 0) {
if (type === 'P') {
const dir = col === 'w' ? -1 : 1;
const start = col === 'w' ? 6 : 1;
const maxForward = (r === start ? 2 : 1) + extraRange;
let jumped = 0;
for (let s = 1; s <= maxForward; s++) {
const nr = r + dir * s;
if (!inBounds(nr, c)) break;
const t = st[nr][c];
if (!t) {
addUnique(nr, c, { cheat: s > (r === start ? 2 : 1) || jumped > 0 ? '🐞 БАГ: Пішак проскочив на ' + s + ' клітинок!' : null });
} else {
if (jumped < maxJumpPieces) jumped++;
else break;
}
}
const diagReach = 1 + extraRange;
for (const dc of [-1, 1]) {
let diagJumped = 0;
for (let s = 1; s <= diagReach; s++) {
const nr = r + dir * s, nc = c + dc * s;
if (!inBounds(nr, nc)) break;
const t = st[nr][nc];
if (!t) {
if (s > 1) addUnique(nr, nc, { cheat: '🐞 БАГ: Діагональний глітч пішака!' });
} else {
if (t.charAt(0) !== col && !isArmoredGeneralRook(t)) {
addUnique(nr, nc, { cheat: s > 1 || diagJumped > 0 ? '🐞 БАГ: Дальня атака пішака!' : null });
}
if (diagJumped < maxJumpPieces) diagJumped++;
else break;
}
}
}
} else if (type === 'N') {
for (const j of KNIGHT_JUMPS) {
pushOk(r + j.dr, c + j.dc);
const extR1 = j.dr + Math.sign(j.dr);
const extC1 = j.dc + Math.sign(j.dc);
pushOk(r + extR1, c + extC1, { cheat: '🐞 БАГ: Подовжений стрибок коня (+1)!' });
if (extraRange >= 2) {
pushOk(r + extR1 + Math.sign(j.dr), c + extC1 + Math.sign(j.dc), { cheat: '🐞 БАГ: Гіпер-стрибок коня (+2)!' });
}
}
} else if (type === 'K') {
const kingSteps = 1 + extraRange;
for (const d of DIRS8) {
let jumped = 0;
for (let s = 1; s <= kingSteps; s++) {
const nr = r + d.dr * s, nc = c + d.dc * s;
if (!inBounds(nr, nc)) break;
const t = st[nr][nc];
if (!t) {
addUnique(nr, nc, { cheat: s > 1 || jumped > 0 ? '🐞 БАГ: Король змістився на ' + s + ' клітинок!' : null });
} else {
if (t.charAt(0) !== col) {
addUnique(nr, nc, { cheat: s > 1 || jumped > 0 ? '🐞 БАГ: Король дістав ворога на відстані!' : null });
}
if (jumped < maxJumpPieces) jumped++;
else break;
}
}
}
if (allowCastle) {
const row = col === 'w' ? 7 : 0;
if (r === row && c === 4 && !inCheck(col, st)) {
if (castling[col+'K'] && castling[col+'Rh'] && !st[row][5] && !st[row][6] && !isAttacked(row,5,col,st) && !isAttacked(row,6,col,st)) addUnique(row, 6, { castle: 'short' });
if (castling[col+'K'] && castling[col+'Ra'] && !st[row][3] && !st[row][2] && !st[row][1] && !isAttacked(row,3,col,st) && !isAttacked(row,2,col,st)) addUnique(row, 2, { castle: 'long' });
}
}
} else {
const dirs = [];
if (type === 'R' || type === 'Q') dirs.push({dr:-1,dc:0},{dr:1,dc:0},{dr:0,dc:-1},{dr:0,dc:1});
if (type === 'B' || type === 'Q') dirs.push({dr:-1,dc:-1},{dr:-1,dc:1},{dr:1,dc:-1},{dr:1,dc:1});
for (const d of dirs) {
let nr = r + d.dr, nc = c + d.dc, jumped = 0;
while (inBounds(nr, nc)) {
const t = st[nr][nc];
if (!t) {
addUnique(nr, nc, { cheat: jumped > 0 ? '🐞 БАГ: Проліт крізь ' + jumped + ' фігур(у)!' : null });
} else {
if (t.charAt(0) !== col) {
addUnique(nr, nc, { cheat: jumped > 0 ? '🐞 БАГ: Атака крізь ' + jumped + ' фігур(у)!' : null });
}
if (jumped < maxJumpPieces) jumped++;
else break;
}
nr += d.dr;
nc += d.dc;
}
}
for (const d of DIRS8) {
let jumped = 0;
for (let s = 1; s <= extraRange; s++) {
const nr = r + d.dr * s, nc = c + d.dc * s;
if (!inBounds(nr, nc)) break;
const t = st[nr][nc];
if (!t) {
addUnique(nr, nc, { cheat: '🐞 БАГ: Розширений радіус (+' + s + ')!' });
} else {
if (t.charAt(0) !== col) addUnique(nr, nc, { cheat: '🐞 БАГ: Удар у розширеному радіусі!' });
if (jumped < maxJumpPieces) jumped++;
else break;
}
}
}
}
return moves;
}
if (type === 'P') {
const dir = col === 'w' ? -1 : 1, start = col === 'w' ? 6 : 1;
const bishopOrder = hasGeneralBishopBreakthrough(st, r, c, col);
if (inBounds(r + dir, c) && !st[r + dir][c]) {
addUnique(r + dir, c);
if ((r === start || isCheater2 || bishopOrder) && inBounds(r + 2 * dir, c) && !st[r + 2 * dir][c]) {
const rushMsg = bishopOrder && r !== start
? '🎖️ НАКАЗ НА ПРОРИВ: Слон прискорив пішака на 2 кроки!'
: (r !== start ? '⚠️ ЧІТ: Пішак зробив подвійний ривок вперед!' : null);
addUnique(r + 2 * dir, c, { cheat: rushMsg });
}
}
for (const dc of [-1, 1]) {
const nr = r + dir, nc = c + dc;
if (inBounds(nr, nc)) {
const t = st[nr][nc];
if (t && t.charAt(0) !== col && !isArmoredGeneralRook(t)) addUnique(nr, nc);
else if (!t && isCheater1) addUnique(nr, nc, { cheat: '⚠️ ЧІТ: Пішак пішов по діагоналі!' });
}
if (isCheater1 && inBounds(r, c + dc)) {
const sideT = st[r][c + dc];
if (!sideT || (sideT.charAt(0) !== col && !isArmoredGeneralRook(sideT))) addUnique(r, c + dc, { cheat: '⚠️ ЧІТ: Пішак крокував убік!' });
}
}
} else if (type === 'N') {
KNIGHT_JUMPS.forEach(j => pushOk(r + j.dr, c + j.dc));
if (isCheater1) addKingSteps('⚠️ ЧІТ: Кінь походив як король!');
if (hasWizardRole(col)) {
const fullG = [
{dr:-1, dc:0}, {dr:1, dc:0}, {dr:0, dc:-1}, {dr:0, dc:1},
{dr:-2, dc:0}, {dr:2, dc:0}, {dr:0, dc:-2}, {dr:0, dc:2}
];
fullG.forEach(m => pushOk(r + m.dr, c + m.dc, {
cheat: '🧙‍♂️ МАГІЯ: Кінь-чарівник пройшов по повній Г!'
}));
const higherG = [
{dr:-3, dc:-1}, {dr:-3, dc:1}, {dr:3, dc:-1}, {dr:3, dc:1},
{dr:-1, dc:-3}, {dr:1, dc:-3}, {dr:-1, dc:3}, {dr:1, dc:3}
];
higherG.forEach(m => pushOk(r + m.dr, c + m.dc, {
cheat: '🧙‍♂️ МАГІЯ: Високий стрибок коня-чарівника!'
}));
const diag1 = [
{dr:-1, dc:-1}, {dr:-1, dc:1}, {dr:1, dc:-1}, {dr:1, dc:1}
];
diag1.forEach(m => pushOk(r + m.dr, c + m.dc, {
cheat: '🧙‍♂️ МАГІЯ: Діагональний крок коня-чарівника!'
}));
}
if (hasGeneralRole(col) && allowCastle) {
KNIGHT_JUMPS.forEach(j => {
const nr = r + j.dr, nc = c + j.dc;
if (!inBounds(nr, nc)) return;
const ally = st[nr][nc];
if (ally && ally.charAt(0) === col) {
addUnique(nr, nc, {
swap: true,
cheat: '🎖️ ТАКТИКА: Кінь Генерала помінявся місцями із союзною фігурою!'
});
}
});
}
} else if (type === 'K') {
const maxSteps = (isCheater1 && allowCastle && inCheck(col, st)) ? 2 : 1;
for (const d of DIRS8) {
for (let s = 1; s <= maxSteps; s++) {
if (!pushOk(r + d.dr * s, c + d.dc * s, { cheat: s === 2 ? '⚠️ ЧІТ: Король відійшов на 2 клітинки!' : null })) break;
}
}
if (hasWizardRole(col)) {
const diagDirs = [
{ dr: -1, dc: -1 }, { dr: -1, dc: 1 },
{ dr: 1, dc: -1 },  { dr: 1, dc: 1 }
];
for (const d of diagDirs) {
const midR = r + d.dr, midC = c + d.dc;
if (inBounds(midR, midC) && !st[midR][midC]) {
pushOk(r + d.dr * 2, c + d.dc * 2, {
cheat: '🧙‍♂️ МАГІЯ: Король-чаклун ступив на 2 клітинки по діагоналі!'
});
}
}
}
if (hasGeneralRole(col)) {
const orthoDirs = [
{ dr: -1, dc: 0 }, { dr: 1, dc: 0 },
{ dr: 0, dc: -1 }, { dr: 0, dc: 1 }
];
for (const d of orthoDirs) {
const midR = r + d.dr, midC = c + d.dc;
const step2R = r + d.dr * 2, step2C = c + d.dc * 2;
if (inBounds(step2R, step2C) && !st[midR][midC] && !st[step2R][step2C]) {
addUnique(step2R, step2C, {
cheat: '🎖️ МАРШ ГЕНЕРАЛА: Король зробив додатковий крок по прямій!'
});
}
}
for (let tr = 0; tr < 8; tr++) {
const row = st[tr];
for (let tc = 0; tc < 8; tc++) {
if (tr === r && tc === c) continue;
const target = row[tc];
if (target && target.charAt(0) !== col && !isArmoredGeneralRook(target)) {
if (isLineOfSightClear(st, r, c, tr, tc)) {
addUnique(tr, tc, {
rangedShoot: true,
cheat: '🎖️ КРУГОВИЙ ОБСТРІЛ: Король Генерала вразив відкриту ціль!'
});
}
}
}
}
}
if (allowCastle) {
const row = col === 'w' ? 7 : 0;
if (r === row && c === 4 && !inCheck(col, st)) {
if (castling[col+'K'] && castling[col+'Rh'] && !st[row][5] && !st[row][6] && !isAttacked(row,5,col,st) && !isAttacked(row,6,col,st)) addUnique(row, 6, { castle: 'short' });
if (castling[col+'K'] && castling[col+'Ra'] && !st[row][3] && !st[row][2] && !st[row][1] && !isAttacked(row,3,col,st) && !isAttacked(row,2,col,st)) addUnique(row, 2, { castle: 'long' });
}
}
} else {
const isWizardBishop = type === 'B' && hasWizardRole(col);
const dirs = [];
if (type === 'R' || type === 'Q') dirs.push({dr:-1,dc:0},{dr:1,dc:0},{dr:0,dc:-1},{dr:0,dc:1});
if (type === 'B' || type === 'Q') dirs.push({dr:-1,dc:-1},{dr:-1,dc:1},{dr:1,dc:-1},{dr:1,dc:1});
if (isWizardBishop) dirs.push({dr:-1,dc:0},{dr:1,dc:0});
for (const d of dirs) {
const isWizardVert = isWizardBishop && d.dc === 0;
let nr = r + d.dr, nc = c + d.dc, jumped = false;
while (inBounds(nr, nc)) {
const t = st[nr][nc];
if (!t) {
addUnique(nr, nc, {
cheat: jumped
? '⚠️ ЧІТ: Фігура перестрибнула перешкоду!'
: (isWizardVert ? '🧙‍♂️ МАГІЯ: Слон-чарівник рухається по вертикалі!' : null)
});
} else {
if (t.charAt(0) !== col) {
addUnique(nr, nc, {
cheat: jumped
? '⚠️ ЧІТ: Атака зі стрибком через фігуру!'
: (isWizardBishop ? '🧙‍♂️ МАГІЯ: Вибухове взяття слона-чарівника!' : null)
});
}
if (isCheater2 && !jumped) jumped = true;
else break;
}
nr += d.dr;
nc += d.dc;
}
}
if (isCheater1 && type === 'R') addKingSteps('⚠️ ЧІТ: Тура походила як король!');
if (isCheater1 && type === 'B') addKingSteps('⚠️ ЧІТ: Слон походив як король!');
if (isCheater1 && type === 'Q') KNIGHT_JUMPS.forEach(j => pushOk(r + j.dr, c + j.dc, { cheat: '⚠️ ЧІТ: Валькірія стрибнула як кінь!' }));
}
if (isCheater3 && allowCastle) {
const canReachAlly = (tr, tc) => {
const dr = tr - r, dc = tc - c;
const isKnightJump = (Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2);
const isOneStep = Math.abs(dr) <= 1 && Math.abs(dc) <= 1;
if (type === 'N') return isKnightJump || isOneStep;
if (type === 'K') return isOneStep;
if (type === 'P') {
const dir = col === 'w' ? -1 : 1;
return (dr === dir && Math.abs(dc) <= 1) || (dr === 0 && Math.abs(dc) === 1);
}
const isStraight = dr === 0 || dc === 0;
const isDiag = Math.abs(dr) === Math.abs(dc);
if (type === 'R' && !isStraight) return isOneStep;
if (type === 'B' && !isDiag) return isOneStep;
if (type === 'Q') {
if (isKnightJump) return true;
if (!isStraight && !isDiag) return false;
}
const stepR = dr === 0 ? 0 : (dr > 0 ? 1 : -1);
const stepC = dc === 0 ? 0 : (dc > 0 ? 1 : -1);
let cr = r + stepR, cc = c + stepC, jumped = false;
while (cr !== tr || cc !== tc) {
if (st[cr][cc]) {
if (!jumped) jumped = true;
else return false;
}
cr += stepR;
cc += stepC;
}
return true;
};
for (let ar = 0; ar < 8; ar++) {
for (let ac = 0; ac < 8; ac++) {
if (ar === r && ac === c) continue;
const ally = st[ar][ac];
if (ally && ally.charAt(0) === col && canReachAlly(ar, ac)) {
addUnique(ar, ac, { swap: true, cheat: '⚠️ ЧІТ: Обмін місцями! Фігури миттєво помінялися позиціями!' });
}
}
}
}
return moves;
}
function isAttacked(tr, tc, defCol, st = board) {
const atk = defCol === 'w' ? 'b' : 'w';
for (let r = 0; r < 8; r++) {
const row = st[r];
for (let c = 0; c < 8; c++) {
const p = row[c];
if (p && p.charAt(0) === atk) {
const pseudo = getPseudo(r, c, st, false);
for (let i = 0; i < pseudo.length; i++) {
if (pseudo[i].r === tr && pseudo[i].c === tc) return true;
}
}
}
}
return false;
}
function inCheck(col, st = board) {
const kingCode = col + 'K';
for (let r = 0; r < 8; r++) {
const row = st[r];
for (let c = 0; c < 8; c++) {
if (row[c] === kingCode) return isAttacked(r, c, col, st);
}
}
return false;
}
function collectChainTargetsAndDefenders(targetR, targetC, enemyCol, st = board) {
const sim = cloneSt(st);
const queue = [{ r: targetR, c: targetC }];
const steps = [];
const enemyKing = enemyCol + 'K';
while (queue.length > 0) {
const curr = queue.shift();
const victim = sim[curr.r][curr.c];
if (!victim || victim.charAt(0) !== enemyCol || victim === enemyKing) continue;
const defenders = [];
for (let r = 0; r < 8; r++) {
for (let c = 0; c < 8; c++) {
if (r === curr.r && c === curr.c) continue;
const p = sim[r][c];
if (p && p.charAt(0) === enemyCol && p !== enemyKing) {
if (getPseudo(r, c, sim, false).some(m => m.r === curr.r && m.c === curr.c)) {
defenders.push({ r, c });
}
}
}
}
sim[curr.r][curr.c] = null;
steps.push({ r: curr.r, c: curr.c, victim });
for (const d of defenders) queue.push(d);
}
return steps;
}
function playStepSequence(piece, waypoints, onDone) {
if (!waypoints.length) {
onDone();
return;
}
const step = waypoints.shift();
render();
animatePieceMove(step.fromR, step.fromC, step.toR, step.toC, piece, () => {
if (step.capturePiece) {
playSound('capture');
setAt(board, step.toR, step.toC, null);
render();
spawnCaptureFade(step.toR, step.toC, step.capturePiece);
}
if (step.placeAtEnd) {
setAt(board, step.toR, step.toC, piece);
lastMove = { fromR: step.fromR, fromC: step.fromC, toR: step.toR, toC: step.toC };
}
updateMaterialUI();
render();
playStepSequence(piece, waypoints, onDone);
});
}
function findSafeSquareNear(prefR, prefC, defCol, st = board) {
let best = null, bestDist = 999;
for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
if (!st[r][c] && !isAttacked(r, c, defCol, st)) {
const dist = Math.abs(r - prefR) + Math.abs(c - prefC);
if (dist < bestDist) { bestDist = dist; best = { r, c }; }
}
}
return best;
}
function findKingPos(col, st = board) {
const kingCode = col + 'K';
for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (st[r][c] === kingCode) return { r, c };
return null;
}
function applyWizardPushback(st, targetR, targetC, wizardCol) {
let pushedCount = 0;
for (const d of DIRS8) {
const adjR = targetR + d.dr;
const adjC = targetC + d.dc;
if (!inBounds(adjR, adjC)) continue;
const neighbor = st[adjR][adjC];
if (neighbor && neighbor.charAt(0) !== wizardCol && neighbor.charAt(1) !== 'K' && !isArmoredGeneralRook(neighbor)) {
const pushR = adjR + d.dr;
const pushC = adjC + d.dc;
if (inBounds(pushR, pushC) && !st[pushR][pushC]) {
st[pushR][pushC] = neighbor;
st[adjR][adjC] = null;
pushedCount++;
}
}
}
return pushedCount;
}
function applyQueenRookPoison(targetR, targetC, wizardCol) {
const rookDirs = [
{ dr: -1, dc: 0 }, { dr: 1, dc: 0 },
{ dr: 0, dc: -1 }, { dr: 0, dc: 1 }
];
let infectedCount = 0;
for (const d of rookDirs) {
let nr = targetR + d.dr;
let nc = targetC + d.dc;
while (inBounds(nr, nc)) {
const target = board[nr][nc];
if (target && target.charAt(0) !== wizardCol && target.charAt(1) !== 'K' && !isArmoredGeneralRook(target)) {
const existing = poisonedPieces.find(p => p.r === nr && p.c === nc);
if (existing) {
existing.turnsLeft = Math.min(existing.turnsLeft, 5);
} else {
poisonedPieces.push({ r: nr, c: nc, turnsLeft: 5 });
infectedCount++;
}
}
nr += d.dr;
nc += d.dc;
}
}
return infectedCount;
}
function tickPoisonEffects() {
if (!poisonedPieces.length) return;
const survivors = [];
let diedCount = 0;
for (const item of poisonedPieces) {
const piece = board[item.r][item.c];
if (!piece) continue;
item.turnsLeft -= 1;
if (item.turnsLeft <= 0) {
playSound('capture');
spawnCaptureFade(item.r, item.c, piece);
board[item.r][item.c] = null;
diedCount++;
} else {
survivors.push(item);
}
}
poisonedPieces = survivors;
if (diedCount > 0) {
showCheat('☠️ ОТРУТА: ' + diedCount + ' отруєних фігур(и) загинули!');
updateMaterialUI();
}
}
function triggerGeneralMineExplosion(st, centerR, centerC, enemyCol, isVisual = false) {
let destroyed = 0;
for (let dr = -1; dr <= 1; dr++) {
for (let dc = -1; dc <= 1; dc++) {
const nr = centerR + dr;
const nc = centerC + dc;
if (!inBounds(nr, nc)) continue;
const target = st[nr][nc];
if (target && target.charAt(0) === enemyCol && target.charAt(1) !== 'K' && !isArmoredGeneralRook(target)) {
if (isVisual) {
spawnCaptureFade(nr, nc, target);
}
st[nr][nc] = null;
destroyed++;
}
}
}
return destroyed;
}
function applySimMove(st, m) {
const sim = cloneSt(st);
const p = sim[m.fromR][m.fromC];
if (m.swap) {
const ally = sim[m.toR][m.toC];
sim[m.toR][m.toC] = p;
sim[m.fromR][m.fromC] = ally;
return sim;
}
if (m.rangedShoot) {
const target = sim[m.toR][m.toC];
sim[m.toR][m.toC] = null;
if (target && target.charAt(1) === 'P' && hasGeneralRole(target.charAt(0))) {
triggerGeneralMineExplosion(sim, m.toR, m.toC, p.charAt(0), false);
}
return sim;
}
const captured = sim[m.toR][m.toC];
sim[m.toR][m.toC] = p;
sim[m.fromR][m.fromC] = null;
if (m.castle === 'short') { sim[m.fromR][5] = sim[m.fromR][7]; sim[m.fromR][7] = null; }
if (m.castle === 'long') { sim[m.fromR][3] = sim[m.fromR][0]; sim[m.fromR][0] = null; }
if (p === 'wP' && m.toR === 0) sim[m.toR][m.toC] = 'wQ';
if (p === 'bP' && m.toR === 7) sim[m.toR][m.toC] = 'bQ';
if (captured && p && p.charAt(1) === 'B' && hasWizardRole(p.charAt(0))) {
applyWizardPushback(sim, m.toR, m.toC, p.charAt(0));
}
if (captured && captured.charAt(1) === 'P' && hasGeneralRole(captured.charAt(0))) {
triggerGeneralMineExplosion(sim, m.toR, m.toC, p.charAt(0), false);
}
if (captured && p && p.charAt(1) === 'Q' && hasGeneralRole(p.charAt(0))) {
const safeSq = findSafeSquareNear(m.fromR, m.fromC, p.charAt(0), sim);
if (safeSq) {
sim[safeSq.r][safeSq.c] = p;
sim[m.toR][m.toC] = null;
}
}
return sim;
}
function getLegal(r, c, st = board) {
const p = st[r][c];
if (!p) return [];
const col = p.charAt(0);
const enemyKing = (col === 'w' ? 'b' : 'w') + 'K';
return getPseudo(r, c, st, true).filter(m => {
if (!m.swap && st[m.r][m.c] === enemyKing) return false;
const sim = applySimMove(st, { fromR: r, fromC: c, toR: m.r, toC: m.c, castle: m.castle, swap: m.swap, rangedShoot: m.rangedShoot });
return !inCheck(col, sim);
});
}
function getAllLegal(col, st = board) {
const all = [];
for (let r = 0; r < 8; r++) {
const row = st[r];
for (let c = 0; c < 8; c++) {
if (row[c] && row[c].charAt(0) === col) {
const legals = getLegal(r, c, st);
for (let i = 0; i < legals.length; i++) {
const m = legals[i];
all.push({
fromR: r, fromC: c, toR: m.r, toC: m.c,
castle: m.castle, swap: m.swap, rangedShoot: m.rangedShoot,
cheat: m.cheat, target: m.swap ? null : st[m.r][m.c]
});
}
}
}
}
return all;
}
const PST_KNIGHT = [
[-50,-40,-30,-30,-30,-30,-40,-50],
[-40,-20,  0,  0,  0,  0,-20,-40],
[-30,  0, 14, 18, 18, 14,  0,-30],
[-30,  6, 18, 24, 24, 18,  6,-30],
[-30,  0, 18, 24, 24, 18,  0,-30],
[-30,  6, 14, 18, 18, 14,  6,-30],
[-40,-20,  0,  6,  6,  0,-20,-40],
[-50,-40,-30,-30,-30,-30,-40,-50]
];
const PST_BISHOP = [
[-20,-10,-10,-10,-10,-10,-10,-20],
[-10,  0,  0,  0,  0,  0,  0,-10],
[-10,  0,  8, 12, 12,  8,  0,-10],
[-10,  6,  6, 12, 12,  6,  6,-10],
[-10,  0, 12, 12, 12, 12,  0,-10],
[-10, 12, 12, 12, 12, 12, 12,-10],
[-10,  6,  0,  0,  0,  0,  6,-10],
[-20,-10,-10,-10,-10,-10,-10,-20]
];
const PST_QUEEN = [
[-20,-10,-10, -5, -5,-10,-10,-20],
[-10,  0,  0,  0,  0,  0,  0,-10],
[-10,  0,  5,  5,  5,  5,  0,-10],
[ -5,  0,  5,  6,  6,  5,  0, -5],
[  0,  0,  5,  6,  6,  5,  0, -5],
[-10,  5,  5,  5,  5,  5,  0,-10],
[-10,  0,  5,  0,  0,  0,  0,-10],
[-20,-10,-10, -5, -5,-10,-10,-20]
];
function getPosBonus(piece, r, c) {
const col = piece.charAt(0);
const type = piece.charAt(1);
const pr = col === 'w' ? r : 7 - r;
if (type === 'P') {
const centerFile = (c === 3 || c === 4) ? 12 : 0;
return (7 - pr) * 6 + centerFile;
}
if (type === 'N') return PST_KNIGHT[pr][c];
if (type === 'B') return PST_BISHOP[pr][c];
if (type === 'Q') return PST_QUEEN[pr][c];
if (type === 'K') {
return (pr === 7 && (c <= 2 || c >= 6)) ? 25 : -25;
}
return (pr === 0) ? 10 : 0;
}
function evaluateBoard(st, botCol) {
let score = 0;
for (let r = 0; r < 8; r++) {
const row = st[r];
for (let c = 0; c < 8; c++) {
const p = row[c];
if (!p) continue;
const col = p.charAt(0);
const pts = VALUES[p.charAt(1)] + getPosBonus(p, r, c);
score += col === botCol ? pts : -pts;
}
}
return score;
}
function sortMovesFast(moves) {
return moves.sort((a, b) => {
const scoreA = (a.target ? VALUES[a.target.charAt(1)] * 10 : 0) + (a.rangedShoot ? 90 : 0) + (a.cheat ? 35 : 0);
const scoreB = (b.target ? VALUES[b.target.charAt(1)] * 10 : 0) + (b.rangedShoot ? 90 : 0) + (b.cheat ? 35 : 0);
return scoreB - scoreA;
});
}
// Таблиця транспозицій для швидкого кешування позицій
let ttCache = new Map();
function minimax(st, depth, alpha, beta, isMax, botCol) {
const oppCol = botCol === 'w' ? 'b' : 'w';
const curCol = isMax ? botCol : oppCol;
const cacheKey = depth + '|' + (isMax ? '1' : '0') + '|' + getPositionKey(st, curCol);
const cached = ttCache.get(cacheKey);
if (cached !== undefined) return cached;
let moves = getAllLegal(curCol, st);
if (!moves.length) {
const res = inCheck(curCol, st) ? (isMax ? -99999 - depth * 100 : 99999 + depth * 100) : 0;
ttCache.set(cacheKey, res);
return res;
}
if (depth === 0) {
const ev = evaluateBoard(st, botCol);
ttCache.set(cacheKey, ev);
return ev;
}
moves = sortMovesFast(moves);
// На високій кількості супер-ходів обмежуємо перебір 28 найкращими варіантами для миттєвого відгуку
const limit = moves.length > 28 ? 28 : moves.length;
if (isMax) {
let maxEval = -Infinity;
for (let i = 0; i < limit; i++) {
const ev = minimax(applySimMove(st, moves[i]), depth - 1, alpha, beta, false, botCol);
if (ev > maxEval) maxEval = ev;
if (ev > alpha) alpha = ev;
if (beta <= alpha) break;
}
ttCache.set(cacheKey, maxEval);
return maxEval;
} else {
let minEval = Infinity;
for (let i = 0; i < limit; i++) {
const ev = minimax(applySimMove(st, moves[i]), depth - 1, alpha, beta, true, botCol);
if (ev < minEval) minEval = ev;
if (ev < beta) beta = ev;
if (beta <= alpha) break;
}
ttCache.set(cacheKey, minEval);
return minEval;
}
}
function pickBotMove(moves, botCol) {
ttCache.clear();
const oppCol = botCol === 'w' ? 'b' : 'w';
if (settings.difficulty === 'easy') {
const cheatMoves = moves.filter(m => m.cheat);
if (cheatMoves.length && Math.random() < 0.45) return cheatMoves[Math.floor(Math.random() * cheatMoves.length)];
return moves[Math.floor(Math.random() * moves.length)];
}
const orderedMoves = sortMovesFast([...moves]);
// Адаптивна глибина: якщо активні супер-ролі з великою кількістю променів, глибина 2 працює в 5 разів швидше
const hasHeavyRole = hasGeneralRole(botCol) || hasGeneralRole(oppCol) || getEffectiveCheatLevel(botCol) >= 3 || getEffectiveCheatLevel(oppCol) >= 3;
const depth = settings.difficulty === 'medium' ? 2 : (hasHeavyRole ? 2 : 3);
const randomNoise = settings.difficulty === 'grandmaster' ? 1 : (settings.difficulty === 'hard' ? 4 : 12);
let bestScore = -Infinity, bestList = [];
for (let i = 0; i < orderedMoves.length; i++) {
const m = orderedMoves[i];
const sim = applySimMove(board, m);
let score = minimax(sim, depth - 1, -Infinity, Infinity, false, botCol);
if (m.cheat) score += m.swap ? 15 : 45;
// Анти-зациклення: штраф, якщо позиція вже повторювалася в партії
const nextKey = getPositionKey(sim, oppCol);
const seenTimes = positionCounts.get(nextKey) || 0;
if (seenTimes > 0) {
score -= seenTimes * 140;
}
score += Math.random() * randomNoise;
if (score > bestScore) {
bestScore = score;
bestList = [m];
} else if (Math.abs(score - bestScore) < 3) {
bestList.push(m);
}
}
return bestList[Math.floor(Math.random() * bestList.length)];
}
function spawnCaptureFade(r, c, piece) {
if (settings.captureAnim !== 'fade' || !piece) return;
const ghost = document.createElement('div');
ghost.className = 'captured-fade-ghost ' + (piece.charAt(0) === 'w' ? 'piece-white' : 'piece-black') + (hasWizardRole(piece.charAt(0)) ? ' wizard-' + piece.charAt(1) : '');
ghost.textContent = SYMBOLS[piece];
ghost.style.left = (c * 60) + 'px';
ghost.style.top = (r * 60) + 'px';
boardEl.appendChild(ghost);
setTimeout(() => ghost.remove(), 340);
}
function animatePieceMove(fromR, fromC, toR, toC, piece, onComplete) {
if (settings.moveAnim === 'instant' || !piece) {
onComplete();
return;
}
if (settings.moveAnim === 'smooth') {
playSound('smooth');
}
isAnimating = true;
const wizardCls = hasWizardRole(piece.charAt(0)) ? ' wizard-' + piece.charAt(1) : '';
if (settings.moveAnim === 'smooth') {
const ghost = document.createElement('div');
ghost.className = 'moving-piece-ghost ' + (piece.charAt(0) === 'w' ? 'piece-white' : 'piece-black') + wizardCls;
ghost.textContent = SYMBOLS[piece];
ghost.style.left = (fromC * 60) + 'px';
ghost.style.top = (fromR * 60) + 'px';
boardEl.appendChild(ghost);
const cells = boardEl.querySelectorAll('.cell');
const startCell = cells.item(fromR * 8 + fromC);
if (startCell && startCell.firstChild) startCell.firstChild.style.opacity = '0';
requestAnimationFrame(() => {
const dx = (toC - fromC) * 60;
const dy = (toR - fromR) * 60;
ghost.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
});
setTimeout(() => {
ghost.remove();
isAnimating = false;
onComplete();
}, 250);
} else if (settings.moveAnim === 'step') {
const steps = [];
let cr = fromR, cc = fromC;
const dr = toR - fromR, dc = toC - fromC;
if ((Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2)) {
if (Math.abs(dr) === 2) {
const stepR = dr > 0 ? 1 : -1;
steps.push({ r: cr + stepR, c: cc });
steps.push({ r: cr + 2 * stepR, c: cc });
steps.push({ r: toR, c: toC });
} else {
const stepC = dc > 0 ? 1 : -1;
steps.push({ r: cr, c: cc + stepC });
steps.push({ r: cr, c: cc + 2 * stepC });
steps.push({ r: toR, c: toC });
}
} else {
while (cr !== toR || cc !== toC) {
if (cr < toR) cr++;
else if (cr > toR) cr--;
if (cc < toC) cc++;
else if (cc > toC) cc--;
steps.push({ r: cr, c: cc });
}
}
const ghost = document.createElement('div');
ghost.className = 'moving-piece-ghost ' + (piece.charAt(0) === 'w' ? 'piece-white' : 'piece-black') + wizardCls;
ghost.style.transition = 'none';
ghost.textContent = SYMBOLS[piece];
ghost.style.left = (fromC * 60) + 'px';
ghost.style.top = (fromR * 60) + 'px';
boardEl.appendChild(ghost);
const cells = boardEl.querySelectorAll('.cell');
const startCell = cells.item(fromR * 8 + fromC);
if (startCell && startCell.firstChild) startCell.firstChild.style.opacity = '0';
let idx = 0;
const stepInterval = setInterval(() => {
if (idx >= steps.length) {
clearInterval(stepInterval);
ghost.remove();
isAnimating = false;
onComplete();
return;
}
const st = steps[idx];
ghost.style.left = (st.c * 60) + 'px';
ghost.style.top = (st.r * 60) + 'px';
idx++;
}, 100);
}
}
function finishGameToMenuButton(text) {
gameOver = true;
gameStarted = false;
clearTimeout(botTimer);
statusEl.textContent = text;
if (menuBtn) menuBtn.classList.remove('hidden');
render();
}
function checkGameEndAndContinue(lastMoverCol) {
const wKing = findKingPos('w', board);
const bKing = findKingPos('b', board);
if (!wKing || !bKing) {
const loserCol = !wKing ? 'w' : 'b';
const humanWon = (loserCol === 'b' && matchConfig.whiteType === 'you') || (loserCol === 'w' && matchConfig.blackType === 'you');
const humanLost = (loserCol === 'w' && matchConfig.whiteType === 'you') || (loserCol === 'b' && matchConfig.blackType === 'you');
playSound(humanLost && !humanWon ? 'lose' : 'win');
if (humanWon && !humanLost) { playerStats.wins++; updateStatsUI(); saveAllPrefs(); }
else if (humanLost && !humanWon) { playerStats.losses++; updateStatsUI(); saveAllPrefs(); }
for (let r = 0; r < 8; r++) {
for (let c = 0; c < 8; c++) {
const p = board[r][c];
if (p && p.charAt(0) === loserCol) {
spawnCaptureFade(r, c, p);
board[r][c] = null;
}
}
}
updateMaterialUI();
finishGameToMenuButton(loserCol === 'b' ? 'Короля Чорних знищено! Білі перемогли!' : 'Короля Білих знищено! Чорні перемогли!');
return;
}
const next = lastMoverCol === 'w' ? 'b' : 'w';
updateMaterialUI();
// Перевірка триразового повторення позиції (авто-нічия)
const posKey = getPositionKey(board, next);
const repeatCount = (positionCounts.get(posKey) || 0) + 1;
positionCounts.set(posKey, repeatCount);
if (repeatCount >= 3) {
playSound('draw');
if (matchConfig.whiteType === 'you' || matchConfig.blackType === 'you') {
playerStats.draws++;
updateStatsUI();
saveAllPrefs();
}
finishGameToMenuButton('Нічия! Триразове повторення позиції!');
return;
}
const nextMoves = getAllLegal(next);
const check = inCheck(next);
if (!nextMoves.length) {
if (!check) {
playSound('draw');
if (matchConfig.whiteType === 'you' || matchConfig.blackType === 'you') {
playerStats.draws++;
updateStatsUI();
saveAllPrefs();
}
} else {
const humanWon = (lastMoverCol === 'w' && matchConfig.whiteType === 'you') || (lastMoverCol === 'b' && matchConfig.blackType === 'you');
const humanLost = (lastMoverCol === 'b' && matchConfig.whiteType === 'you') || (lastMoverCol === 'w' && matchConfig.blackType === 'you');
playSound(humanLost && !humanWon ? 'lose' : 'win');
if (humanWon && !humanLost) { playerStats.wins++; updateStatsUI(); saveAllPrefs(); }
else if (humanLost && !humanWon) { playerStats.losses++; updateStatsUI(); saveAllPrefs(); }
}
const winMsg = lastMoverCol === 'w' ? 'Шах і мат! Білі перемогли!' : 'Шах і мат! Чорні перемогли!';
finishGameToMenuButton(check ? winMsg : 'Пат! Нічия!');
return;
}
turn = next;
statusEl.textContent = getTurnLabel(next, check);
render();
if (isBotTurn(next) && gameStarted && !gameOver) {
botTimer = setTimeout(() => runBotTurn(next), 280);
}
}
function finalizeMoveLogic(fromR, fromC, toR, toC, castle = null, cheatMsg = null, isSwap = false, isRangedShoot = false) {
const p = board[fromR][fromC];
const moverCol = p.charAt(0);
const oppCol = moverCol === 'w' ? 'b' : 'w';
if (isSwap) {
const allyPiece = board[toR][toC];
board[toR][toC] = p;
board[fromR][fromC] = allyPiece;
lastMove = { fromR, fromC, toR, toC };
if (cheatMsg) showCheat(cheatMsg);
if (settings.moveAnim !== 'smooth') playSound('move');
tickPoisonEffects();
checkGameEndAndContinue(moverCol);
return;
}
if (isRangedShoot) {
const shotVictim = board[toR][toC];
poisonedPieces = poisonedPieces.filter(item => !(item.r === toR && item.c === toC));
if (shotVictim) {
playSound('capture');
board[toR][toC] = null;
spawnCaptureFade(toR, toC, shotVictim);
if (shotVictim === oppCol + 'P' && hasGeneralRole(oppCol)) {
const blownUp = triggerGeneralMineExplosion(board, toR, toC, moverCol, true);
if (blownUp > 0) {
showCheat('💥 ВИБУХ 3×3: Постріл підірвав пішака-сапера Генерала (' + blownUp + ' шт.)!');
}
}
}
lastMove = { fromR, fromC, toR, toC };
if (cheatMsg) showCheat(cheatMsg);
tickPoisonEffects();
checkGameEndAndContinue(moverCol);
return;
}
const capturedPiece = board[toR][toC];
const movedPoison = poisonedPieces.find(item => item.r === fromR && item.c === fromC);
poisonedPieces = poisonedPieces.filter(item => !(item.r === toR && item.c === toC));
if (movedPoison) {
movedPoison.r = toR;
movedPoison.c = toC;
}
board[toR][toC] = p;
board[fromR][fromC] = null;
lastMove = { fromR, fromC, toR, toC };
if (cheatMsg) showCheat(cheatMsg);
if (castle === 'short') { board[fromR][5] = board[fromR][7]; board[fromR][7] = null; }
if (castle === 'long') { board[fromR][3] = board[fromR][0]; board[fromR][0] = null; }
if (p === 'wK') castling.wK = false;
if (p === 'bK') castling.bK = false;
if (fromR === 7 && fromC === 0) castling.wRa = false;
if (fromR === 7 && fromC === 7) castling.wRh = false;
if (fromR === 0 && fromC === 0) castling.bRa = false;
if (fromR === 0 && fromC === 7) castling.bRh = false;
if (p === 'wP' && toR === 0) board[toR][toC] = 'wQ';
if (p === 'bP' && toR === 7) board[toR][toC] = 'bQ';
if (capturedPiece) {
playSound('capture');
if (p.charAt(1) === 'B' && hasWizardRole(moverCol)) {
const pushed = applyWizardPushback(board, toR, toC, moverCol);
if (pushed > 0) {
showCheat('🧙‍♂️ МАГІЯ: Слон-чарівник відштовхнув ворожих фігур: ' + pushed + '!');
}
}
if (p.charAt(1) === 'Q' && hasWizardRole(moverCol)) {
const infected = applyQueenRookPoison(toR, toC, moverCol);
if (infected > 0) {
showCheat('☠️ МАГІЯ: Ферзь-чарівник отруїв ворогів по лініях (' + infected + ' шт.)!');
}
}
render();
spawnCaptureFade(toR, toC, capturedPiece);
if (capturedPiece === oppCol + 'P' && hasGeneralRole(oppCol)) {
const blownUp = triggerGeneralMineExplosion(board, toR, toC, moverCol, true);
if (blownUp > 0) {
showCheat('💥 ВИБУХ 3×3: Пішак-сапер Генерала підірвав ворогів у радіусі (' + blownUp + ' шт.)!');
}
}
if (p.charAt(1) === 'Q' && hasGeneralRole(moverCol) && board[toR][toC] === p) {
const safeQueenSq = findSafeSquareNear(fromR, fromC, moverCol, board);
if (safeQueenSq && !(safeQueenSq.r === toR && safeQueenSq.c === toC)) {
board[toR][toC] = null;
showCheat('🎖️ МАНЕВР ГЕНЕРАЛА: Ферзь після атаки відступив у безпечну зону!');
playStepSequence(p, [{ fromR: toR, fromC: toC, toR: safeQueenSq.r, toC: safeQueenSq.c, placeAtEnd: true }], () => {
tickPoisonEffects();
checkGameEndAndContinue(moverCol);
});
return;
}
}
} else if (settings.moveAnim !== 'smooth') {
playSound('move');
}
if (capturedPiece && capturedPiece !== oppCol + 'K' && getEffectiveCheatLevel(oppCol) >= 3) {
const safe = findSafeSquareNear(toR, toC, oppCol, board);
if (safe) {
const chain = collectChainTargetsAndDefenders(toR, toC, moverCol, board);
const waypoints = [{ fromR: toR, fromC: toC, toR: safe.r, toC: safe.c }];
let curR = safe.r, curC = safe.c;
for (const item of chain) {
waypoints.push({ fromR: curR, fromC: curC, toR: item.r, toC: item.c, capturePiece: item.victim });
curR = item.r; curC = item.c;
}
waypoints.push({ fromR: curR, fromC: curC, toR: safe.r, toC: safe.c, placeAtEnd: true });
showCheat('⚠️ ЧІТ: Ухилення! Фігура втекла та знищила нападника і захисників (' + chain.length + ' шт.)!');
playStepSequence(capturedPiece, waypoints, () => {
tickPoisonEffects();
checkGameEndAndContinue(moverCol);
});
return;
}
}
const next = oppCol;
const nextMoves = getAllLegal(next);
const check = inCheck(next);
if (getEffectiveCheatLevel(next) >= 3 && !nextMoves.length && check) {
const defKing = findKingPos(next, board);
if (defKing) {
let guardPos = null, bestVal = -1;
for (let r = 0; r < 8; r++) {
for (let c = 0; c < 8; c++) {
const dp = board[r][c];
if (dp && dp.charAt(0) === next) {
const v = dp === next + 'K' ? 1 : VALUES[dp.charAt(1)];
if (v > bestVal) { bestVal = v; guardPos = { r, c, piece: dp }; }
}
}
}
if (guardPos) {
const simBoard = cloneSt(board);
const allChain = [];
let safetyLoop = 0;
while (inCheck(next, simBoard) && safetyLoop < 12) {
safetyLoop++;
let found = false;
for (let r = 0; r < 8; r++) {
for (let c = 0; c < 8; c++) {
const ap = simBoard[r][c];
if (ap && ap.charAt(0) === moverCol && ap !== moverCol + 'K') {
if (getPseudo(r, c, simBoard, false).some(m => m.r === defKing.r && m.c === defKing.c)) {
const sub = collectChainTargetsAndDefenders(r, c, moverCol, simBoard);
for (const s of sub) { simBoard[s.r][s.c] = null; allChain.push(s); }
found = true; break;
}
}
}
if (found) break;
}
if (!found) break;
}
if (allChain.length > 0) {
let nearKing = { r: guardPos.r, c: guardPos.c };
for (const d of DIRS8) {
const nr = defKing.r + d.dr, nc = defKing.c + d.dc;
if (inBounds(nr, nc) && !simBoard[nr][nc]) { nearKing = { r: nr, c: nc }; break; }
}
board[guardPos.r][guardPos.c] = null;
const waypoints = [];
let curR = guardPos.r, curC = guardPos.c;
for (const item of allChain) {
waypoints.push({ fromR: curR, fromC: curC, toR: item.r, toC: item.c, capturePiece: item.victim });
curR = item.r; curC = item.c;
}
waypoints.push({ fromR: curR, fromC: curC, toR: nearKing.r, toC: nearKing.c, placeAtEnd: true });
showCheat('⚠️ ЧІТ: Анти-Мат! Охоронець знищив матуючих та захист (' + allChain.length + ' шт.) і став біля короля!');
playStepSequence(guardPos.piece, waypoints, () => {
tickPoisonEffects();
checkGameEndAndContinue(moverCol);
});
return;
}
}
}
}
tickPoisonEffects();
checkGameEndAndContinue(moverCol);
}
function executeMoveAnimated(fromR, fromC, toR, toC, castle = null, cheatMsg = null, isSwap = false, isRangedShoot = false) {
if (isRangedShoot) {
finalizeMoveLogic(fromR, fromC, toR, toC, castle, cheatMsg, false, true);
return;
}
const piece = board[fromR][fromC];
animatePieceMove(fromR, fromC, toR, toC, piece, () => {
finalizeMoveLogic(fromR, fromC, toR, toC, castle, cheatMsg, isSwap, false);
});
}
function runBotTurn(botCol) {
if (gameOver || !gameStarted || turn !== botCol) return;
if (hasCheaterRole(botCol) && Math.random() < 0.02) {
const enemyCol = botCol === 'w' ? 'b' : 'w';
const enemyKing = findKingPos(enemyCol, board);
if (enemyKing) {
for (let r = 0; r < 8; r++) {
for (let c = 0; c < 8; c++) {
const bp = board[r][c];
if (bp && bp.charAt(0) === botCol) {
const canHitKing = getPseudo(r, c, board, false).some(m => m.r === enemyKing.r && m.c === enemyKing.c);
if (canHitKing) {
executeMoveAnimated(r, c, enemyKing.r, enemyKing.c, null, '⚠️ ЧІТ: Фатальний чіт (2%)! Читер миттєво знищив ворожого короля!', false, false);
return;
}
}
}
}
}
}
const moves = getAllLegal(botCol);
if (!moves.length) return;
const chosen = pickBotMove(moves, botCol);
executeMoveAnimated(chosen.fromR, chosen.fromC, chosen.toR, chosen.toC, chosen.castle, chosen.cheat, chosen.swap, chosen.rangedShoot);
}
function onCellClick(r, c) {
if (!gameStarted || gameOver || isAnimating || isBotTurn(turn)) return;
const mv = validMoves.find(m => m.r === r && m.c === c);
if (selected && mv) {
const sR = selected.r, sC = selected.c;
selected = null; validMoves = [];
render();
executeMoveAnimated(sR, sC, r, c, mv.castle, mv.cheat, mv.swap, mv.rangedShoot);
return;
}
const p = board[r][c];
if (p && p.charAt(0) === turn) {
selected = { r, c };
validMoves = getLegal(r, c);
} else {
selected = null;
validMoves = [];
}
render();
}
function render() {
boardEl.innerHTML = '';
for (let r = 0; r < 8; r++) {
for (let c = 0; c < 8; c++) {
const cell = document.createElement('div');
cell.className = 'cell ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
if (selected && selected.r === r && selected.c === c) cell.classList.add('selected');
if (lastMove && ((lastMove.fromR === r && lastMove.fromC === c) || (lastMove.toR === r && lastMove.toC === c))) cell.classList.add('last-move');
if (settings.showHints && validMoves.some(m => m.r === r && m.c === c)) {
const targetP = board[r][c];
cell.classList.add(targetP && targetP.charAt(0) !== turn ? 'valid-capture' : 'valid-move');
}
const p = board[r][c];
if (p) {
const span = document.createElement('span');
span.textContent = SYMBOLS[p];
span.className = (p.charAt(0) === 'w' ? 'piece-white' : 'piece-black') + (hasWizardRole(p.charAt(0)) ? ' wizard-' + p.charAt(1) : '');
cell.appendChild(span);
const poisonInfo = poisonedPieces.find(item => item.r === r && item.c === c);
if (poisonInfo) {
cell.title = 'Отруєно! Загине через ходів: ' + poisonInfo.turnsLeft;
cell.style.boxShadow = 'inset 0 0 12px rgba(168, 85, 247, 0.95)';
}
}
cell.onclick = () => onCellClick(r, c);
boardEl.appendChild(cell);
}
}
}
restartBtn.onclick = () => {
matchConfig.whiteType = whitePlayerSelect.value;
matchConfig.blackType = blackPlayerSelect.value;
matchConfig.whiteRole = whiteRoleSelect ? whiteRoleSelect.value : 'none';
matchConfig.blackRole = blackRoleSelect ? blackRoleSelect.value : 'cheater';
saveAllPrefs();
gameStarted = true;
boardOverlayEl.classList.add('hidden');
restartBtn.classList.add('hidden');
settingsBtn.classList.add('hidden');
initBoard();
if (isBotTurn('w')) {
botTimer = setTimeout(() => runBotTurn('w'), 320);
}
};
if (menuBtn) {
menuBtn.onclick = () => {
gameStarted = false;
clearTimeout(botTimer);
menuBtn.classList.add('hidden');
boardOverlayEl.classList.remove('hidden');
restartBtn.classList.remove('hidden');
settingsBtn.classList.remove('hidden');
initBoard();
};
}
loadAllPrefs();
initBoard();