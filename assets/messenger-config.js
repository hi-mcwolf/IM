/* IM Bot 配置（WA PRD 6.4）：选 产品线 + 平台（messenger / whatsapp，默认空）+ Bot，按平台显示配置项；无草稿，发布后生效 */

const MS_PLATFORM = 'messenger';
const CFG_PLATFORMS = ['viber', 'messenger', 'whatsapp'];
let filters = readQueryFilters(['pl', 'platform', 'bot']);
let cfg = null;
let sim = '';
let dirty = false;
let kwError = '';

if (!filters.pl) filters.pl = defaultProductLine();
if (!CFG_PLATFORMS.includes(filters.platform)) filters.platform = '';
if (!filters.platform) filters.bot = '';
else if (!filters.bot || !botsByScope(filters.pl, filters.platform).some(b => b.id === filters.bot)) filters.bot = defaultBot(filters.pl, filters.platform);

function isWaCfg() { return filters.platform === 'whatsapp'; }

function loadCfg() {
  cfg = filters.platform && filters.bot ? (isVbCfg() ? getVbCfg(filters.pl, filters.bot) : isWaCfg() ? getWaCfg(filters.pl, filters.bot) : getMsCfg(filters.pl, filters.bot)) : null;
  dirty = false;
  sim = '';
  kwError = '';
}

async function confirmLeave() {
  if (!dirty) return true;
  return confirmModal({ title: '当前修改未发布，确认离开？', confirmText: '确认离开', danger: false });
}

async function onPl() {
  const v = document.getElementById('f-pl').value;
  if (!await confirmLeave()) { render(); return; }
  filters.pl = v;
  if (filters.platform && !botsByScope(v, filters.platform).length) filters.platform = '';
  filters.bot = filters.platform ? defaultBot(filters.pl, filters.platform) : '';
  writeQueryFilters(filters);
  loadCfg();
  render();
}

async function onPlatform() {
  const v = document.getElementById('f-platform').value;
  if (!await confirmLeave()) { render(); return; }
  filters.platform = v;
  filters.bot = v ? defaultBot(filters.pl, v) : '';
  writeQueryFilters(filters);
  loadCfg();
  render();
}

async function onBot() {
  const v = document.getElementById('f-bot').value;
  if (!await confirmLeave()) { render(); return; }
  filters.bot = v;
  writeQueryFilters(filters);
  loadCfg();
  render();
}

function timeoutError(v) {
  const n = Number(v);
  return (String(v).trim() === '' || !Number.isInteger(n) || n < 5 || n > 120) ? '请输入 5~120 的整数' : '';
}

/* ---------- 校验 ---------- */
function validate(c) {
  if (isVbCfg()) return vbValidate(c);
  if (isWaCfg()) return waValidate(c).concat(rebindValidate(c));
  const errs = [];
  const L = MS_LIMITS;
  if (c.items.length > L.menuItems) errs.push(`菜单最多 ${L.menuItems} 项`);
  if (!c.composerShown && c.items.length < 1) errs.push('键盘默认显示为关（默认隐藏）时，菜单至少 1 项（平台要求）');
  c.items.forEach((it, i) => {
    const n = `第 ${i + 1} 项`;
    if (!it.title.trim()) errs.push(`${n}：请填写菜单文案`);
    else if (it.title.length > L.menuTitle) errs.push(`${n}：菜单文案最多 ${L.menuTitle} 字符`);
    if (it.action === 'Page' && (!it.flowId || !it.pageId)) errs.push(`${n}：请选择对话流和页面`);
    if (it.action === 'Flow' && !it.flowId) errs.push(`${n}：请选择对话流`);
    if (it.action === 'Event' && !it.eventType) errs.push(`${n}：请选择事件`);
    if (it.action === 'Url' && !/^https:\/\/[^\s]+$/.test(it.url.trim())) errs.push(`${n}：请输入合法的 https 链接`);
  });
  if (!c.endText.trim()) errs.push('请填写结束会话文案');
  else if (c.endText.length > L.menuTitle) errs.push(`结束会话文案最多 ${L.menuTitle} 字符`);
  { const e = endActionError(c.endAction); if (e) errs.push(e); }
  { const e = timeoutError(c.supportTimeout); if (e) errs.push(`客服超时时长：${e}`); }
  if (c.composerShown && !c.boundToSupport) {
    if (!c.promptText.trim()) errs.push('请填写询问消息');
    else if (c.promptText.length > 200) errs.push('询问消息最多 200 字符');
    if (!c.qrTitle.trim()) errs.push('请填写转接按钮文案');
    else if (c.qrTitle.length > 20) errs.push('转接按钮文案最多 20 字符');
  }
  return errs.concat(rebindValidate(c));
}

