/* 对话流列表 */

const PAGE_SIZE = 20;
let page = 1;
let filters = readQueryFilters(['pl', 'platform', 'bot', 'flowId', 'flowName', 'status']);

if (!filters.pl) filters.pl = defaultProductLine();
/* 平台默认空 → 列表提示「请先选择平台」；Bot 默认「全部」 */
if (!filters.platform) { filters.bot = ''; filters.flowId = ''; filters.flowName = ''; filters.status = ''; }
if (filters.bot && !botsByScope(filters.pl, filters.platform).some(b => b.id === filters.bot)) filters.bot = '';

function applyQuery() {
  filters.pl = document.getElementById('f-pl')?.value || '';
  filters.platform = document.getElementById('f-platform')?.value || '';
  filters.bot = document.getElementById('f-bot')?.value || '';
  filters.flowId = document.getElementById('f-flow-id')?.value || '';
  filters.flowName = document.getElementById('f-flow-name')?.value || '';
  filters.status = document.getElementById('f-status')?.value || '';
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
  filters.flowId = '';
  filters.flowName = '';
  document.getElementById('f-bot').innerHTML = listBotOptions(filters.pl, filters.platform, '');
  applyQuery();
}

function onPlatformChange() {
  filters.platform = document.getElementById('f-platform').value;
  filters.bot = '';
  filters.flowId = '';
  filters.flowName = '';
  filters.status = '';
  document.getElementById('f-bot').innerHTML = listBotOptions(filters.pl, filters.platform, '');
  ['f-flow-id', 'f-flow-name', 'f-status'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
  applyQuery();
}

function gotoPage(p) {
  page = p;
  render();
}

function scopedFlows() {
  if (!filters.platform) return [];
  return normalFlows().filter(f =>
    (!filters.pl || f.productLineId === filters.pl) &&
    (!filters.bot || f.botId === filters.bot) &&
    (f.platform === filters.platform || !f.platform)
  );
}

/* 底部菜单列（WA PRD 6.2.4）：Viber/Telegram 显示默认主菜单名；Messenger/WhatsApp 显示「Bot 级配置」 */
function menuColText(f) {
  if (['messenger', 'whatsapp'].includes(f.platform)) return 'Bot 级配置';
  const menu = menuById(f.mainMenuId);
  return menu ? menu.name : '-';
}

function filteredFlows() {
  return scopedFlows()
    .filter(f => {
      if (filters.flowId && f.id !== filters.flowId) return false;
      if (filters.flowName && f.id !== filters.flowName) return false;
      if (filters.status && f.status !== filters.status) return false;
      return true;
    })
    .sort((a, b) => (filters.bot ? 0 : cmpBotName(a, b)) || b.updatedAt.localeCompare(a.updatedAt));
}

function render() {
  const all = filteredFlows();
  const start = (page - 1) * PAGE_SIZE;
  const list = all.slice(start, start + PAGE_SIZE);
  const scope = scopedFlows();
  const dis = filters.platform ? '' : 'disabled';
  document.getElementById('content').innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">对话流</h1>
        <p class="page-desc">配置多页面承接结构；Viber / Telegram 在对话流内配置底部菜单，Messenger / WhatsApp 菜单在「IM Bot 配置」</p>
      </div>
      <div class="page-header-actions">
        <button class="btn btn-primary" type="button" onclick="goNew()">
          <i data-lucide="plus"></i>新建对话流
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
          <span class="filter-label">平台${scopeMark(6, '平台筛选默认空，未选平台显示「请先选择平台」；新增 WhatsApp；产品线-平台-Bot 联动（同需求 1）')}</span>
          <select class="select" id="f-platform" onchange="onPlatformChange()">${listPlatformOptions(filters.platform, filters.pl)}</select>
        </div>
        <div class="filter-item">
          <span class="filter-label">Bot${scopeMark(6, 'Bot 筛选选平台后可用，新增「全部」并默认全部；其余筛选项随 Bot 联动')}</span>
          <select class="select" id="f-bot" ${dis} onchange="applyQuery()">${listBotOptions(filters.pl, filters.platform, filters.bot)}</select>
        </div>
        <div class="filter-item">
          <span class="filter-label">对话流 ID</span>
          <select class="select" id="f-flow-id" ${dis} onchange="applyQuery()">
            <option value="">全部</option>
            ${scope.map(f => optionHtml(f.id, f.id, filters.flowId)).join('')}
          </select>
        </div>
        <div class="filter-item">
          <span class="filter-label">对话流名称</span>
          <select class="select" id="f-flow-name" ${dis} onchange="applyQuery()">
            <option value="">全部</option>
            ${scope.map(f => optionHtml(f.id, f.name, filters.flowName)).join('')}
          </select>
        </div>
        <div class="filter-item">
          <span class="filter-label">状态</span>
          <select class="select" id="f-status" ${dis} onchange="applyQuery()">
            <option value="">全部</option>
            <option value="published"${filters.status === 'published' ? ' selected' : ''}>启用</option>
            <option value="offline"${filters.status === 'offline' ? ' selected' : ''}>禁用</option>
          </select>
        </div>
        <div class="filter-actions">
          <button class="btn btn-primary" type="button" onclick="applyQuery()">查询</button>
        </div>
      </div>
    </section>
    <section class="card table-card">
      <h4 class="card-title">对话流列表</h4>
      <div class="table-scroll">
        <table class="table table-nowrap">
          <thead>
            <tr>
              <th>平台${scopeMark(6, '新增列：平台（首列）')}</th>
              <th>Bot 名称${scopeMark(6, '新增列：Bot 名称；Bot=全部时先按 Bot 名称排序')}</th>
              <th>对话流 ID</th>
              <th>名称</th>
              <th>底部菜单${scopeMark(6, '列名统一为「底部菜单」：Viber 显示默认主菜单名，Messenger / WhatsApp 显示「Bot 级配置」')}</th>
              <th>页面数</th>
              <th>状态</th>
              <th class="col-ops">操作</th>
            </tr>
          </thead>
          <tbody>
            ${list.length ? list.map(f => {
              const published = f.status === 'published';
              return `<tr>
                <td>${esc(platformName(f.platform))}</td>
                <td>${esc(botNameOf(f.botId))}</td>
                <td>${esc(f.id)}</td>
                <td>${esc(f.name)}</td>
                <td>${esc(menuColText(f))}</td>
                <td>${(f.pages || []).length}</td>
                <td>${statusTag(f.status)}</td>
                <td class="col-ops">
                  <button class="link-btn" type="button" onclick="location.href='flow-editor.html?id=${encodeURIComponent(f.id)}'">编辑</button>
                  <button class="link-btn" type="button" onclick="copyFlow('${esc(f.id)}')">复制</button>
                  ${!published ? `<button class="link-btn" type="button" onclick="enableFlow('${esc(f.id)}')">启用</button>` : ''}
                  ${published ? `<button class="link-btn" type="button" onclick="disableFlow('${esc(f.id)}')">禁用</button>` : ''}
                </td>
              </tr>`;
            }).join('') : listEmptyRow(8, filters.platform)}
          </tbody>
        </table>
      </div>
      ${renderPagination(all.length, page, PAGE_SIZE, 'gotoPage')}
    </section>`;
  refreshIcons();
}

function goNew() {
  const platform = filters.platform || defaultPlatform();
  const bot = filters.bot || defaultBot(filters.pl, platform);
  const q = `pl=${encodeURIComponent(filters.pl)}&platform=${encodeURIComponent(platform)}&bot=${encodeURIComponent(bot)}`;
  location.href = `flow-editor.html?${q}`;
}

async function copyFlow(id) {
  const f = flowById(id);
  if (!f) return;
  const ok = await confirmModal({ title: `确认复制对话流 ${f.name}？`, confirmText: '确认复制', danger: false });
  if (!ok) return;
  let newId = `${f.id}_copy`;
  let n = 2;
  while (flowById(newId)) {
    newId = `${f.id}_copy${n}`;
    n += 1;
  }
  const copy = clone(f);
  copy.id = newId;
  copy.name = `${f.name} 副本`;
  copy.status = 'offline';
  copy.type = 'normal';
  copy.purpose = '';
  copy.remark = '';
  copy.updatedAt = nowTs();
  DB.flows.push(copy);
  saveStore();
  location.href = `flow-editor.html?id=${encodeURIComponent(newId)}`;
}

function enableFlow(id) {
  const f = flowById(id);
  if (!f) return;
  f.status = 'published';
  f.updatedAt = nowTs();
  saveStore();
  showToast('已启用');
  render();
}

async function disableFlow(id) {
  const f = flowById(id);
  if (!f) return;
  const ok = await confirmModal({ title: `确认禁用对话流 ${f.name}？`, confirmText: '确认禁用', danger: false });
  if (!ok) return;
  f.status = 'offline';
  f.updatedAt = nowTs();
  saveStore();
  showToast('已禁用');
  render();
}

document.addEventListener('DOMContentLoaded', () => {
  initShell('flows');
  writeQueryFilters(filters);
  render();
});
