const dataElement = document.querySelector('#modern-data');
if (dataElement) initializeHero(JSON.parse(dataElement.textContent));

// 首屏静缓微动影像默认自动播放（仅在开启「节省流量」时保持静态封面），右下角随时可手动暂停。
function initializeHero(content) {
  const $ = (selector) => document.querySelector(selector);
  const film = $('#hero-film');
  const toggle = $('#film-toggle');
  const compact = matchMedia('(max-width: 767px)');
  const saveData = navigator.connection?.saveData;
  const scene = content.scenes[0];
  let wantsPlay = !saveData;
  let inView = true;

  function updateControl() {
    const playing = !film.paused;
    toggle.dataset.paused = String(!playing);
    toggle.setAttribute('aria-label', `${playing ? '暂停' : '播放'}空间影像`);
  }
  async function play() {
    try { await film.play(); }
    catch (error) {
      if (error.name === 'AbortError') return;
      $('#film-status').textContent = '影像未能自动播放，当前显示封面，可点击右下角按钮播放。';
      updateControl();
    }
  }
  function synchronize() {
    if (wantsPlay && inView && !document.hidden) play();
    else film.pause();
    updateControl();
  }
  function loadSource() {
    const source = compact.matches ? scene.mobile : scene.desktop;
    film.defaultMuted = true;
    film.muted = true;
    if (film.getAttribute('src') !== source) { film.src = source; film.load(); }
    film.style.objectPosition = scene.position || 'center';
    synchronize();
  }
  film.addEventListener('playing', () => { film.classList.add('is-ready'); $('#film-status').textContent = ''; updateControl(); });
  film.addEventListener('pause', updateControl);
  film.addEventListener('error', () => {
    film.classList.remove('is-ready');
    $('#film-status').textContent = '视频暂时无法加载，已显示静态封面。';
    updateControl();
  });
  toggle.addEventListener('click', () => { wantsPlay = film.paused; synchronize(); });
  compact.addEventListener('change', loadSource);
  document.addEventListener('visibilitychange', synchronize);
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; synchronize(); }, { threshold: 0 }).observe($('.film-hero'));
  loadSource();
}