/* ---------- 数据操作 ---------- */
function flowsOfBot() {
  return DB.flows.filter(f => f.platform === (filters.platform || MS_PLATFORM) && f.productLineId === filters.pl && f.botId === filters.bot && f.type !== 'system');
}

function touch() { dirty = true; renderPreview(); renderErrors(); }

function setField(k, v) { cfg[k] = v; dirty = true; render(); }

function setText(k, v) { cfg[k] = v; touch(); updateCounters(); }

function setTimeoutVal(v) {
  cfg.supportTimeout = v === '' ? '' : Number(v);
  fieldError('err-timeout', timeoutError(v));
  touch();
}

function setItem(i, k, v, rerender) {
  if (isWaCfg()) return waSetItem(i, k, v, rerender);
  const it = cfg.items[i];
  it[k] = v;
  if (k === 'action') { it.flowId = ''; it.pageId = ''; it.eventType = ''; it.url = ''; }
  if (k === 'flowId') it.pageId = '';
  dirty = true;
  if (rerender) render(); else touch();
}

function addItem() {
  if (isWaCfg()) return waAddItem();
  if (cfg.items.length >= MS_LIMITS.menuItems) { showToast(`最多 ${MS_LIMITS.menuItems} 项`, 'err'); return; }
  cfg.items.push({ id: nextId('mi'), title: '', action: 'Event', flowId: '', pageId: '', eventType: '', url: '' });
  dirty = true;
  render();
}

function delItem(i) { cfg.items.splice(i, 1); dirty = true; render(); }

function moveItem(i, d) {
  const j = i + d;
  if (j < 0 || j >= cfg.items.length) return;
  [cfg.items[i], cfg.items[j]] = [cfg.items[j], cfg.items[i]];
  dirty = true;
  render();
}

function onEnd(idx, k, v, keep) {
  if (!cfg.endAction) cfg.endAction = newEndAction();
  setEndField(cfg.endAction, k, v);
  dirty = true;
  if (keep) touch(); else render();
}

function setSim(v) { sim = v; renderPreview(); }

async function resetCfg() {
  const pub = isVbCfg() ? getVbCfgPub(filters.pl, filters.bot) : isWaCfg() ? getWaCfgPub(filters.pl, filters.bot) : getMsCfgPub(filters.pl, filters.bot);
  const ok = await confirmModal({ title: '确认重置？', message: pub ? '将恢复为已发布版本，当前修改会丢失' : '尚未发布过，将恢复为默认配置，当前修改会丢失', confirmText: '确认重置', danger: false });
  if (!ok) return;
  cfg = isVbCfg() ? getVbCfg(filters.pl, filters.bot) : isWaCfg() ? getWaCfg(filters.pl, filters.bot) : getMsCfg(filters.pl, filters.bot);
  dirty = false;
  kwError = '';
  showToast('已重置');
  render();
}

async function publishCfg() {
  const errs = validate(cfg);
  if (errs.length) { showToast('请先修正校验项', 'err'); return; }
  if (isVbCfg()) {
    const ok = await confirmModal({ title: '确认发布？', message: 'Viber 配置只保存在系统内，发布后立即生效；将记录操作日志。', confirmText: '确认发布', danger: false });
    if (!ok) return;
    publishVbCfg(filters.pl, filters.bot, cfg);
    dirty = false;
    showToast('发布成功，已生效');
    render();
    return;
  }
  if (isWaCfg()) {
    const ok = await confirmModal({ title: '确认发布？', message: 'WhatsApp 配置只保存在系统内，发布后立即生效，不调用 Meta 接口；将记录操作日志。', confirmText: '确认发布', danger: false });
    if (!ok) return;
    publishWaCfg(filters.pl, filters.bot, cfg);
    dirty = false;
    showToast('发布成功，已生效');
    render();
    return;
  }
  const ok = await confirmModal({ title: '确认发布到 Messenger？', message: '将同步底部菜单和键盘默认状态（Page 级设置），最长 24 小时生效；系统会确保 Get Started 已开启。', confirmText: '确认发布', danger: false });
  if (!ok) return;
  const btn = document.getElementById('ms-publish');
  btn.disabled = true; btn.textContent = '同步中…';
  setTimeout(() => {
    publishMsCfg(filters.pl, filters.bot, cfg);
    dirty = false;
    showToast('已同步到 Messenger');
    render();
  }, 900);
}

