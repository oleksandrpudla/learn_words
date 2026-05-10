// ——— DATA CORE ———
let db = JSON.parse(localStorage.getItem('waves_db_v3')) || { folders: [] };
let activeFid = null, activeMid = null;
let currentQueue = [], allWords = [], waveNumber = 1;
let cardQueue = [], totalCards = 0, knownCount = 0;
let lastWaveWords = [];
let waveStatus = {};

function save() {
  localStorage.setItem('waves_db_v3', JSON.stringify(db));
  renderLibrary();
}

// ——— NAVIGATION ———
function toggleMobileSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('active');
}

function createNewFolder() {
  const n = prompt("Назва папки:");
  if(n) { db.folders.push({id: Date.now(), name: n, modules: []}); save(); }
}

function createModule(fid) {
  const n = prompt("Назва модуля:");
  if(n) { 
    const f = db.folders.find(x => x.id === fid);
    f.modules.push({id: Date.now(), name: n, content: ""}); 
    save(); 
  }
}

function deleteModule(fid, mid, e) {
  e.stopPropagation();
  if(confirm("Видалити модуль?")) {
    const f = db.folders.find(x => x.id === fid);
    f.modules = f.modules.filter(m => m.id !== mid);
    if(activeMid === mid) resetUI();
    save();
  }
}

function resetUI() {
  activeMid = null;
  document.getElementById("editor-ui").classList.add("hidden");
  document.getElementById("empty-state").classList.remove("hidden");
}

function renderLibrary() {
  const tree = document.getElementById("library-tree");
  const search = document.getElementById("libSearch").value.toLowerCase();
  tree.innerHTML = "";
  
  db.folders.forEach(f => {
    const group = document.createElement("div");
    group.innerHTML = `
      <div style="display:flex; justify-content:space-between; padding:10px; font-size:0.8rem; font-weight:800; opacity:0.6;">
        <span>${f.name.toUpperCase()}</span>
        <span onclick="deleteFolder(${f.id})" style="cursor:pointer">×</span>
      </div>
      <div id="m-list-${f.id}"></div>
      <button onclick="createModule(${f.id})" style="background:none; border:none; color:var(--primary); padding:10px; cursor:pointer;">+ Додати модуль</button>
    `;
    tree.appendChild(group);

    const list = document.getElementById(`m-list-${f.id}`);
    f.modules.forEach(m => {
      if(search && !m.name.toLowerCase().includes(search)) return;
      const item = document.createElement("div");
      item.className = `nav-item glass ${activeMid === m.id ? 'active' : ''}`;
      item.innerHTML = `<span>📄 ${m.name}</span> <span class="delete-btn" onclick="deleteModule(${f.id},${m.id},event)">×</span>`;
      item.onclick = () => openModule(f.id, m.id);
      list.appendChild(item);
    });
  });
}

function deleteFolder(id) {
  if(confirm("Видалити всю папку?")) {
    db.folders = db.folders.filter(f => f.id !== id);
    if(activeFid === id) resetUI();
    save();
  }
}

function openModule(fid, mid) {
  activeFid = fid; activeMid = mid;
  const mod = db.folders.find(f => f.id === fid).modules.find(m => m.id === mid);
  document.getElementById("current-module-name").textContent = mod.name;
  document.getElementById("txtContent").value = mod.content;
  document.getElementById("editor-ui").classList.remove("hidden");
  document.getElementById("empty-state").classList.add("hidden");
  renderLibrary();
  if(window.innerWidth <= 768) toggleMobileSidebar();
}

document.getElementById("txtContent").oninput = (e) => {
  const mod = db.folders.find(f => f.id === activeFid).modules.find(m => m.id === activeMid);
  mod.content = e.target.value;
  save();
};

