/* IM 后台公共逻辑：侧栏、顶栏、抽屉、Toast、确认框 */

const IM_NAV = [
  {
    key: 'bot',
    label: '系统管理',
    icon: 'bot',
    children: [
      { key: 'bots', label: '令牌集成', href: 'index.html' }
    ]
  },
  {
    key: 'takeover',
    label: 'Bot管理',
    icon: 'git-branch',
    children: [
      { key: 'scenes', label: '来源管理', href: 'scenes.html' },
      { key: 'strategies', label: '策略管理', href: 'strategies.html' },
      { key: 'flows', label: '对话流', href: 'flows.html' },
      { key: 'msconfig', label: 'IM Bot 配置', href: 'messenger-config.html', scope: ['10、20', '原「Messenger Bot 配置」改名为「IM Bot 配置」，合并 Messenger / WhatsApp；权限节点同步改名'] }
    ]
  },
  /* 无 children、带 href 的一级菜单：点击直接打开页面（《IM 渠道订阅管理》6.1.2） */
  { key: 'users', label: 'IM用户管理', icon: 'users', href: 'users.html' }
];

const FLOW_NAV_KEYS = ['flows', 'flow-editor'];

/* ---- 本期功能标注（《im bot 用户分层承接 — WhatsApp》）：给开发看的「本期新增 / 调整」标记 ----
   scopeMark(reqNo, tip) 返回徽标 HTML；徽标文字由 CSS 伪元素生成（不进入 innerText，不影响表头 / 选项文本）。
   开关存 localStorage，默认开；开关只切 <html> 的 class，不需要重渲染。 */
const SCOPE_KEY = 'im-scope-marks';
const SCOPE_LEGEND = '橙色标记：「换绑 N」对应《IM Bot 账号换绑与 Viber 键盘配置》第五章需求序号；纯数字对应《im bot 用户分层承接 — WhatsApp》';
function scopeOn() { try { return localStorage.getItem(SCOPE_KEY) !== '0'; } catch (_) { return true; } }
function applyScope(on) {
  document.documentElement.classList.toggle('scope-on', !!on);
  const t = document.getElementById('scope-toggle');
  if (t) t.checked = !!on;
}
function setScopeOn(on) {
  try { localStorage.setItem(SCOPE_KEY, on ? '1' : '0'); } catch (_) { /* ignore */ }
  applyScope(on);
}
applyScope(scopeOn());
function legendHidden() { try { return localStorage.getItem(SCOPE_KEY + '-legend') === '0'; } catch (_) { return false; } }
function hideScopeLegend() {
  try { localStorage.setItem(SCOPE_KEY + '-legend', '0'); } catch (_) { /* ignore */ }
  document.getElementById('scope-legend')?.setAttribute('hidden', '');
}
function scopeMark(reqNo, tip) {
  const n = esc(reqNo);
  const t = esc(tip || '');
  return `<span class="scope-mark" data-req="${n}" data-tip="本期·需求 ${n}：${t}" aria-label="本期·需求 ${n}：${t}"></span>`;
}
/* 悬浮提示：固定定位，不被表格 / 抽屉 overflow 裁剪 */
document.addEventListener('mouseover', e => {
  const el = e.target.closest && e.target.closest('.scope-mark, [data-scope-tip]');
  let tipEl = document.getElementById('scope-tip');
  if (!el) { if (tipEl) tipEl.classList.remove('show'); return; }
  if (el.classList.contains('scope-mark') && !document.documentElement.classList.contains('scope-on')) return;
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'scope-tip'; document.body.appendChild(tipEl); }
  tipEl.textContent = el.dataset.tip || el.dataset.scopeTip || '';
  const r = el.getBoundingClientRect();
  tipEl.classList.add('show');
  const w = tipEl.offsetWidth;
  tipEl.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + 'px';
  tipEl.style.top = (r.bottom + 6 + tipEl.offsetHeight > window.innerHeight ? r.top - tipEl.offsetHeight - 6 : r.bottom + 6) + 'px';
});

function renderSidebar(activeKey) {
  const host = document.getElementById('sidebar');
  if (!host) return;
  host.className = 'sidebar';

  const menuHtml = IM_NAV.map(group => {
    if (!group.children) {
      const on = group.key === activeKey;
      return `
      <div class="menu-group menu-leaf">
        <a class="sb-item sb-link${on ? ' active' : ''}" href="${group.href}" data-nav="${group.key}">
          <i data-lucide="${group.icon}"></i>${group.label}
        </a>
      </div>`;
    }
    const childActive = group.children.some(c => c.key === activeKey || (FLOW_NAV_KEYS.includes(activeKey) && c.key === 'flows'));
    const open = childActive ? ' open' : '';
    const items = group.children.map(item => {
      const on = item.key === activeKey || (FLOW_NAV_KEYS.includes(activeKey) && item.key === 'flows');
      return `<a class="sub-item${on ? ' active' : ''}" href="${item.href}">${item.label}${item.scope ? scopeMark(item.scope[0], item.scope[1]) : ''}</a>`;
    }).join('');
    return `
      <div class="menu-group${open}">
        <button class="sb-item${childActive ? ' active' : ''}" type="button" data-group="${group.key}">
          <i data-lucide="${group.icon}"></i>${group.label}
          <i data-lucide="chevron-down" class="chev"></i>
        </button>
        <div class="submenu">${items}</div>
      </div>`;
  }).join('');

  host.innerHTML = `
    <div class="sb-brand"><i data-lucide="bot"></i>Digiplus</div>
    <nav class="sb-menu">${menuHtml}</nav>
  `;

  host.querySelectorAll('[data-group]').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.closest('.menu-group')?.classList.toggle('open');
    });
  });
}

