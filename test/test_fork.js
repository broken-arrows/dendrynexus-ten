const assert = require('node:assert/strict');
const { DendryEngine, NullUserInterface, convertJSONToGame } = require('../lib/engine');
const { compileGame, convertGameToJSON } = require('../lib/parsers/compiler');
const { createSaveStore } = require('../lib/persistence');

it('compiles conditional art and restores the displayed portrait from a save', async () => {
  const files = [
    { name: 'info.dry', contents: 'title: Fixture\nauthor: Tests\n' },
    { name: 'root.scene.dry', contents: 'title: Start\non-arrival: leader = 1\nface-image: first.jpg if leader; fallback.jpg\n\nHello.\n\n- @root\n' }
  ];
  const compiled = await new Promise((resolve, reject) => compileGame(files, (err, game) => err ? reject(err) : resolve(game)));
  const json = await new Promise((resolve, reject) => convertGameToJSON(compiled, 0, (err, result) => err ? reject(err) : resolve(result)));
  const game = await new Promise((resolve, reject) => convertJSONToGame(json, (err, result) => err ? reject(err) : resolve(result)));
  const ui = new NullUserInterface();
  let face;
  ui.displayContent = (_, image) => { face = image; };
  const engine = new DendryEngine(ui, game);
  engine.setGameLib({});
  engine.beginGame();
  assert.equal(face, 'first.jpg');
  const state = JSON.parse(JSON.stringify(engine.getExportableState()));
  state.qualities.leader = 0;
  engine.setState(state);
  assert.equal(face, 'first.jpg');
});

it('suppresses empty deck and zero-capacity hand displays and supports headless achievements', () => {
  const game = { scenes: {
    root: { id: 'root', isHand: true, maxCards: 0, options: [{ id: '@pin' }] },
    pin: { id: 'pin', title: 'Action', isPinnedCard: true }
  }};
  const ui = new NullUserInterface();
  ui.displayDecks = ui.displayHand = () => assert.fail('unexpected display');
  let pinned;
  ui.displayPinnedCards = cards => { pinned = cards; };
  const engine = new DendryEngine(ui, game);
  engine.setGameLib({});
  engine.beginGame();
  assert.equal(pinned[0].id, 'pin');
  engine.achieve('example');
  assert.equal(engine.state.qualities.achievement_example, 1);
});

it('round-trips browser audio, rotates autosaves, and reads a v1 save without audio metadata', () => {
  const previous = {};
  for (const key of ['window', 'jQuery', 'Audio']) previous[key] = Object.getOwnPropertyDescriptor(global, key);
  try {
    const saves = [], loads = [];
    global.window = { alert() {}, onSave(...args) { saves.push(args); }, onLoad(...args) { loads.push(args); } };
    global.jQuery = () => ({ stop() {} });
    global.Audio = class { constructor(src) { this.src = src; } play() {} pause() {} };
    const BrowserUI = require('../lib/ui/browser');
    const ui = Object.create(BrowserUI.prototype);
    const storage = new Map();
    ui.saveStore = createSaveStore({ ifid: 'test', gameVersion: '1.0', storage: {
      getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v)
    }});
    ui.dendryEngine = {
      state: { sceneId: 'root' },
      getExportableState() { return this.state; },
      setState(state) { this.state = state; }
    };
    ui.hideSaveSlots = ui.populateSaveSlots = () => {};
    ui.volume = 0.4;
    ui.currentAudioURL = 'one.ogg';
    ui.audioQueue = ['two.ogg'];
    ui.audioPlaylist = ['one.ogg'];
    ui.saveSlot(0);
    ui.autosave();
    ui.autosave();
    assert.deepEqual(saves.map(args => args[1]), [0, 'a0', 'a1', 'a0']);
    assert.equal(JSON.parse(saves[0][2]).currentAudioURL, 'one.ogg');
    ui.currentAudioURL = '';
    ui.loadSlot(0);
    assert.equal(ui.currentAudio.src, 'one.ogg');
    assert.equal(ui.currentAudio.volume, 0.4);
    ui.currentAudio.onended();
    assert.equal(ui.currentAudioURL, 'two.ogg');
    ui.saveStore.write('manual-2', { sceneId: 'old' });
    ui.loadSlot(1);
    assert.equal(ui.dendryEngine.state.sceneId, 'old');
    assert.equal(loads.length, 2);
  } finally {
    for (const [key, desc] of Object.entries(previous)) {
      if (desc) Object.defineProperty(global, key, desc);
      else delete global[key];
    }
  }
});

it('restores uniquely matching artwork when a saved image extension has changed', () => {
  const game = { scenes: {
    root: { id: 'root', content: ['Start'], faceImage: 'img/leader.webp', options: [{ id: '@next' }] },
    next: { id: 'next', title: 'Continue', faceImage: 'img/other.png', cardImage: 'img/other.webp' }
  }};
  const ui = new NullUserInterface();
  let portrait;
  ui.displayContent = (_, image) => { portrait = image; };
  const engine = new DendryEngine(ui, game);
  engine.beginGame();
  const saved = JSON.parse(JSON.stringify(engine.getExportableState()));
  saved.currentContentFaceImage.image = 'img/leader.jpg';
  Object.assign(saved.qualities, {
    portrait: 'img/leader.jpg', ambiguous: 'img/other.jpg', unknown: 'img/missing.jpg', current: 'img/other.png'
  });
  engine.setState(saved);
  assert.equal(portrait, 'img/leader.webp');
  assert.equal(engine.state.qualities.portrait, portrait);
  assert.equal(engine.state.qualities.ambiguous, 'img/other.jpg');
  assert.equal(engine.state.qualities.unknown, 'img/missing.jpg');
  assert.equal(engine.state.qualities.current, 'img/other.png');
});