// ——— STUDY LOGIC ———
function parseWords(starsOnly) {
  const text = document.getElementById("txtContent").value.trim();
  const lines = text.split('\n').filter(l => l.includes('-') || l.includes(':') || l.includes('—'));
  let words = lines.map(l => {
    const starred = l.includes('*');
    const clean = l.replace('*','').trim();
    const parts = clean.split(/[-—:]/);
    return { en: parts[0].trim(), ru: parts[1].trim(), starred };
  });
  return starsOnly ? words.filter(w => w.starred) : words;
}

function startWavesStudy(starsOnly) {
  allWords = parseWords(starsOnly);
  if(allWords.length < 2) return alert("Потрібно хоча б 2 слова");
  waveNumber = 1;
  lastWaveWords = [];
  document.getElementById("editor-screen").classList.add("hidden");
  document.getElementById("waves-screen").classList.remove("hidden");
  startWave();
}

function startWave() {
  const perWave = 5;
  const start = (waveNumber - 1) * perWave;
  const newWords = allWords.slice(start, start + perWave);
  
  if (newWords.length === 0 && lastWaveWords.length === 0) {
    alert("Ви завершили всі слова!");
    exitStudy();
    return;
  }

  currentQueue = [];
  waveStatus = {};

  newWords.forEach(w => {
    currentQueue.push({ ...w, mode: 'test' });
    waveStatus[w.en] = '⏳';
  });

  lastWaveWords.forEach(w => {
    currentQueue.push({ ...w, mode: 'write' });
    waveStatus[w.en] = '⏳';
  });

  lastWaveWords = newWords;
  currentQueue.sort(() => Math.random() - 0.5);
  
  document.getElementById("wave-title").textContent = `Хвиля ${waveNumber}`;
  waveNumber++;
  renderWaveCard();
}

function renderWaveCard() {
  if(!currentQueue.length) { startWave(); return; }
  
  const item = currentQueue[0];
  const qText = document.getElementById("q-text");
  const choicesArea = document.getElementById("choices-area");
  const writeArea = document.getElementById("write-area");
  const errorFeedback = document.getElementById("error-feedback");
  const modeTag = document.getElementById("mode-tag");

  qText.textContent = item.ru;
  qText.classList.remove("hidden");
  errorFeedback.classList.add("hidden");
  document.getElementById("wave-star-btn").classList.toggle("active", item.starred);
  updateTracker();

  if (item.mode === 'test') {
    modeTag.textContent = "ТЕСТ";
    modeTag.style.background = "rgba(0,122,255,0.1)";
    modeTag.style.color = "var(--primary)";
    choicesArea.classList.remove("hidden");
    writeArea.classList.add("hidden");
    renderTestOptions(item);
  } else {
    modeTag.textContent = "ПИСЬМО";
    modeTag.style.background = "rgba(99,102,241,0.1)";
    modeTag.style.color = "#6366f1";
    choicesArea.classList.add("hidden");
    writeArea.classList.remove("hidden");
    const input = document.getElementById("answer-input");
    input.value = "";
    setTimeout(() => input.focus(), 100);
  }

  document.getElementById("queue-count").textContent = `${currentQueue.length} залишилось`;
  const totalInWave = Object.keys(waveStatus).length;
  const progress = ((totalInWave - currentQueue.length) / totalInWave) * 100;
  document.getElementById("progress-fill").style.width = progress + "%";
}

function renderTestOptions(item) {
  const area = document.getElementById("choices-area");
  area.innerHTML = "";
  let options = [item.en];
  let pool = allWords.filter(w => w.en !== item.en).sort(() => Math.random() - 0.5);
  options.push(...pool.slice(0, 3).map(p => p.en));
  options.sort(() => Math.random() - 0.5);

  options.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "choice-btn";
    btn.textContent = opt;
    btn.onclick = () => {
      if(opt === item.en) {
        btn.classList.add("correct-blink");
        waveStatus[item.en] = '✅';
        setTimeout(() => { currentQueue.shift(); renderWaveCard(); }, 300);
      } else {
        waveStatus[item.en] = '❌';
        handleStudyError(item);
      }
    };
    area.appendChild(btn);
  });
}

