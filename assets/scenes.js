/* 来源列表 / 编辑（三平台统一：平台 / Bot 名称 / 来源链接；WhatsApp 来源名称兼作预填文案） */

const PAGE_SIZE = 20;
let page = 1;
let filters = readQueryFilters(['pl', 'platform', 'bot', 'code', 'name']);
let editingId = null;
let dirty = false;

if (!filters.pl) filters.pl = defaultProductLine();
/* 平台默认空 → 列表提示「请先选择平台」；Bot 默认「全部」 */
if (!filters.platform) { filters.bot = ''; filters.code = ''; filters.name = ''; }
if (filters.bot && !botsByScope(filters.pl, filters.platform).some(b => b.id === filters.bot)) filters.bot = '';

const WA_NAME_HINT = '来源名称会作为预填文案展示给用户，用户发送后系统据此识别来源。请填写用户可见的自然语句（如 "Hi, I want VIP offers"），避免使用 "Hi" 等用户可能自行输入的短语。';
const WA_NAME_LOCK_TIP = '该来源已被策略引用，修改会使已投放链接失效；如需更换文案，请新建来源';

/* 兼容旧调用 */
function msLink(botId, code) { return sceneLink('messenger', botId, code).url; }

function copyText(text) {
  const done = () => showToast('已复制');
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, done);
  else done();
}

function linkCellHtml(s) {
  const l = sceneLink(s.platform, s.botId, s.id, s.name);
  if (!l.ok) return l.err === '-' ? '<span class="cell-muted">-</span>' : `<span class="cell-muted">${esc(l.err)}</span> <button class="link-btn" type="button" disabled>复制</button>`;
  return `<span class="link-text link-clip" title="${esc(l.url)}">${esc(l.url)}</span> <button class="link-btn" type="button" data-link="${esc(l.url)}" onclick="copyText(this.dataset.link)">复制</button>`;
}

function updateSceneLink() {
  const plat = document.getElementById('sc-platform')?.value;
  const wrap = document.getElementById('sc-link-wrap');
  if (!wrap) return;
  wrap.style.display = ['messenger', 'viber', 'whatsapp'].includes(plat) ? '' : 'none';
  const code = (document.getElementById('sc-id')?.value || '').trim();
  const name = (document.getElementById('sc-name')?.value || '').trim();
  const botId = document.getElementById('sc-bot')?.value;
  const l = sceneLink(plat, botId, code, name);
  const el = document.getElementById('sc-link');
  if (el) el.value = l.ok ? l.url : (l.err === '-' ? '' : l.err);
  const cp = document.getElementById('sc-link-copy');
  if (cp) cp.disabled = !l.ok;
  const lm = document.getElementById('sc-link-mark');
  if (lm) lm.innerHTML = plat === 'whatsapp' ? scopeMark(2, 'WhatsApp 来源链接 https://wa.me/{号码}?text={来源名称}，号码按 Bot 自动获取，一键复制')
    : plat === 'viber' ? scopeMark(3, 'Viber 来源链接按系统已存 chatURI 生成，一键复制') : '';
  const nm = document.getElementById('sc-name-mark');
  if (nm) nm.hidden = plat !== 'whatsapp';
  const hint = document.getElementById('sc-link-hint');
  if (hint) {
    hint.textContent = plat === 'whatsapp' ? '系统生成：https://wa.me/{号码}?text={来源名称}，号码由系统按 Bot 自动获取；随来源名称实时更新'
      : plat === 'viber' ? '系统生成：viber://pa?chatURI={URI}&context={来源 code}，URI 取系统已存的 Bot chatURI'
      : '系统生成，投放到 Messenger 的入口链接；ref 即来源 code';
  }
  // 名称输入框：WA ≤60 + 常驻提示，其余 ≤30
  const nameEl = document.getElementById('sc-name');
  if (nameEl) nameEl.maxLength = plat === 'whatsapp' ? WA_LIMITS.sceneName : 30;
  const nh = document.getElementById('sc-name-hint');
  if (nh) nh.style.display = plat === 'whatsapp' ? '' : 'none';
  const cnt = document.getElementById('sc-name-cnt');
  if (cnt) cnt.textContent = ` ${name.length}/${plat === 'whatsapp' ? WA_LIMITS.sceneName : 30}`;
  if (plat === 'messenger' && code && !/^[A-Za-z0-9_-]{1,50}$/.test(code) && !document.getElementById('sc-id').disabled) {
    fieldError('err-id', '仅支持字母、数字、下划线、短横线');
  } else {
    fieldError('err-id', '');
  }
}

