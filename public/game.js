const $ = id => document.getElementById(id);
const idle = $('idle');
const film = $('film');
const preload = $('preload');
const menu = $('menu');
const hud = $('hud');
const choicePanel = $('choice');
const branchList = $('branchList');
const endingActions = $('endingActions');
const endingText = $('endingText');
const chapter = $('chapter');
const choiceTip = $('choiceTip');
const promptTitle = $('promptTitle');
const statusEl = $('status');
const resume = $('resume');
const complete = $('complete');

/**
 * 剧情顺序与片中定格互动点（checkpoints）
 * - checkpoints: [{ at: 秒数, branches: [...] }] 到达指定秒数时定格画面弹出任务选项卡，选完后继续播放本段后续剧情
 * - 本段视频播完后不弹尾帧选项卡，自动衔接下一幕；最后一幕播完直接进入通关结算
 */
const SCENES = [
  {
    id: 'duanqiao',
    src: '/duanqiao.mp4',
    chapter: '第一幕 · 杭州断桥',
    burnedHud: 'full',
    hud: {
      balance: '¥ 872,350',
      objective: '劝架拉偏',
      place: '杭州 · 断桥',
      area: '西湖区　14:35'
    },
    checkpoints: [
      {
        at: 1.25,
        branches: [
          { text: '把游客全踹西湖里' },
          { text: '好言相劝拉开两人' },
          { text: '掏出手机原地吃瓜' },
          { text: '大喊一声假装报警' }
        ]
      }
    ]
  },
  {
    id: 'nailong',
    src: '/nailong.mp4',
    chapter: '第二幕 · Nailong 厂',
    burnedHud: 'full',
    hud: {
      balance: '¥ 776,540',
      objective: '牛马上班',
      place: 'Nailong 厂',
      area: '余杭区　22:01'
    },
    checkpoints: [
      {
        at: 4.79,
        branches: [
          { text: '忍气吞声继续改稿' },
          { text: '把奶龙暴揍一顿' },
          { text: '当场反问谁是老板' },
          { text: '拔掉网线直接下班' }
        ]
      }
    ]
  },
  {
    id: 'feiji',
    src: '/feiji.mp4',
    chapter: '第三幕 · 钱江上空',
    burnedHud: 'map',
    hud: {
      balance: '¥ 776,540',
      objective: '极限通勤',
      place: '杭州 · 钱江新城',
      area: '上城区　08:55'
    },
    checkpoints: [
      {
        at: 2.71,
        branches: [
          { text: '把飞机开到钱塘江上空' },
          { text: '低空贴着西湖加速冲' },
          { text: '直接改道去滨江上班' },
          { text: '先在湖面上盘旋一圈' }
        ]
      }
    ]
  }
];

let sceneIndex = 0;
let checkpointIndex = 0;
let activeBranches = [];
let lastPickedText = '';
let epoch = 0;
let rafId = 0;
let transitioning = false;
let storyFinished = false;

function currentScene() {
  return SCENES[sceneIndex] || SCENES[0];
}

function stopCheckpointWatcher() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function evaluateCheckpoint(token) {
  if (token !== epoch || hud.hidden || !choicePanel.hidden || film.paused || film.ended) {
    return 'stop';
  }
  const scene = currentScene();
  const checkpoints = scene.checkpoints || [];
  const nextCue = checkpoints[checkpointIndex];
  if (!nextCue) {
    return 'stop';
  }

  if (film.currentTime >= nextCue.at) {
    stopCheckpointWatcher();
    film.pause();
    if (Math.abs(film.currentTime - nextCue.at) > 0.04) {
      try {
        film.currentTime = nextCue.at;
      } catch {}
    }
    checkpointIndex++;
    renderBranches(nextCue.branches);
    return 'triggered';
  }
  return 'continue';
}

function checkMidVideoCheckpoint(token) {
  if (evaluateCheckpoint(token) !== 'continue') {
    rafId = 0;
    return;
  }
  rafId = requestAnimationFrame(() => checkMidVideoCheckpoint(token));
}

function startCheckpointWatcher() {
  stopCheckpointWatcher();
  const scene = currentScene();
  const checkpoints = scene.checkpoints || [];
  if (checkpointIndex >= checkpoints.length) return;
  const token = epoch;
  rafId = requestAnimationFrame(() => checkMidVideoCheckpoint(token));
}

function preloadNext(idx) {
  const next = SCENES[idx + 1];
  if (next) {
    if (preload.getAttribute('src') !== next.src) {
      preload.src = next.src;
      preload.load();
    }
  } else {
    preload.removeAttribute('src');
  }
}

