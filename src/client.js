const $ = (selector, root = document) => root?.querySelector(selector) ?? null;
const $$ = (selector, root = document) => [...(root?.querySelectorAll(selector) ?? [])];

// 移动导航不接管页面滚动，保留浏览器原生锚点与键盘行为。
const menuButton = $('.menu-toggle');
const mobileMenu = $('#mobile-menu');
function closeMenu() {
  if (!mobileMenu) return;
  mobileMenu.hidden = true;
  menuButton.setAttribute('aria-expanded', 'false');
}
menuButton?.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!expanded));
  mobileMenu.hidden = expanded;
});
$$('a, button', mobileMenu).forEach((link) => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });
matchMedia('(min-width: 768px)').addEventListener('change', closeMenu);

$$('[data-project-collection]').forEach((collection) => {
  const buttons = $$('[data-filter]', collection);
  const projects = $$('.project-card', collection);
  function filter(value, updateUrl = true) {
    let count = 0;
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.filter === value)));
    projects.forEach((project) => {
      const visible = value === 'all' || project.dataset.categories.split('|').includes(value);
      project.hidden = !visible;
      if (visible) count++;
    });
    $('[data-filter-empty]', collection).hidden = count !== 0;
    $('[data-filter-status]', collection).textContent = `显示 ${count} 个${value === 'all' ? '' : value}提案`;
    if (updateUrl) {
      const url = new URL(location.href);
      if (value === 'all') url.searchParams.delete('direction');
      else url.searchParams.set('direction', value);
      history.replaceState(null, '', url);
    }
  }
  buttons.forEach((button) => button.addEventListener('click', () => filter(button.dataset.filter)));
  const initial = new URL(location.href).searchParams.get('direction');
  if (buttons.some((button) => button.dataset.filter === initial)) filter(initial, false);
});

const contactDialog = $('#contact-dialog');
const dialogIntro = $('#dialog-intro', contactDialog);
const briefForm = $('#brief-form', contactDialog);
const briefSuccess = $('#brief-success', contactDialog);
const briefSummary = $('#brief-summary', contactDialog);
const briefSubmit = $('#brief-submit', contactDialog);
const formBanner = $('#form-error-banner', contactDialog);
const feedback = $('.feedback', contactDialog);
const customSelects = $$('[data-select]', contactDialog);
let submittedOnce = false;
let pendingSubmission;

function clearFieldError(field) {
  if (!field) return;
  field.classList.remove('is-invalid', 'is-shaking');
  const defaultPlaceholder = field.dataset.placeholder;
  const textControl = $('input:not([type="hidden"]), textarea', field);
  if (textControl && defaultPlaceholder) textControl.placeholder = defaultPlaceholder;
  const selectVal = $('[data-select-value]', field);
  const hiddenInput = $('input[type="hidden"]', field);
  if (selectVal && hiddenInput && !hiddenInput.value && defaultPlaceholder) selectVal.textContent = defaultPlaceholder;
  const err = $('.field-error', field);
  if (err) { err.textContent = ''; err.hidden = true; }
}

function setFieldError(field, message, { empty = false, shake = false } = {}) {
  field.classList.add('is-invalid');
  if (shake) {
    field.classList.remove('is-shaking');
    void field.offsetWidth;
    field.classList.add('is-shaking');
  }
  const textControl = $('input:not([type="hidden"]), textarea', field);
  const selectVal = $('[data-select-value]', field);
  const err = $('.field-error', field);
  if (empty) {
    if (textControl) textControl.placeholder = message;
    if (selectVal) selectVal.textContent = message;
    if (err) { err.textContent = ''; err.hidden = true; }
  } else if (err) {
    err.textContent = message;
    err.hidden = false;
  }
}

function validateField(field, { shake = false } = {}) {
  const name = field.dataset.field;
  if (!name || field.dataset.required !== 'true') return true;
  const control = $('input, textarea', field);
  const raw = String(control?.value || '').trim();
  if (!raw) {
    setFieldError(field, field.dataset.errorEmpty || '请完善此项内容', { empty: true, shake });
    return false;
  }
  if (name === 'customerContact') {
    const compact = raw.replace(/[\s-]/g, '');
    if (/^\+?\d+$/.test(compact)) {
      if (!/^(?:\+?86)?1[3-9]\d{9}$/.test(compact)) {
        setFieldError(field, '请输入正确的 11 位手机号，或直接填写微信号', { shake });
        return false;
      }
    } else if (raw.length < 4 || /^[^a-zA-Z0-9\u4e00-\u9fa5]+$/.test(raw)) {
      setFieldError(field, '请填写有效的微信号或 11 位手机号', { shake });
      return false;
    }
  } else if (name === 'location') {
    if (raw.length < 2 || /^(.)\1+$/.test(raw)) {
      setFieldError(field, '请填写具体的城市、区域或小区名称', { shake });
      return false;
    }
  } else if (name === 'needs') {
    if (raw.length < 5 || /^(.)\1+$/.test(raw)) {
      setFieldError(field, '请至少用 5 个字简单描述你想解决的空间问题', { shake });
      return false;
    }
  }
  clearFieldError(field);
  return true;
}