/* ---------- 渲染 ---------- */
function targetHtml(it, i) {
  const flows = flowsOfBot();
  if (it.action === 'Page') {
    const pages = it.flowId ? (flowById(it.flowId)?.pages || []) : [];
    return `<select class="select" onchange="setItem(${i},'flowId',this.value,true)"><option value="">选择对话流</option>${flows.map(f => optionHtml(f.id, f.name, it.flowId)).join('')}</select>
      <select class="select" onchange="setItem(${i},'pageId',this.value)"><option value="">选择页面</option>${pages.map(p => optionHtml(p.id, p.name, it.pageId)).join('')}</select>`;
  }
  if (it.action === 'Flow') return `<select class="select" onchange="setItem(${i},'flowId',this.value)"><option value="">选择对话流</option>${flows.map(f => optionHtml(f.id, f.name, it.flowId)).join('')}</select>`;
  if (it.action === 'Event') return `<div class="mc-evbox"><select class="select" onchange="setItem(${i},'eventType',this.value,true)"><option value="">选择事件</option>${MS_EVENTS.map(e => optionHtml(e.value, e.label, it.eventType)).join('')}</select></div>`;
  return `<input class="input" placeholder="https://" value="${esc(it.url)}" oninput="setItem(${i},'url',this.value)" />`;
}

const MS_MENU_ACTIONS = [{ value: 'Page', label: '页面' }, { value: 'Flow', label: '对话流' }, { value: 'Event', label: '事件' }, { value: 'Url', label: 'URL' }];

function itemRows() {
  if (!cfg.items.length) return '<div class="table-empty" style="padding:12px">暂无菜单项</div>';
  return cfg.items.map((it, i) => `
    <div class="mc-item">
      <div class="mc-item-no">${i + 1}</div>
      <div><input class="input" placeholder="菜单文案，最多 30 字符" value="${esc(it.title)}" oninput="setItem(${i},'title',this.value);updateCounters()" /><div class="counter mc-cnt" id="mc-cnt-${i}">${it.title.length}/${MS_LIMITS.menuTitle}</div></div>
      <select class="select" onchange="setItem(${i},'action',this.value,true)">${MS_MENU_ACTIONS.map(a => optionHtml(a.value, a.label, it.action)).join('')}</select>
      <div class="mc-target">${targetHtml(it, i)}</div>
      <div class="mc-ops">
        <button class="link-btn" type="button" onclick="moveItem(${i},-1)" ${i === 0 ? 'disabled' : ''}>上移</button>
        <button class="link-btn" type="button" onclick="moveItem(${i},1)" ${i === cfg.items.length - 1 ? 'disabled' : ''}>下移</button>
        <button class="link-btn link-btn-danger" type="button" onclick="delItem(${i})">删除</button>
      </div>
    </div>`).join('');
}

function updateCounters() {
  if (isVbCfg()) return vbUpdateCounters();
  if (isWaCfg()) return waUpdateCounters();
  cfg.items.forEach((it, i) => { const e = document.getElementById(`mc-cnt-${i}`); if (e) e.textContent = `${it.title.length}/${MS_LIMITS.menuTitle}`; });
  const set = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
  set('mc-end-cnt', `${cfg.endText.length}/${MS_LIMITS.menuTitle}`);
  set('mc-prompt-cnt', ` ${cfg.promptText.length}/200`);
  set('mc-qrt-cnt', ` ${cfg.qrTitle.length}/20`);
}

function renderErrors() {
  const errs = validate(cfg);
  const host = document.getElementById('mc-errs');
  if (host) host.innerHTML = errs.length ? `<div class="ms-issues"><div class="ms-issues-title">${errs.length} 项待修正</div>${errs.map(e => `<div class="ms-issue err">${esc(e)}</div>`).join('')}</div>` : '<div class="ms-issues ok">校验通过</div>';
  const pub = document.getElementById('ms-publish');
  if (pub && pub.textContent.indexOf('同步中') < 0) pub.disabled = errs.length > 0;
}

