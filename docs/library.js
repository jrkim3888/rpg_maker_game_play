const get = id => document.getElementById(id);
let activeFrame;
function releaseLoveMouse() {
  activeFrame?.contentWindow.releaseLoveMouse?.();
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeGame() {
  if (activeFrame && !get('release-mouse').hidden) releaseLoveMouse();
  activeFrame?.remove();
  activeFrame = undefined;
  get('player').hidden = true;
  get('turbo').hidden = true;
  get('turbo').disabled = true;
  get('feedback').textContent = '';
}

function launch(title, path, dragonBall) {
  closeGame();
  const frame = document.createElement('iframe');
  frame.src = path;
  frame.title = title + ' 플레이 화면';
  frame.allow = 'fullscreen; autoplay';
  activeFrame = frame;
  get('current').textContent = title;
  get('player').hidden = false;
  get('turbo').hidden = !dragonBall;
  get('keys').hidden = !dragonBall;
  get('love-keys').hidden = dragonBall;
  get('release-mouse').hidden = dragonBall;
  updateTurbo(null);
  get('screen').append(frame);
  get('player').scrollIntoView({block: 'start'});
}

function registerGame(id, title, path, dragonBall) {
  if (!path) return;
  const url = new URL(path, location.href);
  if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol)) return;
  const button = get(id);
  button.disabled = false;
  button.textContent = '게임 실행';
  button.addEventListener('click', () => launch(title, url.href, dragonBall));
}

registerGame('featured', '드래곤볼 Z RPG · 속도 개선판', window.gamePlayers.dragonBall, true);
registerGame('love', '러브: 금지된 사랑', window.gamePlayers.love, false);
get('release-mouse').addEventListener('click', () => {
  releaseLoveMouse();
  get('release-mouse').focus();
});
get('close').addEventListener('click', closeGame);
get('fullscreen').addEventListener('click', async () => {
  try { await get('screen').requestFullscreen(); }
  catch { get('feedback').textContent = '이 브라우저에서는 전체 화면을 열 수 없습니다.'; }
});

function updateTurbo(state) {
  const button = get('turbo');
  button.disabled = state === null || state === 'locked';
  button.textContent = state === null ? '터보 준비 중' : state === 'locked' ? '터보 사용 불가' : state === 'on' ? '터보 켜짐' : '터보 꺼짐';
  button.setAttribute('aria-pressed', String(state === 'on'));
}
window.setLibraryTurboState = (frame, state) => {
  if (frame === activeFrame?.contentWindow && !get('turbo').hidden) updateTurbo(state);
};
get('turbo').addEventListener('click', () => {
  activeFrame?.contentWindow.requestGameTurbo?.();
  activeFrame?.focus();
});