function checkWrite() {
  const input = document.getElementById("answer-input");
  const item = currentQueue[0];
  if (input.value.trim().toLowerCase() === item.en.toLowerCase()) {
    waveStatus[item.en] = '✅';
    currentQueue.shift();
    renderWaveCard();
  } else {
    waveStatus[item.en] = '❌';
    handleStudyError(item);
  }
}

function handleStudyError(item) {
  const failed = currentQueue.shift();
  currentQueue.push(failed); 

  document.getElementById("choices-area").classList.add("hidden");
  document.getElementById("write-area").classList.add("hidden");
  document.getElementById("correct-answer-display").textContent = item.en;
  document.getElementById("error-feedback").classList.remove("hidden");
  updateTracker();
}

function updateTracker() {
  const list = document.getElementById("tracker-list");
  list.innerHTML = Object.entries(waveStatus).map(([word, status]) => `
    <div class="tracker-item">
      <span>${word}</span><span>${status}</span>
    </div>
  `).join('');
}

// ——— CARDS ONLY LOGIC ———
function startCardsOnly(starsOnly) {
  cardQueue = parseWords(starsOnly).sort(() => Math.random() - 0.5);
  if(!cardQueue.length) return alert("Порожньо");
  totalCards = cardQueue.length;
  knownCount = 0;
  document.getElementById("editor-screen").classList.add("hidden");
  document.getElementById("cards-screen").classList.remove("hidden");
  showNextCard();
}

function showNextCard() {
  if(!cardQueue.length) { alert(`Готово! Ви знаєте ${knownCount} з ${totalCards}`); exitStudy(); return; }
  const item = cardQueue[0];
  document.getElementById("card-front").innerHTML = `<h1>${item.ru}</h1>`;
  document.getElementById("card-back").innerHTML = `<h1>${item.en}</h1>`;
  document.getElementById("card-star-btn").classList.toggle("active", item.starred);
  document.getElementById("card-back").classList.add("hidden");
  document.getElementById("card-front").classList.remove("hidden");
  
  const currentNum = totalCards - cardQueue.length + 1;
  document.getElementById("card-counter").textContent = `${currentNum} / ${totalCards}`;
  document.getElementById("card-progress-fill").style.width = (currentNum / totalCards * 100) + "%";
}

function flipCard() {
  document.getElementById("card-back").classList.toggle("hidden");
  document.getElementById("card-front").classList.toggle("hidden");
}

function rateCard(known) {
  const item = cardQueue.shift();
  if(known) knownCount++;
  else cardQueue.push(item);
  showNextCard();
}

// ——— GENERAL FUNCTIONS ———
function toggleStarDuringStudy(mode, e) {
  if(e) e.stopPropagation();
  let item = mode === 'wave' ? currentQueue[0] : cardQueue[0];
  item.starred = !item.starred;
  
  const mod = db.folders.find(f => f.id === activeFid).modules.find(m => m.id === activeMid);
  const lines = mod.content.split('\n');
  mod.content = lines.map(l => {
    if(l.includes(item.en) && l.includes(item.ru)) {
      let base = l.replace('*','').trim();
      return item.starred ? base + " *" : base;
    }
    return l;
  }).join('\n');
  
  document.getElementById("txtContent").value = mod.content;
  save();
  document.getElementById(mode + "-star-btn").classList.toggle("active", item.starred);
}

function exitStudy() {
  document.querySelectorAll(".container").forEach(c => c.classList.add("hidden"));
  document.getElementById("editor-screen").classList.remove("hidden");
}

function toggleTheme() {
  const t = document.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', t);
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const wavesVisible = !document.getElementById("waves-screen").classList.contains("hidden");
    const errorVisible = !document.getElementById("error-feedback").classList.contains("hidden");
    const writeVisible = !document.getElementById("write-area").classList.contains("hidden");

    if (wavesVisible) {
      if (errorVisible) renderWaveCard();
      else if (writeVisible) checkWrite();
    }
  }
});

renderLibrary();