function closeAllSelects(except = null) {
  customSelects.forEach((box) => {
    if (box === except) return;
    $('.select-popover', box).hidden = true;
    $('.select-popover', box).classList.remove('is-above');
    $('.select-trigger', box).setAttribute('aria-expanded', 'false');
  });
}

customSelects.forEach((box) => {
  const field = box.closest('.field');
  const input = $('input[type="hidden"]', box);
  const trigger = $('.select-trigger', box);
  const valueLabel = $('[data-select-value]', box);
  const popover = $('.select-popover', box);
  const options = $$('.select-option', box);

  function openSelect() {
    closeAllSelects(box);
    const triggerRect = trigger.getBoundingClientRect();
    const containerRect = contactDialog?.getBoundingClientRect() || { top: 0, bottom: window.innerHeight };
    const spaceBelow = containerRect.bottom - triggerRect.bottom;
    const spaceAbove = triggerRect.top - containerRect.top;
    popover.classList.toggle('is-above', spaceBelow < 220 && spaceAbove > spaceBelow);
    popover.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const selected = options.find((opt) => opt.getAttribute('aria-selected') === 'true') || options[0];
    selected?.focus({ preventScroll: true });
  }

  function selectOption(option) {
    const val = option.dataset.value || '';
    input.value = val;
    valueLabel.textContent = $('span', option).textContent;
    valueLabel.classList.toggle('is-placeholder', !val);
    options.forEach((opt) => opt.setAttribute('aria-selected', String(opt === option)));
    if (val) clearFieldError(field);
    else if (submittedOnce) validateField(field);
    closeAllSelects();
    trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener('click', () => {
    if (popover.hidden) openSelect();
    else closeAllSelects();
  });

  trigger.addEventListener('keydown', (event) => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key) && popover.hidden) {
      event.preventDefault();
      openSelect();
    }
  });

  options.forEach((option, index) => {
    option.addEventListener('click', () => selectOption(option));
    option.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') { event.preventDefault(); options[(index + 1) % options.length].focus(); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); options[(index - 1 + options.length) % options.length].focus(); }
      else if (event.key === 'Home') { event.preventDefault(); options[0].focus(); }
      else if (event.key === 'End') { event.preventDefault(); options[options.length - 1].focus(); }
      else if (event.key === 'Tab') closeAllSelects();
    });
  });
});

$$('.field', briefForm).forEach((field) => {
  const textControl = $('input:not([type="hidden"]), textarea', field);
  if (!textControl) return;
  textControl.addEventListener('input', () => {
    if (field.classList.contains('is-invalid')) clearFieldError(field);
  });
  textControl.addEventListener('blur', () => {
    if (submittedOnce || textControl.value.trim()) validateField(field);
  });
});

function resetDialogView() {
  closeAllSelects();
  submittedOnce = false;
  if (formBanner) { formBanner.textContent = ''; formBanner.hidden = true; }
  if (feedback) { feedback.textContent = ''; feedback.hidden = true; }
  if (briefSuccess && !briefSuccess.hidden) {
    briefForm.reset();
    customSelects.forEach((box) => {
      const options = $$('.select-option', box);
      const initial = options[0];
      if (initial) {
        $('input[type="hidden"]', box).value = initial.dataset.value || '';
        const valueLabel = $('[data-select-value]', box);
        valueLabel.textContent = $('span', initial).textContent;
        valueLabel.classList.toggle('is-placeholder', !initial.dataset.value);
        options.forEach((opt) => opt.setAttribute('aria-selected', String(opt === initial)));
      }
    });
    briefSuccess.hidden = true;
    briefForm.hidden = false;
    if (dialogIntro) dialogIntro.hidden = false;
  }
  $$('.field', briefForm).forEach(clearFieldError);
}

contactDialog?.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('[data-select]')) closeAllSelects();
});
contactDialog?.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && customSelects.some((box) => !$('.select-popover', box).hidden)) {
    event.preventDefault();
    event.stopPropagation();
    const activeTrigger = customSelects.map((box) => ({ box, open: !$('.select-popover', box).hidden })).find((x) => x.open)?.box;
    closeAllSelects();
    $('.select-trigger', activeTrigger)?.focus({ preventScroll: true });
  }
});
contactDialog?.addEventListener('cancel', (event) => {
  if (customSelects.some((box) => !$('.select-popover', box).hidden)) {
    event.preventDefault();
    closeAllSelects();
  }
});
contactDialog?.addEventListener('close', resetDialogView);

$$('[data-contact-open]').forEach((button) => button.addEventListener('click', () => {
  closeMenu();
  resetDialogView();
  contactDialog.showModal();
}));
$$('[data-dialog-close]', contactDialog).forEach((button) => button.addEventListener('click', () => contactDialog.close()));