function applyQuery() {
  filters.pl = document.getElementById('f-pl')?.value || '';
  filters.platform = document.getElementById('f-platform')?.value || '';
  filters.bot = document.getElementById('f-bot')?.value || '';
  filters.code = document.getElementById('f-code')?.value || '';
  filters.name = document.getElementById('f-name')?.value || '';
  page = 1;
  writeQueryFilters(filters);
  render();
}

function onPlChange() {
  filters.pl = document.getElementById('f-pl').value;
  filters.platform = pickPlatform(filters.pl, filters.platform, true);
  document.getElementById('f-platform').innerHTML = listPlatformOptions(filters.platform, filters.pl);
  document.getElementById('f-bot').disabled = !filters.platform;
  filters.bot = '';
  filters.code = '';
  filters.name = '';
  document.getElementById('f-bot').innerHTML = listBotOptions(filters.pl, filters.platform, '');
  applyQuery();
}

function onPlatformChange() {
  filters.platform = document.getElementById('f-platform').value;
  filters.bot = '';
  filters.code = '';
  filters.name = '';
  document.getElementById('f-bot').innerHTML = listBotOptions(filters.pl, filters.platform, '');
  document.getElementById('f-code').value = '';
  document.getElementById('f-name').value = '';
  applyQuery();
}

function gotoPage(p) {
  page = p;
  render();
}

function scopeScenesList() {
  if (!filters.platform) return [];
  return scenesByScope(filters.pl, filters.bot, filters.platform).filter(s => s.platform === filters.platform);
}

function filteredScenes() {
  return scopeScenesList()
    .filter(s => {
      if (filters.code && s.id !== filters.code) return false;
      if (filters.name && s.id !== filters.name) return false;
      return true;
    })
    .sort((a, b) => (filters.bot ? 0 : cmpBotName(a, b)) || b.updatedAt.localeCompare(a.updatedAt));
}