function renderPreview() {
  const host = document.getElementById('mc-preview');
  if (!host) return;
  if (isVbCfg()) { host.innerHTML = vbPreviewHtml(); return; }
  if (isWaCfg()) { host.innerHTML = waPreviewHtml(); return; }
  const menuTitles = sim === 'support' ? [`<b class="ms-end">${esc(cfg.endText || '结束会话')}</b>`] : cfg.items.map(i => esc(i.title || '未命名'));
  const composerOn = cfg.composerShown || !!sim;
  const state = sim === 'ask' ? '键盘已显示（用户打字后，机器人先询问；点按钮才转人工）'
    : sim === 'phone' ? '键盘已显示（用户点了分享手机号，可直接回复手机号）'
    : sim === 'support' ? '键盘已显示（客服会话中，菜单只有结束会话）'
    : (cfg.composerShown ? '键盘已显示（键盘默认显示=开）' : '键盘已隐藏（默认状态）');
  const bot = (DB.bots || []).find(b => b.id === filters.bot);
  host.innerHTML = `
    <div class="ms-sim"><label>模拟用户状态：<select onchange="setSim(this.value)"><option value="">默认</option><option value="phone"${sim === 'phone' ? ' selected' : ''}>点了分享手机号</option><option value="support"${sim === 'support' ? ' selected' : ''}>客服会话中</option>${cfg.composerShown && !cfg.boundToSupport ? `<option value="ask"${sim === 'ask' ? ' selected' : ''}>已绑定用户打字（先询问）</option>` : ''}</select></label></div>
    <div class="viber-chat ms-chat" style="min-height:300px">
      <div class="viber-chat-head ms-head"><span class="avatar">${esc((bot?.botName || 'B').slice(0, 1).toUpperCase())}</span><div class="meta"><div class="name">${esc(bot?.botName || 'Bot')}</div><div class="sub">Messenger</div></div></div>
      <div class="viber-chat-body">${sim === 'ask' ? `<div style="text-align:right;margin:8px 0"><span style="display:inline-block;background:#0A7CFF;color:#fff;border-radius:14px;padding:6px 12px;font-size:12px">我想查一下余额</span></div><div style="margin:8px 0"><span style="display:inline-block;background:#F0F2F5;border-radius:14px;padding:6px 12px;font-size:12px;max-width:85%">${esc(cfg.promptText)}</span></div>` : '<div class="viber-empty">对话内容</div>'}</div>
      ${sim === 'ask' ? `<div class="ms-qrs"><button class="ms-qr" type="button">${esc(cfg.qrTitle)}</button></div>` : ''}
      <div class="ms-bottom ${composerOn ? 'on' : 'off'}">
        ${composerOn ? '<div class="ms-composer"><span class="ms-plus">＋</span><span class="ms-input">Aa</span><span class="ms-plus">☺</span></div>' : ''}
        <div class="ms-pmenu"${composerOn ? ' style="margin-top:6px"' : ''}>☰ ${menuTitles.join(' · ') || '（无底部菜单）'}</div>
        <div class="ms-state">${state}</div>
      </div>
    </div>
    <div class="ms-note">近似预览，菜单为收起状态，以 Messenger 实际显示为准</div>`;
}

function radio(name, val, label, onchange, checked) {
  return `<label><input type="radio" name="${name}" ${checked ? 'checked' : ''} onchange="${onchange}"> ${label}</label>`;
}

