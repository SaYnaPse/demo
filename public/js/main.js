const state = {
  options: null,
  me: null,
  adminPage: 1,
  adminTotal: 0,
  adminLimit: 5
};

const page = document.body.dataset.page;

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options
  });

  let data = {};
  try {
    data = await response.json();
  } catch (_) {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.message || 'Ошибка запроса');
  }

  return data;
}

function showToast(message, type = 'success') {
  const toast = document.querySelector('[data-toast]');
  if (!toast) return;

  toast.textContent = message;
  toast.classList.toggle('error', type === 'error');
  toast.classList.add('show');

  setTimeout(() => toast.classList.remove('show'), 3200);
}

function serializeForm(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('ru-RU');
}

function setMinDateForDateInputs() {
  const today = new Date().toISOString().slice(0, 10);
  document.querySelectorAll('input[type="date"]').forEach(input => {
    input.min = today;
  });
}

function fillSelect(select, items, placeholder = 'Выберите значение') {
  if (!select) return;
  select.innerHTML = '';

  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = placeholder;
  select.appendChild(empty);

  items.forEach(item => {
    const option = document.createElement('option');
    option.value = item;
    option.textContent = item;
    select.appendChild(option);
  });
}

async function loadBaseData() {
  const [options, me] = await Promise.all([
    api('/api/options'),
    api('/api/me')
  ]);

  state.options = options;
  state.me = me;

  updateNavigation();
}

function updateNavigation() {
  const userLinks = document.querySelectorAll('[data-user-link]');
  const guestLinks = document.querySelectorAll('[data-guest-link]');
  const adminLinks = document.querySelectorAll('[data-admin-link]');
  const adminGuestLinks = document.querySelectorAll('[data-admin-guest-link]');
  const logoutButtons = document.querySelectorAll('[data-logout]');

  userLinks.forEach(el => el.hidden = !state.me.user);
  guestLinks.forEach(el => el.hidden = !!state.me.user || !!state.me.admin);
  adminLinks.forEach(el => el.hidden = !state.me.admin);
  adminGuestLinks.forEach(el => el.hidden = !!state.me.user || !!state.me.admin);
  logoutButtons.forEach(el => el.hidden = !state.me.user && !state.me.admin);
}

function initBurger() {
  const burger = document.querySelector('[data-burger]');
  const nav = document.querySelector('[data-nav]');
  if (!burger || !nav) return;

  burger.addEventListener('click', () => nav.classList.toggle('open'));
}

function initLogout() {
  document.querySelectorAll('[data-logout]').forEach(button => {
    button.addEventListener('click', async () => {
      try {
        await api('/api/logout', { method: 'POST' });
        window.location.href = '/index.html';
      } catch (error) {
        showToast(error.message, 'error');
      }
    });
  });
}

function initSlider() {
  const slider = document.querySelector('[data-slider]');
  if (!slider) return;

  const track = slider.querySelector('[data-slider-track]');
  const prev = slider.querySelector('[data-slider-prev]');
  const next = slider.querySelector('[data-slider-next]');
  const dots = slider.querySelector('[data-slider-dots]');
  const slides = Array.from(track.children);
  let index = 0;

  slides.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.addEventListener('click', () => setSlide(i));
    dots.appendChild(dot);
  });

  const dotButtons = Array.from(dots.children);

  function setSlide(nextIndex) {
    index = (nextIndex + slides.length) % slides.length;
    track.style.transform = `translateX(-${index * 100}%)`;
    dotButtons.forEach((dot, i) => dot.classList.toggle('active', i === index));
  }

  prev.addEventListener('click', () => setSlide(index - 1));
  next.addEventListener('click', () => setSlide(index + 1));
  setSlide(0);
  setInterval(() => setSlide(index + 1), 3000);
}

function requireUserPage() {
  if (!state.me.user) {
    window.location.href = '/login.html';
    return false;
  }
  return true;
}

function requireAdminPage() {
  if (!state.me.admin) {
    window.location.href = '/admin-login.html';
    return false;
  }
  return true;
}