function closeOnBackdrop(dialog) {
  let startedOutside = false;
  const isBackdrop = (event) => {
    if (event.target !== dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  };
  dialog?.addEventListener('pointerdown', (event) => { startedOutside = isBackdrop(event); });
  dialog?.addEventListener('click', (event) => { if (startedOutside && isBackdrop(event)) dialog.close(); });
}
closeOnBackdrop(contactDialog);

briefForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const endpoint = briefForm.dataset.endpoint;
  if (!endpoint || briefSubmit.disabled) return;
  submittedOnce = true;
  if (formBanner) { formBanner.textContent = ''; formBanner.hidden = true; }
  const requiredFields = $$('.field[data-required="true"]', briefForm);
  let firstInvalid = null;
  for (const field of requiredFields) {
    const valid = validateField(field, { shake: true });
    if (!valid && !firstInvalid) firstInvalid = field;
  }
  if (firstInvalid) {
    const focusTarget = $('input:not([type="hidden"]), textarea, .select-trigger', firstInvalid);
    const headingHeight = $('.dialog-heading', contactDialog)?.getBoundingClientRect().height || 56;
    const fieldRect = firstInvalid.getBoundingClientRect();
    const dialogRect = contactDialog.getBoundingClientRect();
    if (fieldRect.top < dialogRect.top + headingHeight + 12) {
      contactDialog.scrollTop += fieldRect.top - (dialogRect.top + headingHeight + 16);
    }
    focusTarget?.focus({ preventScroll: true });
    return;
  }

  const data = new FormData(briefForm);
  const payload = {
    contact: String(data.get('customerContact') || '').trim(),
    location: String(data.get('location') || '').trim(),
    space: String(data.get('space') || '').trim(),
    stage: String(data.get('stage') || '').trim(),
    needs: String(data.get('needs') || '').trim(),
    budget: String(data.get('budget') || '').trim(),
    page: window.location.pathname
  };

  briefSubmit.disabled = true;
  briefSubmit.textContent = '提交中...';
  try {
    const fingerprint = JSON.stringify(payload);
    if (pendingSubmission?.fingerprint !== fingerprint) {
      pendingSubmission = { fingerprint, id: crypto.randomUUID() };
    }
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...payload, submissionId: pendingSubmission.id }),
      signal: AbortSignal.timeout(15000)
    });
    const result = await response.json();
    if (response.status === 409 && result?.code === 'duplicate_submission') {
      throw new Error('duplicate_submission');
    }
    if (!response.ok || result?.ok !== true) throw new Error('submit_failed');
    pendingSubmission = undefined;
    const rows = [
      ['联系方式', payload.contact],
      ['空间信息', `${payload.location} · ${payload.space}${payload.stage ? `（${payload.stage}）` : ''}`],
      ['核心需求', payload.needs]
    ];
    if (payload.budget) rows.push(['补充说明', payload.budget]);
    briefSummary.replaceChildren(...rows.map(([label, value]) => {
      const wrap = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = label;
      dd.textContent = value;
      wrap.append(dt, dd);
      return wrap;
    }));
    if (dialogIntro) dialogIntro.hidden = true;
    briefForm.hidden = true;
    briefSuccess.hidden = false;
    contactDialog.scrollTop = 0;
  } catch (error) {
    if (formBanner) {
      formBanner.textContent = error?.message === 'duplicate_submission'
        ? '这条需求已经尝试提交过，请勿重复填写。'
        : '暂时无法确认提交结果，请稍后重试。';
      formBanner.hidden = false;
    }
  } finally {
    briefSubmit.disabled = false;
    briefSubmit.textContent = '提交需求';
  }
});

async function copyText(value, success) {
  try {
    await navigator.clipboard.writeText(value);
    if (feedback) { feedback.textContent = success; feedback.hidden = false; }
  } catch {
    if (feedback) { feedback.textContent = `自动复制未成功，请手动复制：${value}`; feedback.hidden = false; }
  }
}
$('[data-copy-wechat]')?.addEventListener('click', (event) => copyText(event.currentTarget.dataset.copyWechat, '微信号已复制，请打开微信搜索添加。'));

const lightbox = $('.lightbox');
if (lightbox) {
  $$('[data-lightbox]').forEach((button) => button.addEventListener('click', () => {
    const image = $('img', lightbox);
    image.src = button.dataset.lightbox;
    image.alt = button.dataset.lightboxAlt;
    $('p', lightbox).textContent = button.dataset.lightboxAlt;
    lightbox.showModal();
  }));
  $('[data-lightbox-close]', lightbox).addEventListener('click', () => lightbox.close());
  closeOnBackdrop(lightbox);
}

// 本地素材优先；出现图片错误时给出文字提示，避免只留下破图。
$$('img').filter((image) => image.getAttribute('src') && !image.closest('.lightbox')).forEach((image) => {
  function showImageError() {
    if (image.nextElementSibling?.classList.contains('image-error')) return;
    const message = document.createElement('span');
    message.className = 'image-error';
    message.textContent = '图片暂时无法加载，请稍后刷新。';
    image.insertAdjacentElement('afterend', message);
  }
  image.addEventListener('error', showImageError);
  if (image.complete && image.naturalWidth === 0) showImageError();
});