function render() {
  const all = filteredScenes();
  const start = (page - 1) * PAGE_SIZE;
  const list = all.slice(start, start + PAGE_SIZE);
  const scopeScenes = scopeScenesList();
  const noPlat = !filters.platform;
  const dis = noPlat ? 'disabled' : '';
  const desc = filters.platform === 'messenger' ? '识别 m.me 链接 ref 入口'
    : filters.platform === 'whatsapp' ? '识别 wa.me 链接预填文案（来源名称）入口'
    : '识别 deeplink source 入口';
  document.getElementById('content').innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">来源管理</h1>
        <p class="page-desc">${desc}，作为策略匹配的来源维度</p>
      </div>
      <div class="page-header-actions">
        <button class="btn btn-primary" type="button" onclick="openSceneEdit(null)">
          <i data-lucide="plus"></i>新建来源
        </button>
      </div>
    </div>
    <section class="card filter-card">
      <div class="filter-row">
        <div class="filter-item">
          <span class="filter-label">产品线</span>
          <select class="select" id="f-pl" onchange="onPlChange()">${productLineOptions(filters.pl)}</select>
        </div>
        <div class="filter-item">
          <span class="filter-label">平台${scopeMark(1, '平台筛选默认空，未选平台列表显示「请先选择平台」；只列当前产品线下有 Bot 的平台；新增 WhatsApp')}</span>
          <select class="select" id="f-platform" onchange="onPlatformChange()">${listPlatformOptions(filters.platform, filters.pl)}</select>
        </div>
        <div class="filter-item">
          <span class="filter-label">Bot${scopeMark(1, 'Bot 筛选选平台后可用，新增「全部」并默认全部；产品线-平台-Bot 联动')}</span>
          <select class="select" id="f-bot" ${dis} onchange="applyQuery()">${listBotOptions(filters.pl, filters.platform, filters.bot)}</select>
        </div>
        <div class="filter-item">
          <span class="filter-label">来源 code</span>
          <select class="select" id="f-code" ${dis} onchange="applyQuery()">
            <option value="">全部</option>
            ${scopeScenes.map(s => optionHtml(s.id, s.id, filters.code)).join('')}
          </select>
        </div>
        <div class="filter-item">
          <span class="filter-label">来源名称</span>
          <select class="select" id="f-name" ${dis} onchange="applyQuery()">
            <option value="">全部</option>
            ${scopeScenes.map(s => optionHtml(s.id, s.name, filters.name)).join('')}
          </select>
        </div>
        <div class="filter-actions">
          <button class="btn btn-primary" type="button" onclick="applyQuery()">查询</button>
        </div>
      </div>
    </section>
    <section class="card table-card">
      <h4 class="card-title">来源列表</h4>
      <div class="table-scroll">
        <table class="table table-nowrap">
          <thead>
            <tr>
              <th>平台${scopeMark(1, '新增列：平台')}</th>
              <th>Bot 名称${scopeMark(1, '新增列：Bot 名称；Bot=全部时先按 Bot 名称排序')}</th>
              <th>来源 code</th>
              <th>来源名称${filters.platform === 'whatsapp' ? scopeMark(2, 'WhatsApp 来源名称兼作 wa.me 预填文案（≤60，Bot 内唯一）') : ''}</th>
              <th>来源链接${scopeMark(filters.platform === 'whatsapp' ? '1、2' : (filters.platform === 'viber' ? '1、3' : 1), '三平台均有来源链接列，右侧复制；Viber 按 chatURI 生成，WhatsApp 生成 wa.me 链接')}</th>
              <th>状态</th>
              <th class="col-ops">操作</th>
            </tr>
          </thead>
          <tbody>
            ${list.length ? list.map(s => {
              const refs = sceneRefCount(s.id);
              return `<tr>
                <td>${esc(platformName(s.platform))}</td>
                <td>${esc(botNameOf(s.botId))}</td>
                <td>${esc(s.id)}</td>
                <td>${esc(s.name)}${s.platform === 'whatsapp' ? '<div class="cell-sub">预填文案：用户点链接后预填在输入框</div>' : ''}</td>
                <td>${linkCellHtml(s)}</td>
                <td>${statusTag(s.status)}</td>
                <td class="col-ops">
                  <button class="link-btn" type="button" onclick="openSceneEdit('${esc(s.id)}')">编辑</button>
                  <button class="link-btn link-btn-danger" type="button" ${refs ? 'disabled title="该来源被策略引用"' : ''} onclick="deleteScene('${esc(s.id)}')">删除</button>
                </td>
              </tr>`;
            }).join('') : listEmptyRow(7, filters.platform)}
          </tbody>
        </table>
      </div>
      ${renderPagination(all.length, page, PAGE_SIZE, 'gotoPage')}
    </section>`;
  refreshIcons();
}

function openSceneEdit(id) {
  editingId = id;
  dirty = false;
  const plat0 = filters.platform || defaultPlatform();
  const s = id ? clone(sceneById(id)) : {
    id: '', name: '', productLineId: filters.pl || defaultProductLine(), platform: plat0,
    botId: filters.bot || defaultBot(filters.pl || defaultProductLine(), plat0),
    status: 'active', remark: ''
  };
  if (!s.platform) s.platform = plat0;
  const isWa = s.platform === 'whatsapp';
  const nameLocked = !!id && isWa && sceneRefCount(id) > 0;
  const l = sceneLink(s.platform, s.botId, s.id, s.name);
  document.getElementById('sceneDrawerTitle').textContent = id ? '编辑来源' : '新建来源';
  document.getElementById('sceneDrawerBody').innerHTML = `
    <div class="field">
      <label class="field-label">产品线<span class="req">*</span>${scopeMark(1, id ? '编辑已有来源：产品线、平台、Bot 锁定不可改，需换 Bot 请新建' : '新建：产品线-平台-Bot 三级联动，切上级时下级取第一个可选项')}</label>
      <select class="select" id="sc-pl" ${id ? 'disabled' : ''} onchange="onFormPlChange()">${productLineOptions(s.productLineId)}</select>
    </div>
    <div class="field">
      <label class="field-label">平台<span class="req">*</span></label>
      <select class="select" id="sc-platform" ${id ? 'disabled' : ''} onchange="onFormPlatformChange()">${platformOptions(s.platform, s.productLineId)}</select>
    </div>
    <div class="field">
      <label class="field-label">Bot<span class="req">*</span></label>
      <select class="select" id="sc-bot" ${id ? 'disabled' : ''} onchange="updateSceneLink()">${botOptions(s.productLineId, s.botId, s.platform)}</select>
    </div>
    <div class="field">
      <label class="field-label">来源 code<span class="req">*</span></label>
      <input class="input" id="sc-id" maxlength="50" ${id ? 'disabled' : ''} placeholder="请输入来源 code" value="${esc(s.id)}" oninput="updateSceneLink()" />
      <div class="field-error" id="err-id"></div>
    </div>
    <div class="field">
      <label class="field-label">来源名称<span class="req">*</span><span id="sc-name-mark"${isWa ? '' : ' hidden'}>${scopeMark('2、4', 'WhatsApp：来源名称兼作预填文案，≤60、常驻提示、Bot 内唯一、不得与关键词相同、被策略引用后不可改；整条消息一致即识别来源')}</span><span class="counter" id="sc-name-cnt"></span></label>
      <span class="${nameLocked ? 'sc-name-lock' : ''}" ${nameLocked ? `title="${esc(WA_NAME_LOCK_TIP)}"` : ''} style="display:block">
        <input class="input" id="sc-name" maxlength="${isWa ? WA_LIMITS.sceneName : 30}" placeholder="请输入来源名称" value="${esc(s.name)}" ${nameLocked ? 'disabled' : ''} oninput="onSceneNameInput(this)" onpaste="setTimeout(() => onSceneNameInput(this))" />
      </span>
      <div class="field-error" id="err-name"></div>
      <div class="field-hint" id="sc-name-hint" style="${isWa ? '' : 'display:none'}">${esc(WA_NAME_HINT)}</div>
      ${nameLocked ? `<div class="field-hint">${esc(WA_NAME_LOCK_TIP)}</div>` : ''}
    </div>
    <div class="field" id="sc-link-wrap" style="${['messenger', 'viber', 'whatsapp'].includes(s.platform) ? '' : 'display:none'}">
      <label class="field-label">来源链接<span id="sc-link-mark"></span></label>
      <div style="display:flex;gap:8px">
        <input class="input" id="sc-link" readonly value="${esc(l.ok ? l.url : (l.err === '-' ? '' : l.err))}" />
        <button class="btn btn-outline" type="button" id="sc-link-copy" ${l.ok ? '' : 'disabled'} onclick="copyText(document.getElementById('sc-link').value)">复制</button>
      </div>
      <div class="field-hint" id="sc-link-hint"></div>
    </div>
    <div class="field">
      <label class="field-label">状态<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="sc-status" value="active"${s.status === 'active' ? ' checked' : ''}> 启用</label>
        <label><input type="radio" name="sc-status" value="disabled"${s.status === 'disabled' ? ' checked' : ''}> 停用</label>
      </div>
    </div>
    <div class="field">
      <label class="field-label">备注</label>
      <textarea class="textarea" id="sc-remark" maxlength="500" placeholder="请输入备注">${esc(s.remark || '')}</textarea>
    </div>`;
  const body = document.getElementById('sceneDrawerBody');
  body.oninput = () => { dirty = true; syncSaveBtn(); };
  body.onchange = () => { dirty = true; syncSaveBtn(); };
  updateSceneLink();
  syncSaveBtn();
  openDrawer('sceneDrawer');
}

/* 不允许换行（粘贴多行时去掉换行） */
function onSceneNameInput(el) {
  if (/[\r\n]/.test(el.value)) el.value = el.value.replace(/[\r\n]+/g, ' ');
  fieldError('err-name', '');
  updateSceneLink();
}

function onFormPlChange() {
  const pl = document.getElementById('sc-pl').value;
  const platform = pickPlatform(pl, document.getElementById('sc-platform').value, false);
  document.getElementById('sc-platform').innerHTML = platformOptions(platform, pl);
  const bot = defaultBot(pl, platform);
  document.getElementById('sc-bot').innerHTML = botOptions(pl, bot, platform);
  updateSceneLink();
}

function onFormPlatformChange() {
  onFormPlChange();
}

function readForm() {
  return {
    id: (document.getElementById('sc-id')?.value || '').trim(),
    name: (document.getElementById('sc-name')?.value || '').trim(),
    productLineId: document.getElementById('sc-pl')?.value || '',
    platform: document.getElementById('sc-platform')?.value || '',
    botId: document.getElementById('sc-bot')?.value || '',
    status: document.querySelector('input[name="sc-status"]:checked')?.value || 'active',
    remark: (document.getElementById('sc-remark')?.value || '').trim()
  };
}

function syncSaveBtn() {
  const d = readForm();
  document.getElementById('sceneSaveBtn').disabled = !d.id || !d.name || !d.productLineId || !d.platform || !d.botId;
}

/* WhatsApp 来源名称校验（WA PRD 6.1.3） */
function waSceneNameError(d) {
  if (d.name.length > WA_LIMITS.sceneName) return `来源名称最多 ${WA_LIMITS.sceneName} 字符`;
  if (/[\r\n]/.test(d.name)) return '来源名称不允许换行';
  const dup = DB.scenes.some(s => s.platform === 'whatsapp' && s.productLineId === d.productLineId && s.botId === d.botId &&
    s.id !== (editingId || d.id) && waNorm(s.name) === waNorm(d.name));
  if (dup) return '该来源名称已存在';
  if (waKeywordSet(getWaCfg(d.productLineId, d.botId)).has(waNorm(d.name))) return '来源名称不能与关键词相同';
  return '';
}

function saveScene() {
  const d = readForm();
  fieldError('err-id', '');
  fieldError('err-name', '');
  if (!editingId) {
    if (d.platform === 'messenger') {
      if (!/^[A-Za-z0-9_-]{1,50}$/.test(d.id)) {
        fieldError('err-id', '仅支持字母、数字、下划线、短横线');
        return;
      }
    } else if (!isIdToken(d.id)) {
      fieldError('err-id', '必须以字母开头，仅小写字母/数字/下划线，长度 1-50');
      return;
    }
    if (sceneById(d.id)) {
      fieldError('err-id', '该来源 code 已存在');
      return;
    }
  }
  if (d.platform !== 'whatsapp' && d.name.length > 30) {
    fieldError('err-name', '来源名称最多 30 字符');
    return;
  }
  if (d.platform === 'whatsapp') {
    const e = waSceneNameError(d);
    if (e) { fieldError('err-name', e); return; }
  }
  if (editingId) {
    const cur = sceneById(editingId);
    const keep = { productLineId: cur.productLineId, platform: cur.platform, botId: cur.botId };
    Object.assign(cur, d, keep, { id: editingId, updatedAt: nowTs() });
    delete cur.entryFlowId;
    delete cur.useStrategy;
    delete cur.effectiveStart;
    delete cur.effectiveEnd;
  } else {
    DB.scenes.push({ ...d, createdAt: nowTs(), updatedAt: nowTs() });
  }
  saveStore();
  dirty = false;
  closeDrawer('sceneDrawer');
  showToast('保存成功');
  render();
}

async function maybeClose() {
  if (!dirty) return true;
  return confirmModal({ title: '确认取消？', message: '表单有未保存的改动', confirmText: '确认离开', danger: false });
}

async function deleteScene(id) {
  const s = sceneById(id);
  if (!s) return;
  if (sceneRefCount(id)) {
    showToast('来源无策略引用时可删', 'err');
    return;
  }
  const ok = await confirmModal({ title: `确认删除来源 ${s.name}？`, confirmText: '确认删除' });
  if (!ok) return;
  DB.scenes = DB.scenes.filter(x => x.id !== id);
  saveStore();
  showToast('删除成功');
  render();
}

document.addEventListener('DOMContentLoaded', () => {
  initShell('scenes');
  writeQueryFilters(filters);
  bindDrawerClose({ beforeClose: maybeClose });
  document.getElementById('sceneSaveBtn').addEventListener('click', saveScene);
  document.getElementById('sceneCancelBtn').addEventListener('click', async () => {
    if (await maybeClose()) closeDrawer('sceneDrawer');
  });
  render();
});