function initRegister() {
  const form = document.querySelector('[data-register-form]');
  if (!form) return;

  form.addEventListener('submit', async event => {
    event.preventDefault();

    try {
      await api('/api/register', {
        method: 'POST',
        body: JSON.stringify(serializeForm(form))
      });
      showToast('Регистрация выполнена');
      setTimeout(() => window.location.href = '/cabinet.html', 600);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

function initLogin() {
  const form = document.querySelector('[data-login-form]');
  if (!form) return;

  form.addEventListener('submit', async event => {
    event.preventDefault();

    try {
      await api('/api/login', {
        method: 'POST',
        body: JSON.stringify(serializeForm(form))
      });
      showToast('Вход выполнен');
      setTimeout(() => window.location.href = '/cabinet.html', 600);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

function initAdminLogin() {
  const form = document.querySelector('[data-admin-login-form]');
  if (!form) return;

  form.addEventListener('submit', async event => {
    event.preventDefault();

    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify(serializeForm(form))
      });
      showToast('Вход администратора выполнен');
      setTimeout(() => window.location.href = '/admin.html', 600);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

function initApply() {
  if (!requireUserPage()) return;

  const form = document.querySelector('[data-application-form]');
  const courses = document.querySelector('[data-courses]');
  const payments = document.querySelector('[data-payment-methods]');

  fillSelect(courses, state.options.courses, 'Выберите курс');
  fillSelect(payments, state.options.paymentMethods, 'Выберите способ оплаты');

  form.addEventListener('submit', async event => {
    event.preventDefault();

    try {
      await api('/api/applications', {
        method: 'POST',
        body: JSON.stringify(serializeForm(form))
      });
      showToast('Заявка отправлена');
      setTimeout(() => window.location.href = '/cabinet.html', 700);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

async function initCabinet() {
  if (!requireUserPage()) return;

  await loadUserApplications();
  initReviewModal();
}

async function loadUserApplications() {
  const container = document.querySelector('[data-user-applications]');
  if (!container) return;

  try {
    const data = await api('/api/my/applications');

    if (data.applications.length === 0) {
      container.innerHTML = `
        <article class="application-card">
          <h2>Заявок пока нет</h2>
          <p class="muted">Оформите первую заявку на курс.</p>
          <a class="button" href="/apply.html">Оформить заявку</a>
        </article>
      `;
      return;
    }

    container.innerHTML = data.applications.map(item => {
      const canReview = item.status === data.doneStatus && !item.review_text;
      const badgeClass = item.status === data.doneStatus ? 'badge badge--done' : 'badge';
      return `
        <article class="application-card">
          <span class="${badgeClass}">${escapeHtml(item.status)}</span>
          <h2>${escapeHtml(item.course)}</h2>
          <div class="application-card__meta">
            <span>Дата начала: ${formatDate(item.start_date)}</span>
            <span>Оплата: ${escapeHtml(item.payment_method)}</span>
            <span>Создана: ${formatDate(item.created_at)}</span>
            ${item.admin_comment ? `<span>Комментарий администратора: ${escapeHtml(item.admin_comment)}</span>` : ''}
          </div>
          ${item.review_text ? `
            <div class="review-box">
              <strong>Ваш отзыв: ${item.rating}/5</strong>
              <p>${escapeHtml(item.review_text)}</p>
            </div>
          ` : ''}
          ${canReview ? `<button class="button" data-open-review="${item.id}" type="button">Оставить отзыв</button>` : ''}
        </article>
      `;
    }).join('');

    document.querySelectorAll('[data-open-review]').forEach(button => {
      button.addEventListener('click', () => openReviewModal(button.dataset.openReview));
    });
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function initReviewModal() {
  const modal = document.querySelector('[data-review-modal]');
  const form = document.querySelector('[data-review-form]');
  const close = document.querySelector('[data-close-review]');
  if (!modal || !form || !close) return;

  close.addEventListener('click', () => modal.close());

  form.addEventListener('submit', async event => {
    event.preventDefault();

    try {
      await api('/api/reviews', {
        method: 'POST',
        body: JSON.stringify(serializeForm(form))
      });
      modal.close();
      showToast('Отзыв сохранен');
      await loadUserApplications();
    } catch (error) {
      showToast(error.message, 'error');
    }
  });
}

function openReviewModal(applicationId) {
  const modal = document.querySelector('[data-review-modal]');
  const form = document.querySelector('[data-review-form]');
  form.applicationId.value = applicationId;
  form.text.value = '';
  form.rating.value = '5';
  modal.showModal();
}

async function initAdmin() {
  if (!requireAdminPage()) return;

  const filter = document.querySelector('[data-admin-filter]');
  const sort = document.querySelector('[data-admin-sort]');
  const refresh = document.querySelector('[data-admin-refresh]');
  const prev = document.querySelector('[data-page-prev]');
  const next = document.querySelector('[data-page-next]');

  fillSelect(filter, Object.values(state.options.statuses), 'Все статусы');

  filter.addEventListener('change', () => {
    state.adminPage = 1;
    loadAdminApplications();
  });

  sort.addEventListener('change', () => {
    state.adminPage = 1;
    loadAdminApplications();
  });

  refresh.addEventListener('click', loadAdminApplications);

  prev.addEventListener('click', () => {
    if (state.adminPage > 1) {
      state.adminPage -= 1;
      loadAdminApplications();
    }
  });

  next.addEventListener('click', () => {
    const maxPage = Math.max(Math.ceil(state.adminTotal / state.adminLimit), 1);
    if (state.adminPage < maxPage) {
      state.adminPage += 1;
      loadAdminApplications();
    }
  });

  await loadAdminApplications();
}

async function loadAdminApplications() {
  const container = document.querySelector('[data-admin-applications]');
  const filter = document.querySelector('[data-admin-filter]');
  const sort = document.querySelector('[data-admin-sort]');
  const pageInfo = document.querySelector('[data-page-info]');
  const prev = document.querySelector('[data-page-prev]');
  const next = document.querySelector('[data-page-next]');

  try {
    const params = new URLSearchParams({
      page: state.adminPage,
      limit: state.adminLimit,
      sort: sort.value || 'created_desc'
    });

    if (filter.value) params.set('status', filter.value);

    const data = await api(`/api/admin/applications?${params.toString()}`);
    state.adminTotal = data.total;

    const maxPage = Math.max(Math.ceil(data.total / data.limit), 1);
    pageInfo.textContent = `Страница ${data.page} из ${maxPage}. Всего заявок: ${data.total}`;
    prev.disabled = data.page <= 1;
    next.disabled = data.page >= maxPage;

    if (data.applications.length === 0) {
      container.innerHTML = `
        <article class="application-card">
          <h2>Заявки не найдены</h2>
          <p class="muted">Попробуйте изменить фильтр.</p>
        </article>
      `;
      return;
    }

    container.innerHTML = data.applications.map(item => `
      <article class="application-card">
        <span class="badge">${escapeHtml(item.status)}</span>
        <h2>Заявка №${item.id}</h2>
        <div class="application-card__meta">
          <span>Пользователь: ${escapeHtml(item.full_name)}</span>
          <span>Логин: ${escapeHtml(item.login)}</span>
          <span>Телефон: ${escapeHtml(item.phone)}</span>
          <span>E-mail: ${escapeHtml(item.email)}</span>
          <span>Курс: ${escapeHtml(item.course)}</span>
          <span>Дата начала: ${formatDate(item.start_date)}</span>
          <span>Оплата: ${escapeHtml(item.payment_method)}</span>
          <span>Создана: ${formatDate(item.created_at)}</span>
        </div>
        <form class="form" data-admin-update-form data-id="${item.id}">
          <label>
            <span>Статус</span>
            <select name="status">
              ${data.statuses.map(status => `<option value="${escapeAttr(status)}" ${status === item.status ? 'selected' : ''}>${escapeHtml(status)}</option>`).join('')}
            </select>
          </label>
          <label>
            <span>Комментарий</span>
            <textarea name="adminComment" placeholder="Комментарий для пользователя">${escapeHtml(item.admin_comment || '')}</textarea>
          </label>
          <button class="button" type="submit">Сохранить</button>
        </form>
      </article>
    `).join('');

    document.querySelectorAll('[data-admin-update-form]').forEach(form => {
      form.addEventListener('submit', async event => {
        event.preventDefault();
        await updateAdminApplication(form);
      });
    });
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function updateAdminApplication(form) {
  try {
    await api(`/api/admin/applications/${form.dataset.id}`, {
      method: 'PATCH',
      body: JSON.stringify(serializeForm(form))
    });
    showToast('Заявка обновлена');
    await loadAdminApplications();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, '&#096;');
}

async function init() {
  try {
    initBurger();
    setMinDateForDateInputs();
    await loadBaseData();
    initLogout();
    initSlider();

    if (page === 'register') initRegister();
    if (page === 'login') initLogin();
    if (page === 'admin-login') initAdminLogin();
    if (page === 'apply') initApply();
    if (page === 'cabinet') await initCabinet();
    if (page === 'admin') await initAdmin();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

init();