function renderTopbar() {
  const host = document.getElementById('topbar');
  if (!host) return;
  host.className = 'topbar';
  host.innerHTML = `
    <nav class="topbar-menu">
      <a class="topbar-item active" href="index.html">IM管理</a>
    </nav>
    <div class="topbar-right">
      <span class="scope-legend" id="scope-legend"${legendHidden() ? ' hidden' : ''}><i class="scope-legend-sw"></i>${esc(SCOPE_LEGEND)}<button type="button" class="scope-legend-x" title="不再显示" onclick="hideScopeLegend()">×</button></span>
      <label class="scope-toggle" data-scope-tip="${esc(SCOPE_LEGEND)}">
        <input type="checkbox" id="scope-toggle" ${scopeOn() ? 'checked' : ''} onchange="setScopeOn(this.checked)" />
        <span class="scope-switch"></span>标出本期改动
      </label>
      <div class="topbar-user"><span class="avatar">M</span>marvin@</div>
    </div>
  `;
}

function initShell(activeKey) {
  renderSidebar(activeKey);
  renderTopbar();
  ensureModalHost();
  refreshIcons();
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function qs(name, fallback = '') {
  const v = new URLSearchParams(location.search).get(name);
  return v == null ? fallback : v;
}

/* ---- 抽屉 ---- */
function openDrawer(id) {
  const root = document.getElementById(id);
  if (!root) return;
  root.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeDrawer(id) {
  const root = document.getElementById(id);
  if (!root) return;
  root.classList.remove('open');
  if (!document.querySelector('.drawer-root.open')) {
    document.body.style.overflow = '';
  }
}

function bindDrawerClose(options = {}) {
  document.querySelectorAll('.drawer-root').forEach(root => {
    root.querySelectorAll('[data-close]').forEach(el => {
      el.addEventListener('click', async () => {
        if (typeof options.beforeClose === 'function') {
          const ok = await options.beforeClose(root.id);
          if (!ok) return;
        }
        closeDrawer(root.id);
      });
    });
  });
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (document.querySelector('.modal-root.open')) return;
  const open = [...document.querySelectorAll('.drawer-root.open')];
  if (!open.length) return;
  closeDrawer(open[open.length - 1].id);
});

/* ---- Toast ---- */
let toastTimer = null;
function showToast(msg, type) {
  let el = document.querySelector('body > .toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.classList.toggle('err', type === 'err');
  el.textContent = msg;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ---- 确认弹窗 ---- */
function ensureModalHost() {
  if (!document.getElementById('modal-host')) {
    const host = document.createElement('div');
    host.id = 'modal-host';
    document.body.appendChild(host);
  }
}

function confirmModal({ title, message = '', confirmText = '确认删除', danger = true } = {}) {
  ensureModalHost();
  return new Promise(resolve => {
    const host = document.getElementById('modal-host');
    const wrap = document.createElement('div');
    wrap.className = 'modal-root open';
    wrap.innerHTML = `
      <div class="modal-mask"></div>
      <div class="modal-card" role="dialog" aria-modal="true">
        <h3 class="modal-title">${esc(title || '确认')}</h3>
        ${message ? `<p class="modal-message">${esc(message)}</p>` : ''}
        <div class="modal-actions">
          <button class="btn btn-outline" type="button" data-act="cancel">取消</button>
          <button class="btn ${danger ? 'btn-primary' : 'btn-primary'}" type="button" data-act="ok">${esc(confirmText)}</button>
        </div>
      </div>`;
    host.appendChild(wrap);
    const finish = val => {
      wrap.remove();
      resolve(val);
    };
    wrap.querySelector('[data-act="ok"]').addEventListener('click', () => finish(true));
    wrap.querySelector('[data-act="cancel"]').addEventListener('click', () => finish(false));
    wrap.querySelector('.modal-mask').addEventListener('click', () => finish(false));
    const onKey = ev => {
      if (ev.key === 'Escape') {
        document.removeEventListener('keydown', onKey);
        finish(false);
      }
    };
    document.addEventListener('keydown', onKey);
  });
}

function promptModal({ title, fields = [], confirmText = '确认', validate } = {}) {
  ensureModalHost();
  return new Promise(resolve => {
    const host = document.getElementById('modal-host');
    const wrap = document.createElement('div');
    wrap.className = 'modal-root open';
    wrap.innerHTML = `
      <div class="modal-mask"></div>
      <div class="modal-card" role="dialog" aria-modal="true">
        <h3 class="modal-title">${esc(title || '请输入')}</h3>
        ${fields.map(f => `
          <div class="field">
            <label class="field-label">${esc(f.label || '')}${f.required ? '<span class="req">*</span>' : ''}</label>
            <input class="input" data-pm="${esc(f.id)}" maxlength="50" placeholder="${esc(f.placeholder || '')}" />
          </div>`).join('')}
        <div class="field-error" data-pm-error></div>
        <div class="modal-actions">
          <button class="btn btn-outline" type="button" data-act="cancel">取消</button>
          <button class="btn btn-primary" type="button" data-act="ok">${esc(confirmText)}</button>
        </div>
      </div>`;
    host.appendChild(wrap);
    const first = wrap.querySelector('input');
    if (first) first.focus();
    let done = false;
    const finish = val => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      wrap.remove();
      resolve(val);
    };
    const submit = () => {
      const values = {};
      fields.forEach(f => {
        values[f.id] = (wrap.querySelector(`[data-pm="${f.id}"]`)?.value || '').trim();
      });
      const err = typeof validate === 'function' ? (validate(values) || '') : '';
      const errEl = wrap.querySelector('[data-pm-error]');
      if (err) {
        if (errEl) errEl.textContent = err;
        return;
      }
      finish(values);
    };
    const onKey = ev => {
      if (ev.key === 'Escape') finish(null);
      if (ev.key === 'Enter' && wrap.contains(document.activeElement)) {
        ev.preventDefault();
        submit();
      }
    };
    document.addEventListener('keydown', onKey);
    wrap.querySelector('[data-act="ok"]').addEventListener('click', submit);
    wrap.querySelector('[data-act="cancel"]').addEventListener('click', () => finish(null));
    wrap.querySelector('.modal-mask').addEventListener('click', () => finish(null));
  });
}

function statusTag(status) {
  const map = {
    active: { label: '启用', cls: 'tag-success' },
    enabled: { label: '启用', cls: 'tag-success' },
    disabled: { label: '停用', cls: 'tag-gray' },
    published: { label: '启用', cls: 'tag-success' },
    offline: { label: '禁用', cls: 'tag-gray' },
    SUCCESS: { label: 'SUCCESS', cls: 'tag-success' },
    normal: { label: '普通', cls: 'tag-info' },
    system: { label: '系统保留', cls: 'tag-warning' }
  };
  const item = map[status] || { label: status || '-', cls: 'tag-gray' };
  return `<span class="tag ${item.cls}">${esc(item.label)}</span>`;
}

function renderPagination(total, page, pageSize, onClickName) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(Math.max(1, page), pages);
  let btns = `<button class="page-btn" type="button" ${p <= 1 ? 'disabled' : ''} onclick="${onClickName}(${p - 1})">‹</button>`;
  for (let i = 1; i <= pages; i++) {
    if (pages > 7 && Math.abs(i - p) > 2 && i !== 1 && i !== pages) {
      if (i === 2 || i === pages - 1) btns += `<span class="page-total">…</span>`;
      continue;
    }
    btns += `<button class="page-btn${i === p ? ' active' : ''}" type="button" onclick="${onClickName}(${i})">${i}</button>`;
  }
  btns += `<button class="page-btn" type="button" ${p >= pages ? 'disabled' : ''} onclick="${onClickName}(${p + 1})">›</button>`;
  return `<div class="table-footer"><span class="page-total">共 ${total} 条</span><div class="pagination">${btns}</div></div>`;
}

function fieldError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg || '';
  const wrap = el.closest('.field') || el.closest('.cell-edit');
  if (wrap) wrap.classList.toggle('has-error', !!msg);
}

function fixedPinHtml() {
  return `<span class="fixed-mark" title="兜底"><i data-lucide="pin"></i></span>`;
}

function optionHtml(value, label, selected) {
  return `<option value="${esc(value)}"${String(selected) === String(value) ? ' selected' : ''}>${esc(label)}</option>`;
}

function readQueryFilters(keys) {
  const sp = new URLSearchParams(location.search);
  const o = {};
  keys.forEach(k => { o[k] = sp.get(k) || ''; });
  return o;
}

function writeQueryFilters(obj) {
  const sp = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => { if (v) sp.set(k, v); });
  const q = sp.toString();
  history.replaceState(null, '', q ? `${location.pathname}?${q}` : location.pathname);
}

function boolLabel(v) {
  return v ? '是' : '否';
}