async function playFilm() {
  try {
    await film.play();
    resume.hidden = true;
    startCheckpointWatcher();
  } catch {
    if (!hud.hidden) resume.hidden = false;
  }
}

function applyHud(scene) {
  hud.classList.toggle('hud-burned-full', scene.burnedHud === 'full');
  hud.classList.toggle('hud-burned-map', scene.burnedHud === 'map');
  $('balance').textContent = scene.hud.balance;
  $('objective').textContent = scene.hud.objective;
  $('place').textContent = scene.hud.place;
  $('area').textContent = scene.hud.area;
}

function enterScene(idx) {
  stopCheckpointWatcher();
  sceneIndex = Math.max(0, Math.min(idx, SCENES.length - 1));
  checkpointIndex = 0;
  activeBranches = [];
  const scene = currentScene();
  epoch++;
  transitioning = false;
  storyFinished = false;

  complete.hidden = true;
  choicePanel.hidden = true;
  endingActions.hidden = true;
  branchList.hidden = false;
  statusEl.textContent = '';

  menu.hidden = true;
  idle.pause();
  idle.hidden = true;
  hud.hidden = false;
  film.hidden = false;

  applyHud(scene);
  film.src = scene.src;
  film.currentTime = 0;
  film.load();
  preloadNext(sceneIndex);
  playFilm();
}

function renderBranches(branches) {
  activeBranches = branches || [];
  branchList.innerHTML = '';
  choicePanel.classList.add('is-branching');
  endingActions.hidden = true;
  branchList.hidden = false;
  complete.hidden = true;
  statusEl.textContent = '';

  activeBranches.forEach((branch, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'branch-btn';
    btn.dataset.index = String(idx);

    const key = document.createElement('span');
    key.className = 'branch-key';
    key.textContent = String(idx + 1);

    const text = document.createElement('span');
    text.className = 'branch-text';
    text.textContent = branch.text;

    btn.append(key, text);
    btn.onclick = () => pickBranch(idx, btn);
    branchList.append(btn);
  });

  choicePanel.hidden = false;
  resume.hidden = true;
}

function showEnding() {
  storyFinished = true;
  choicePanel.classList.remove('is-branching');
  complete.hidden = false;
  branchList.hidden = true;
  endingActions.hidden = false;
  chapter.textContent = '杭州版 GTA6 · 本章完结';
  choiceTip.textContent = '断桥 → 奶龙 → 飞机';
  promptTitle.textContent = lastPickedText || '任务全部完成';
  endingText.textContent = '三段剧情已全部播放完毕，可以重新从断桥开始或返回主菜单。';
  choicePanel.hidden = false;
  $('replayStory').focus();
}

function pickBranch(branchIdx, clickedBtn) {
  if (transitioning) return;
  const branch = activeBranches[branchIdx];
  if (!branch) return;

  lastPickedText = branch.text;
  transitioning = true;
  const token = epoch;
  [...branchList.querySelectorAll('.branch-btn')].forEach(b => {
    b.disabled = true;
  });
  if (clickedBtn) clickedBtn.classList.add('is-picked');

  window.setTimeout(() => {
    if (token !== epoch) return;
    transitioning = false;
    activeBranches = [];
    choicePanel.hidden = true;
    playFilm();
  }, 180);
}

function handleSceneEnd() {
  stopCheckpointWatcher();
  if (hud.hidden) return;
  if (sceneIndex < SCENES.length - 1) {
    enterScene(sceneIndex + 1);
  } else {
    showEnding();
  }
}

function startFresh() {
  lastPickedText = '';
  enterScene(0);
}

function continueOrStart() {
  enterScene(storyFinished ? 0 : sceneIndex);
}

function home() {
  stopCheckpointWatcher();
  epoch++;
  transitioning = false;
  activeBranches = [];
  film.pause();
  film.hidden = true;
  resume.hidden = true;
  complete.hidden = true;
  hud.hidden = true;
  choicePanel.hidden = true;
  idle.hidden = false;
  idle.play().catch(() => {});
  menu.hidden = false;
  $('start').focus();
}

$('start').onclick = startFresh;
$('story').onclick = continueOrStart;
$('home').onclick = home;
$('endingHome').onclick = home;
$('replayStory').onclick = startFresh;
resume.onclick = playFilm;
$('exit').onclick = () => { idle.pause(); $('exited').showModal(); };
$('backToMenu').onclick = () => $('exited').close();
$('exited').onclose = home;
$('settings').onclick = () => $('options').showModal();
$('close').onclick = () => $('options').close();