function headerHtml() {
  const wa = isWaCfg() || isVbCfg();
  const pub = cfg ? (isVbCfg() ? getVbCfgPub(filters.pl, filters.bot) : isWaCfg() ? getWaCfgPub(filters.pl, filters.bot) : getMsCfgPub(filters.pl, filters.bot)) : null;
  const desc = !filters.platform ? 'Viber、Messenger、WhatsApp 的 Bot 级配置；先选择平台和 Bot，页面只显示该平台的配置项'
    : isVbCfg() ? '按 Bot 配置 Viber 键盘默认显示、已绑定用户发文字的处理和账号换绑提示；底部菜单仍在对话流中配置；发布后立即生效'
    : wa ? '按 Bot 配置 WhatsApp 菜单（列表消息）、关键词、列表入口按钮文案、文字处理与客服；分享手机号的文案在对话流绑定页配置；对该 Bot 下所有对话流生效，发布后立即生效'
    : '按 Bot 配置底部菜单（Persistent Menu）、键盘默认状态和用户发文字的处理；对该 Bot 下所有对话流生效';
  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">IM Bot 配置${scopeMark(10, '原「Messenger Bot 配置」改名合并：选产品线 + 平台 + Bot，按平台显示配置项')}</h1>
        <p class="page-desc">${desc}</p>
      </div>
      <div class="page-header-actions">
        <button class="btn btn-outline" type="button" onclick="resetCfg()" ${cfg ? '' : 'disabled'}>重置</button>
        <button class="btn btn-primary" type="button" id="ms-publish" onclick="publishCfg()" ${cfg ? '' : 'disabled'}>${wa || !filters.platform ? '发布' : '发布到 Messenger'}</button>
      </div>
    </div>
    <section class="card filter-card">
      <div class="filter-row">
        <div class="filter-item"><span class="filter-label">产品线</span><select class="select" id="f-pl" onchange="onPl()">${productLineOptions(filters.pl)}</select></div>
        <div class="filter-item"><span class="filter-label">平台${scopeMark(10, '新增平台选择（messenger / whatsapp），默认空；只列当前产品线下有 Bot 的平台；有未发布修改切换时二次确认')}${scopeMark('换绑 4', '平台新增 viber')}</span><select class="select" id="f-platform" onchange="onPlatform()"><option value="">请选择平台</option>${CFG_PLATFORMS.filter(x => botsByScope(filters.pl, x).length).map(x => optionHtml(x, x, filters.platform)).join('')}</select></div>
        <div class="filter-item"><span class="filter-label">Bot</span><select class="select" id="f-bot" ${filters.platform ? '' : 'disabled'} onchange="onBot()">${filters.platform ? botOptions(filters.pl, filters.bot, filters.platform) : '<option value="">请选择 Bot</option>'}</select></div>
        <div class="filter-item"><span class="filter-label">状态</span>${!cfg ? '<span class="tag">-</span>' : pub ? `<span class="tag tag-success">已发布 ${esc(pub.publishedAt || '')}</span>${dirty ? '<span class="tag" style="margin-left:6px">有未发布修改</span>' : ''}` : '<span class="tag">未发布</span>'}</div>
      </div>
    </section>`;
}

function render() {
  if (!filters.platform) {
    document.getElementById('content').innerHTML = headerHtml() + '<section class="card" style="margin-top:16px"><div class="table-empty">请先选择平台</div></section>';
    refreshIcons();
    return;
  }
  if (isVbCfg()) { renderVb(); return; }
  if (isWaCfg()) { renderWa(); return; }
  const showBound = cfg && cfg.composerShown;
  const showPrompt = showBound && !cfg.boundToSupport;
  document.getElementById('content').innerHTML = `${headerHtml()}
    ${!cfg ? '<section class="card"><div class="table-empty">该产品线下没有开通 Messenger 的 Bot</div></section>' : `
    <div class="mc-grid">
      <div class="mc-main">
        <div id="mc-errs"></div>
        <section class="card">
          <h4 class="card-title">底部菜单（Persistent Menu）</h4>
          <div class="field-hint" style="margin-bottom:10px">Bot 级固定入口，对所有用户、所有对话流相同；仅文字，≤${MS_LIMITS.menuItems} 项，文案 ≤${MS_LIMITS.menuTitle}；菜单为收起状态，用户点开才可见，不要放需要用户注意的引导。点击只做固定路由，不重新匹配策略。</div>
          <div class="mc-list">${itemRows()}</div>
          <button class="btn btn-outline" type="button" onclick="addItem()" ${cfg.items.length >= MS_LIMITS.menuItems ? 'disabled' : ''}>添加菜单项</button>
          <div class="field" style="margin-top:16px">
            <label class="field-label">客服会话中的菜单</label>
            <div class="mc-end-grid">
              <div><input class="input" placeholder="结束会话文案，最多 30 字符" value="${esc(cfg.endText)}" oninput="setText('endText',this.value)" /><div class="counter mc-cnt" id="mc-end-cnt">${cfg.endText.length}/${MS_LIMITS.menuTitle}</div></div>
              <div class="mc-target"><span class="mc-end-lab">结束后进入对话流</span>${endActionHtml(cfg.endAction, 'onEnd(-1,', flowsOfBot())}</div>
            </div>
            <div class="field-hint">仅在用户处于客服会话时显示，且只有这一项；会话结束后恢复上面的底部菜单。用户点击后关闭客服会话、恢复菜单和键盘，再进入下面选择的对话流（必填，只能选对话流）。它不是主菜单里的菜单项。</div>
          </div>
          <div class="field">
            <label class="field-label">客服超时时长（分钟）<span class="req">*</span>${scopeMark(10, 'Messenger 新增「客服超时时长」，默认 20 分钟（5~120），替代固定 10 分钟')}</label>
            <input class="input" id="mc-timeout" type="number" min="5" max="120" step="1" style="max-width:160px" value="${esc(cfg.supportTimeout)}" oninput="setTimeoutVal(this.value)" />
            <div class="field-error" id="err-timeout">${esc(timeoutError(cfg.supportTimeout))}</div>
            <div class="field-hint">超时自动结束客服会话：最后一条消息（用户或坐席）后 N 分钟无新消息，自动关闭会话、通知 Sobot、进入上面的「结束后进入对话流」；替代原固定 10 分钟。默认 20，范围 5~120。</div>
          </div>
        </section>
        <section class="card" style="margin-top:16px">
          <h4 class="card-title">键盘与文字处理</h4>
          <div class="field-hint" style="margin-bottom:12px">控制用户能不能直接打字，以及已绑定用户在没有客服会话时打字怎么办。</div>
          <div class="field">
            <label class="field-label">键盘默认显示</label>
            <div class="radio-group">${radio('mc-show', 1, '开', 'setField(\'composerShown\', true)', cfg.composerShown)}${radio('mc-show', 0, '关', 'setField(\'composerShown\', false)', !cfg.composerShown)}</div>
            <div class="field-hint">开：用户随时可以在输入框打字。<br>关：输入框默认隐藏，用户只能点菜单和按钮；点「开启客服」「分享手机号」或「账号换绑」后才临时显示，结束后自动隐藏。</div>
          </div>
          ${showBound ? `<div class="field">
            <label class="field-label">直接转客服</label>
            <div class="radio-group">${radio('mc-bound', 1, '直接转人工客服', 'setField(\'boundToSupport\', true)', cfg.boundToSupport)}${radio('mc-bound', 0, '先询问，用户确认后再转', 'setField(\'boundToSupport\', false)', !cfg.boundToSupport)}</div>
            <div class="field-hint">直接转：用户一打字就开启客服会话，打的字作为第一条消息发给客服。<br>先询问：机器人先回复下面的「询问消息」，用户点击「转接按钮」才转人工，避免随手打字就占用客服。<br>未绑定的用户不受此影响，打字后按策略匹配进入未绑定对话流。</div>
          </div>` : ''}
          ${showPrompt ? `<div class="field">
            <label class="field-label">询问消息<span class="req">*</span><span class="counter" id="mc-prompt-cnt"> ${cfg.promptText.length}/200</span></label>
            <textarea class="textarea" rows="2" oninput="setText('promptText',this.value)">${esc(cfg.promptText)}</textarea>
            <div class="field-hint">用户打字后，机器人先回复这条消息。请写成问句，并提示用户点击下方按钮，例如：您好，需要为您转接人工客服吗？点击下方按钮即可转接。</div>
          </div>
          <div class="field">
            <label class="field-label">转接按钮文案（快速回复）<span class="req">*</span><span class="counter" id="mc-qrt-cnt"> ${cfg.qrTitle.length}/20</span></label>
            <input class="input" style="max-width:320px" value="${esc(cfg.qrTitle)}" oninput="setText('qrTitle',this.value)" />
            <div class="field-hint">显示在询问消息下方的按钮，例如：转人工客服。用户点击后开启客服会话，并把刚才输入的内容（最近 10 条）一并发给客服。可含 emoji。</div>
            <div class="ms-issue warn" style="margin-top:6px;line-height:1.7">这个按钮是 Messenger 的「快速回复」，和卡片上的按钮不同：<br>① 用户点击后按钮立即消失，按钮上的字会作为一条用户消息出现在聊天里（用户会看到自己“发送”了「${esc(cfg.qrTitle || '转人工客服')}」）；<br>② 用户不点、继续打字时，按钮也会消失，系统会再次发送询问消息和按钮；<br>③ 按钮文案最多 20 字符，只能是文字（可含 emoji）。</div>
          </div>` : ''}
        </section>
        ${rebindBlockHtml()}
      </div>
      <aside class="mc-side"><div class="viber-preview-caption">Messenger 预览</div><div id="mc-preview"></div></aside>
    </div>`}`;
  if (cfg) { renderErrors(); renderPreview(); }
  refreshIcons();
}

document.addEventListener('DOMContentLoaded', () => {
  initShell('msconfig');
  writeQueryFilters(filters);
  loadCfg();
  render();
});
