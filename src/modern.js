const dataElement = document.querySelector('#modern-data');
if (dataElement) initializeHero(JSON.parse(dataElement.textContent));

// 先让首屏封面渲染，再自动播放视频。节省流量时由访客手动播放。
function initializeHero(content) {
  const $ = (selector) => document.querySelector(selector);
  const film = $('#hero-film');
  const poster = $('.film-poster img');
  const toggle = $('#film-toggle');
  const compact = matchMedia('(max-width: 767px)');
  const saveData = navigator.connection?.saveData;
  const scene = content.scenes[0];
  let wantsPlay = !saveData;
  let inView = true;
  let posterReady = false;
  film.defaultMuted = true;
  film.muted = true;
  film.style.objectPosition = scene.position || 'center';

  function updateControl() {
    const playing = !film.paused;
    toggle.dataset.paused = String(!playing);
    toggle.setAttribute('aria-label', `${playing ? '暂停' : '播放'}空间影像`);
  }
  async function play() {
    const source = compact.matches ? scene.mobile : scene.desktop;
    if (film.getAttribute('src') !== source) {
      film.classList.remove('is-ready');
      film.src = source;
    }
    try { await film.play(); }
    catch (error) {
      if (error.name === 'AbortError') return;
      $('#film-status').textContent = '影像未能自动播放，当前显示封面，可点击右下角按钮播放。';
      updateControl();
    }
  }
  function synchronize() {
    if (posterReady && wantsPlay && inView && !document.hidden) play();
    else film.pause();
    updateControl();
  }
  film.addEventListener('playing', () => { film.classList.add('is-ready'); $('#film-status').textContent = ''; updateControl(); });
  film.addEventListener('pause', updateControl);
  film.addEventListener('error', () => {
    film.classList.remove('is-ready');
    $('#film-status').textContent = '视频暂时无法加载，已显示静态封面。';
    updateControl();
  });
  toggle.addEventListener('click', () => {
    wantsPlay = film.paused;
    posterReady = true;
    synchronize();
  });
  compact.addEventListener('change', synchronize);
  document.addEventListener('visibilitychange', synchronize);
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; synchronize(); }, { threshold: 0 }).observe($('.film-hero'));
  poster.decode().catch(() => {}).then(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      posterReady = true;
      synchronize();
    }));
  });
}
