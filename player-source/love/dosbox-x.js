const statusLine = document.getElementById('status');
const started = performance.now();
const mode = new URLSearchParams(location.search).get('mode');
const koreanBuild = mode === null || mode === 'system95' || mode === 'korean';

function report(stage) {
  const elapsed = ((performance.now() - started) / 1000).toFixed(1);
  statusLine.textContent = 'DOSBox-X · ' + stage + ' (' + elapsed + '초)';
  console.info(statusLine.textContent);
}

async function launch() {
  if (typeof Dos !== 'function') throw new Error('js-dos 스크립트를 불러오지 못했습니다.');
  const options = {
    backend: 'dosboxX',
    pathPrefix: new URL('runtime/', location.href).href,
    backendLocked: true,
    autoStart: true,
    autoSave: false,
    mouseCapture: false,
    renderBackend: 'canvas',
    onEvent: (event, command) => {
      report(event);
      if (event === 'ci-ready' && koreanBuild) {
        setupStateButtons(command).catch(error => {
          document.getElementById('state-status').textContent = '상태 저장소를 열 수 없습니다.';
          console.error(error);
        });
      }
    }
  };

  if (koreanBuild) {
    options.url = new URL('love-system95-kr2.jsdos', location.href).href;
  } else if (mode === 'english') {
    options.url = new URL('love-system95-compat.jsdos', location.href).href;
  } else if (mode === 'bundle') {
    options.url = new URL('love-win95.jsdos', location.href).href;
  } else if (mode === 'probe') {
    options.dosboxConf = '[autoexec]\necho DOSBOX-X PROBE OK\n';
  } else {
    const response = await fetch('love.img');
    if (!response.ok) throw new Error('게임 디스크 HTTP ' + response.status);
    options.initFs = [{path: 'love.img', contents: new Uint8Array(await response.arrayBuffer())}];
    report('러브 디스크 로딩 완료');
    options.dosboxConf = `
[sdl]
autolock=false
mouse_emulation=integration
[dosbox]
machine=svga_s3
memsize=64
[dos]
ver=7.1
hard drive data rate limit=0
[cpu]
cputype=pentium_mmx
core=auto
integration device=true
[sblaster]
sbtype=sb16vibra
[ide, primary]
int13fakeio=true
int13fakev86io=true
[autoexec]
imgmount 2 sockdrive wss://sockdrive.js-dos.com:8001 system win95-v1
imgmount 3 love.img -t hdd -fs none -size 512,32,2,800
boot c:
`;
  }
  report('실행 요청');
  const player = Dos(document.getElementById('dos'), options);
  function releaseMouse() {
    player.setMouseCapture(false);
    if (document.pointerLockElement) document.exitPointerLock();
  }
  window.releaseLoveMouse = releaseMouse;
  window.addEventListener('blur', releaseMouse);
  const monitor = setInterval(() => {
    const state = player.editor.state();
    if (state.error) {
      clearInterval(monitor);
      report(state.step + ' · ' + state.error);
    } else if (state.ready) {
      clearInterval(monitor);
      report('에뮬레이터 준비 완료');
    }
  }, 500);
}

async function setupStateButtons(command) {
  const save = document.getElementById('save-state');
  const load = document.getElementById('load-state');
  const message = document.getElementById('state-status');
  const storage = await navigator.storage.getDirectory();
  const filename = 'love-win95kr2-dosboxx-8-5-4.sav';
  // DOSBox-X slot 1 is outside js-dos's /home/web_user file listing.
  const slot = '../../save/1.sav';
  let hasState;
  try {
    const existing = await storage.getFileHandle(filename);
    hasState = (await existing.getFile()).size > 0;
  } catch (error) {
    if (error.name !== 'NotFoundError') throw error;
    hasState = false;
  }

  function enableButtons() {
    save.disabled = false;
    load.disabled = !hasState;
  }

  async function run(operation) {
    save.disabled = true;
    load.disabled = true;
    try {
      await operation();
    } catch (error) {
      message.textContent = '상태 작업에 실패했습니다. 기존에 저장된 상태는 유지됩니다.';
      console.error(error);
    } finally {
      enableButtons();
    }
  }

  function trigger(event) {
    command.sendBackendEvent({type: 'wc-trigger-event', event});
  }

  save.addEventListener('click', () => run(async () => {
    message.textContent = '상태 저장 중…';
    await command.fsWriteFile(slot, new Uint8Array(0));
    trigger('hand_savestate');
    let bytes;
    for (let attempt = 0; attempt < 30; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 200));
      const candidate = await command.fsReadFile(slot);
      // A ZIP end record indicates that DOSBox-X has closed the save archive.
      const end = candidate.length - 22;
      if (candidate[0] === 0x50 && candidate[1] === 0x4b &&
          candidate[end] === 0x50 && candidate[end + 1] === 0x4b &&
          candidate[end + 2] === 5 && candidate[end + 3] === 6) {
        bytes = candidate;
        break;
      }
    }
    if (!bytes) throw new Error('DOSBox-X did not finish writing the savestate.');
    const handle = await storage.getFileHandle(filename, {create: true});
    const writer = await handle.createWritable();
    await writer.write(bytes);
    await writer.close();
    hasState = true;
    message.textContent = '이 브라우저에 상태를 저장했습니다.';
  }));

  load.addEventListener('click', () => run(async () => {
    const handle = await storage.getFileHandle(filename);
    const bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer());
    await command.fsWriteFile(slot, bytes);
    trigger('hand_loadstate');
    message.textContent = '상태 불러오기를 요청했습니다.';
  }));

  save.hidden = false;
  load.hidden = false;
  enableButtons();
}

launch().catch(error => report(error.message));