film.volume = Number(localStorage.getItem('westlake-volume') ?? 0.85);
$('volume').value = film.volume * 100;
$('volume').oninput = e => {
  film.volume = e.target.value / 100;
  localStorage.setItem('westlake-volume', film.volume);
};
film.ontimeupdate = () => evaluateCheckpoint(epoch);
film.onended = handleSceneEnd;
film.onerror = () => {
  stopCheckpointWatcher();
  if (!hud.hidden) {
    choicePanel.classList.remove('is-branching');
    choicePanel.hidden = false;
    branchList.hidden = true;
    endingActions.hidden = false;
    chapter.textContent = '播放提示';
    promptTitle.textContent = '视频读取失败';
    endingText.textContent = '请点击下方按钮重试或返回主菜单。';
    statusEl.textContent = '';
  }
};

document.onkeydown = e => {
  const key = e.key.toLowerCase();
  const dialog = document.querySelector('dialog[open]');
  if (dialog) {
    if (key === 'b' || key === 'escape') {
      e.preventDefault();
      dialog.close();
    }
    return;
  }

  if (!hud.hidden) {
    if (key === 'escape' || (key === 'b' && choicePanel.hidden)) {
      e.preventDefault();
      home();
      return;
    }
    if (!choicePanel.hidden && !branchList.hidden && !transitioning) {
      if (['1', '2', '3', '4'].includes(key)) {
        const idx = Number(key) - 1;
        const btn = branchList.querySelector(`.branch-btn[data-index="${idx}"]`);
        if (btn) {
          e.preventDefault();
          btn.click();
        }
        return;
      }
      if (['arrowdown', 'arrowup', 'arrowleft', 'arrowright'].includes(key)) {
        const btns = [...branchList.querySelectorAll('.branch-btn:enabled')];
        if (!btns.length) return;
        e.preventDefault();
        const cur = Math.max(0, btns.indexOf(document.activeElement));
        const delta = (key === 'arrowdown' || key === 'arrowright') ? 1 : -1;
        btns[(cur + delta + btns.length) % btns.length].focus();
        return;
      }
    }
    return;
  }

  if (menu.hidden) return;
  const buttons = [...menu.querySelectorAll('nav button:enabled')];
  const selected = buttons.indexOf(document.activeElement);
  if (key === 'arrowdown' || key === 'arrowup') {
    e.preventDefault();
    buttons[(Math.max(0, selected) + (key === 'arrowdown' ? 1 : -1) + buttons.length) % buttons.length].focus();
  } else if (key === 'a') {
    e.preventDefault();
    (buttons[selected] || buttons[0]).click();
  } else if (key === 'x') {
    $('settings').click();
  } else if (key === 'b') {
    $('start').focus();
  }
};

const ctx = $('map').getContext('2d');
ctx.fillStyle = '#263c41';
ctx.fillRect(0, 0, 300, 196);
ctx.save();
ctx.beginPath();
ctx.moveTo(97, 0);
ctx.bezierCurveTo(76, 52, 145, 119, 108, 196);
ctx.lineTo(300, 196);
ctx.lineTo(300, 0);
ctx.closePath();
ctx.clip();
ctx.fillStyle = '#333734';
ctx.fillRect(0, 0, 300, 196);
ctx.rotate(-0.32);
for (let x = -100; x < 400; x += 31) {
  ctx.fillStyle = '#65665e';
  ctx.fillRect(x, -50, 3, 390);
}
for (let y = -100; y < 350; y += 31) {
  ctx.fillStyle = '#66665f';
  ctx.fillRect(0, y, 400, 3);
}
ctx.fillStyle = '#b3aa8c';
ctx.fillRect(133, 0, 7, 340);
ctx.restore();
ctx.fillStyle = '#a0bfc4';
ctx.font = '15px sans-serif';
ctx.fillText('西 湖', 20, 106);
ctx.fillStyle = '#dfddd1';
ctx.fillText('湖滨', 208, 71);
ctx.fillText('N', 12, 21);
ctx.fillStyle = '#fff';
ctx.strokeStyle = '#131717';
ctx.lineWidth = 3;
ctx.beginPath();
ctx.moveTo(141, 83);
ctx.lineTo(151, 108);
ctx.lineTo(140, 103);
ctx.lineTo(130, 108);
ctx.closePath();
ctx.stroke();
ctx.fill();
