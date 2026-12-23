/* 对话流编辑器：默认主菜单列表 + 多页面 + 点击后操作 */

let draft = null;
let isNew = false;
let dirty = false;
let pageDraft = null;
let pageIsNew = false;
let pageDirty = false;
let menuDraft = null;
let menuIsNew = false;
let menuDirty = false;
let btnCtx = null;
let btnDraft = null;
let btnDirty = false;
let previewPageId = '';
let editorTab = 'basic';
const BASIC_SAVE_HINT = '请先保存基本信息，再配置页面与底部菜单';

function emptyFlow(pl, bot, platform) {
  const plat = platform || defaultPlatform();
  const menus = menusByScope(pl, bot, plat);
  return {
    id: '',
    name: '',
    productLineId: pl || defaultProductLine(),
    platform: plat,
    botId: bot || defaultBot(pl, plat),
    type: 'normal',
    status: 'offline',
    purpose: '',
    mainMenuId: menus[0]?.id || '',
    firstPageId: '',
    remark: '',
    updatedAt: nowTs(),
    pages: []
  };
}

function emptyPage(order) {
  return makePage('', '', '首页', { order: order || 0, status: 'active' });
}

function emptyMenu(pl, bot, platform) {
  return {
    id: '',
    name: '',
    productLineId: pl,
    platform: platform || draft?.platform || defaultPlatform(),
    botId: bot,
    status: 'active',
    buttons: []
  };
}

function emptyButton(style = 'primary', sort = 1) {
  return makeBtn(nextId('btn'), '', 'Page', { style, sort });
}

function sortedPages(flow) {
  return [...(flow?.pages || [])].sort((a, b) => (a.order || 0) - (b.order || 0) || a.id.localeCompare(b.id));
}

function persistDraftToStore() {
  draft.updatedAt = nowTs();
  if (isNew) {
    if (flowById(draft.id)) return false;
    DB.flows.push(clone(draft));
    isNew = false;
  } else {
    const idx = DB.flows.findIndex(f => f.id === draft.id);
    if (idx < 0) DB.flows.push(clone(draft));
    else DB.flows[idx] = clone(draft);
  }
  saveStore();
  return true;
}

function jumpTargetLabel(btn) {
  if (btn.event === 'Page') {
    const p = pageById(draft, btn.pageId);
    return p ? p.name : (btn.pageId || '页面');
  }
  if (btn.event === 'Url') return 'URL';
  if (btn.event === 'Flow') {
    const f = flowById(btn.flowId);
    return f ? f.name : (btn.flowId || '对话流');
  }
  if (btn.event === 'Event') {
    const ev = evLabel(btn.eventType) || '事件';
    if (btn.eventType === 'SharePhone' && btn.shareAfter) {
      return `${ev} → ${btn.shareAfter === 'Flow' ? jumpTargetLabel({ event: 'Flow', flowId: btn.flowId }) : jumpTargetLabel({ event: 'Page', pageId: btn.pageId })}`;
    }
    return ev;
  }
  if (btn.event === 'Home') {
    const menu = menuById(btn.menuId);
    const name = menu?.name || btn.menuId;
    return name ? `切换底部菜单：${name}` : '切换底部菜单';
  }
  return eventLabel(btn.event);
}

function collectJumps() {
  const jumps = [];
  sortedPages(draft).forEach(p => {
    (p.cardButtons || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0)).forEach((b, i) => {
      jumps.push(`${p.name || p.id} → ${jumpTargetLabel(b)}（卡片按钮${i + 1}）`);
    });
    const menu = p.mainMenuOverrideId === 'none' ? null : menuById(p.mainMenuOverrideId || draft.mainMenuId);
    (menu?.buttons || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0)).forEach((b, i) => {
      jumps.push(`${p.name || p.id} → ${jumpTargetLabel(b)}（菜单按钮${i + 1}）`);
    });
  });
  return jumps;
}

function pageMeta(p) {
  const n = (p.cardButtons || []).length;
  const menu = p.mainMenuOverrideId === 'none' ? null : menuById(p.mainMenuOverrideId || draft.mainMenuId);
  if (isWa()) return waPageMeta(p);
  const parts = [n ? `${n} 个卡片按钮` : '无卡片按钮'];
  if (isMs()) parts.unshift(p.msType === 'text' ? '纯文本' : `${1 + (p.moreCards || []).length} 张卡片`);
  if (isMs() && (p.quickReplies || []).length) parts.push(`${p.quickReplies.length} 个快速回复`);
  if (p.image) parts.push('含图');
  if (p.mainMenuOverrideId === 'none') parts.push('不使用底部菜单');
  else if (p.mainMenuOverrideId) parts.push(`底部菜单：${menu ? menu.name : p.mainMenuOverrideId}`);
  return parts.join(' · ');
}

function botDisplayName() {
  return DB.bots.find(b => b.id === draft.botId)?.botName || 'Bot';
}

function interpolatePreview(text) {
  return String(text || '')
    .replace(/\{nickname\}/g, 'Marvin')
    .replace(/\{memberId\}/g, '10001');
}

function imagePresetLabel(url) {
  return IMAGE_PRESETS.find(i => i.value === url)?.label || (url ? '图片' : '');
}

function ensurePreviewPage() {
  const pages = sortedPages(draft);
  if (!pages.some(p => p.id === previewPageId)) {
    previewPageId = draft.firstPageId || pages[0]?.id || '';
  }
}

function resolvePreviewMenu(page) {
  if (page?.mainMenuOverrideId === 'none') return null;
  if (menuDraft && document.getElementById('menuDrawer')?.classList.contains('open')) return menuDraft;
  return menuById(page?.mainMenuOverrideId || draft.mainMenuId);
}

let simMode = '';

function isMs() { return draft?.platform === 'messenger'; }
function evLabel(v) { return isWa() ? waEventLabel(v) : (isMs() ? msEventLabel(v) : builtinEventLabel(v)); }
function msFlows() { return DB.flows.filter(f => f.platform === 'messenger' && f.productLineId === draft.productLineId && f.botId === draft.botId); }
function previewCaption() { return isWa() ? `WhatsApp 预览${scopeMark(9, '按 WhatsApp 预览：回复按钮 / 列表 / URL / 单卡 / 轮播 / 分享联系方式消息；点「打开菜单」「分享手机号」按钮追加对应消息')}` : (isMs() ? 'Messenger 预览' : 'Viber 预览'); }
function cardBtnLimit(ci) { return isWa() ? waReplyLimit(pageDraft, ci) : (isMs() ? MS_LIMITS.cardButtons : 2); }
function menuBtnLimit() { return isMs() ? MS_LIMITS.menuItems : 6; }
function btnTextLimit() { return btnCtx && btnCtx.source === 'menu' ? MS_LIMITS.menuTitle : MS_LIMITS.btnText; }

function setSim(v) {
  simMode = v || '';
  refreshMainPreview();
  if (document.getElementById('pageDrawer')?.classList.contains('open')) refreshPagePreview();
  if (document.getElementById('menuDrawer')?.classList.contains('open')) refreshMenuPreview();
}

function msCardHtml(title, subtitle, image, buttons) {
  const btns = (buttons || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0));
  return `<div class="ms-card">
    <div class="ms-card-img">${image ? `<img src="${esc(image)}" alt="" onerror="this.style.display='none'">` : ''}<span>${image ? esc(imagePresetLabel(image) || '头图') : '头图 1.91:1'}</span></div>
    <div class="ms-card-body">
      <div class="ms-card-title${title ? '' : ' empty'}">${esc(title || '（暂无标题）')}</div>
      ${subtitle ? `<div class="ms-card-sub">${esc(subtitle)}</div>` : ''}
    </div>
    ${btns.length ? `<div class="ms-card-btns">${btns.map(b => msBtn(b)).join('')}</div>` : ''}
  </div>`;
}

function msBtn(b) {
  const jump = b.event === 'Page' && b.pageId ? `onclick="previewGoPage('${esc(b.pageId)}')"` : rebindClickAttr(b, draft.platform, draft.productLineId, draft.botId);
  return `<button class="ms-card-btn" type="button" ${jump}>${esc(b.text || '按钮')}</button>`;
}

function messengerPreviewHtml(page, menu) {
  const botName = botDisplayName();
  const cfg = getMsCfg(draft.productLineId, draft.botId);
  const menuItems = cfg.items.map(i => esc(i.title || '未命名'));
  const menuTitles = simMode === 'support' ? [`<b class="ms-end">${esc(cfg.endText || '结束会话')}</b>`] : menuItems;
  const composerOn = !!simMode || cfg.composerShown;
  const qrs = simMode === 'support' ? [] : ((page && page.quickReplies) || []);
  const simQr = simMode === 'phone' ? '<button class="ms-qr ms-qr-sys" type="button"><span class="ms-qr-ico">☎</span>分享手机号</button>' : '';
  const qrHtml = (simQr || qrs.length) ? `<div class="ms-qrs">${simQr}${qrs.map(b => `<button class="ms-qr" type="button" ${b.event === 'Page' && b.pageId ? `onclick="previewGoPage('${esc(b.pageId)}')"` : rebindClickAttr(b, draft.platform, draft.productLineId, draft.botId)}>${b.image ? `<span class="ms-qr-ico"><img src="${esc(b.image)}" alt="" onerror="this.style.display='none'">图</span>` : ''}${esc(b.text || '按钮')}</button>`).join('')}</div>` : '';
  const isText = page && page.msType === 'text';
  const textBtns = isText ? (page.cardButtons || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0)) : [];
  const cards = page && !isText ? [
    { title: interpolatePreview(page.text), subtitle: interpolatePreview(page.subtitle), image: page.image, buttons: page.cardButtons },
    ...(page.moreCards || []).map(c => ({ title: interpolatePreview(c.title), subtitle: interpolatePreview(c.subtitle), image: c.image, buttons: c.buttons }))
  ] : [];
  const state = simMode === 'phone' ? '键盘已显示（用户点了分享手机号，可直接回复手机号）'
    : simMode === 'support' ? '键盘已显示（客服会话中，菜单只有「结束会话」）'
    : (cfg.composerShown ? '键盘已显示（Bot 配置：键盘默认显示=开）' : '键盘已隐藏（默认状态）');
  return `
    <div class="ms-sim"><label>模拟用户状态：<select onchange="setSim(this.value)"><option value="">默认（键盘隐藏）</option><option value="phone"${simMode === 'phone' ? ' selected' : ''}>点了分享手机号</option><option value="support"${simMode === 'support' ? ' selected' : ''}>客服会话中</option></select></label></div>
    <div class="viber-chat ms-chat">
      <div class="viber-chat-head ms-head">
        <span class="avatar">${esc((botName || 'B').slice(0, 1).toUpperCase())}</span>
        <div class="meta"><div class="name">${esc(botName)}</div><div class="sub">Messenger · ${esc(page ? (page.name || page.id || '未命名页面') : '未选择页面')}</div></div>
      </div>
      <div class="viber-chat-body">
        ${isText ? `<div class="ms-textmsg"><div class="ms-textbubble">${esc(interpolatePreview(page.text)) || '（暂无内容）'}</div>${textBtns.length ? `<div class="ms-card-btns">${textBtns.map(b => msBtn(b)).join('')}</div>` : ''}</div>` : (page ? `<div class="ms-carousel">${cards.map(c => msCardHtml(c.title, c.subtitle, c.image, c.buttons)).join('')}</div>` : '<div class="viber-empty">选择或添加页面后在此预览 Messenger 效果</div>')}
      </div>
      ${qrHtml}
      <div class="ms-bottom ${composerOn ? 'on' : 'off'}">
        ${composerOn ? '<div class="ms-composer"><span class="ms-plus">＋</span><span class="ms-input">Aa</span><span class="ms-plus">☺</span></div>' : ''}
        <div class="ms-pmenu"${composerOn ? ' style="margin-top:6px"' : ''}>☰ ${menuTitles.join(' · ') || '（无底部菜单）'}</div><div class="ms-state">${state}</div>
      </div>
    </div>
    <div class="ms-note">近似预览，以 Messenger 实际显示为准</div>`;
}

function viberPreviewHtml(page, menu) {
  if (isWa()) return whatsappPreviewHtml(page);
  if (isMs()) return messengerPreviewHtml(page, menu);
  const botName = botDisplayName();
  const kb = menu || resolvePreviewMenu(page);
  const kbBtns = (kb?.buttons || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0));
  const cards = (page?.cardButtons || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0));
  const text = interpolatePreview(page?.text || '');
  const imgLabel = page?.image ? imagePresetLabel(page.image) : '';
  const pageName = page?.name || page?.id || '未命名页面';

  const kbHtml = kbBtns.length
    ? `<div class="viber-keyboard">
        ${chunkButtons(kbBtns, 2).map(row => `<div class="viber-kb-row${row.length === 1 ? ' single' : ''}">${row.map(b => viberKbBtn(b)).join('')}</div>`).join('')}
      </div>`
    : '';

  return `
    <div class="viber-chat">
      <div class="viber-chat-head">
        <span class="avatar">${esc((botName || 'B').slice(0, 1).toUpperCase())}</span>
        <div class="meta">
          <div class="name">${esc(botName)}</div>
          <div class="sub">${esc(page ? pageName : '未选择页面')}</div>
        </div>
      </div>
      <div class="viber-chat-body">
        ${page ? `
          <div class="viber-msg">
            <div class="viber-bubble">
              ${page.image ? `<div class="viber-img"><img src="${esc(page.image)}" alt="" onerror="this.style.display='none'"><span>${esc(imgLabel)}</span></div>` : ''}
              <div class="viber-text${text ? '' : ' empty'}">${esc(text || '（暂无文本）')}</div>
              ${cards.length ? `<div class="viber-card-btns">${cards.map(b => viberCardBtn(b)).join('')}</div>` : ''}
            </div>
          </div>` : '<div class="viber-empty">选择或添加页面后在此预览 Viber 效果</div>'}
      </div>
      ${kbHtml}
    </div>`;
}

function viberCardBtn(b) {
  const isPrimary = (b.style || 'primary') === 'primary';
  const jump = b.event === 'Page' && b.pageId ? `onclick="previewGoPage('${esc(b.pageId)}')"` : rebindClickAttr(b, draft.platform, draft.productLineId, draft.botId);
  return `<button class="viber-card-btn ${isPrimary ? 'primary' : 'secondary'}" type="button" ${jump}>${esc(b.text || '按钮')}</button>`;
}

function viberKbBtn(b) {
  const jump = b.event === 'Page' && b.pageId ? `onclick="previewGoPage('${esc(b.pageId)}')"` : rebindClickAttr(b, draft.platform, draft.productLineId, draft.botId);
  if (b.image) {
    return `<button class="viber-kb-btn" type="button" ${jump}><span class="viber-kb-icon"><img src="${esc(b.image)}" alt="" onerror="this.style.display='none'"><span>图</span></span></button>`;
  }
  return `<button class="viber-kb-btn" type="button" ${jump}><span>${esc(b.text || '按钮')}</span></button>`;
}

function chunkButtons(list, size) {
  const rows = [];
  for (let i = 0; i < list.length; i += size) rows.push(list.slice(i, i + size));
  return rows;
}

function previewGoPage(pageId) {
  if (!pageById(draft, pageId)) return;
  previewPageId = pageId;
  refreshMainPreview();
  document.querySelectorAll('.page-list-item').forEach(el => {
    el.classList.toggle('selected', el.dataset.pageId === pageId);
  });
}

function selectPreviewPage(id) {
  previewPageId = id;
  refreshMainPreview();
  document.querySelectorAll('.page-list-item').forEach(el => {
    el.classList.toggle('selected', el.dataset.pageId === id);
  });
}

function refreshMainPreview() {
  const host = document.getElementById('flow-preview-host');
  if (!host) return;
  ensurePreviewPage();
  host.innerHTML = viberPreviewHtml(pageById(draft, previewPageId));
}

function refreshPagePreview() {
  if (pageDraft) { syncPageForm(); updatePageErrors(); }
  const host = document.getElementById('page-preview-host');
  if (host) host.innerHTML = viberPreviewHtml(pageDraft);
}

function refreshMenuPreview() {
  if (menuDraft) syncMenuForm();
  const host = document.getElementById('menu-preview-host');
  if (!host) return;
  const page = pageById(draft, previewPageId) || sortedPages(draft)[0] || emptyPage(0);
  host.innerHTML = viberPreviewHtml(page, menuDraft);
}

function msIssues() {
  if (!isMs()) return [];
  const out = [];
  const L = MS_LIMITS;
  const chkBtns = (where, list) => {
    if ((list || []).length > L.cardButtons) out.push({ level: 'err', text: `${where}：卡片按钮最多 ${L.cardButtons} 个（当前 ${list.length}）` });
    (list || []).forEach(b => { if ((b.text || '').length > L.btnText) out.push({ level: 'err', text: `${where}：按钮「${b.text}」文案超过 ${L.btnText} 字符` }); });
  };
  sortedPages(draft).forEach(p => {
    const nm = p.name || p.id;
    if (p.msType === 'text') {
      const len = (p.text || '').length, nb = (p.cardButtons || []).length;
      if (len > L.textMsg) out.push({ level: 'err', text: `${nm}：纯文本超过 ${L.textMsg} 字符` });
      else if (nb && len > L.textWithBtn) out.push({ level: 'err', text: `${nm}：纯文本带按钮时最多 ${L.textWithBtn} 字符（当前 ${len}）` });
      chkBtns(nm, p.cardButtons);
      return;
    }
    const total = 1 + (p.moreCards || []).length;
    if (total > L.cards) out.push({ level: 'err', text: `${nm}：卡片最多 ${L.cards} 张（当前 ${total}）` });
    if ((p.text || '').length > L.cardTitle) out.push({ level: 'err', text: `${nm}：卡片标题超过 ${L.cardTitle} 字符` });
    if ((p.subtitle || '').length > L.cardSubtitle) out.push({ level: 'err', text: `${nm}：卡片副标题超过 ${L.cardSubtitle} 字符` });
    chkBtns(nm, p.cardButtons);
    (p.moreCards || []).forEach((c, i) => {
      if ((c.title || '').length > L.cardTitle) out.push({ level: 'err', text: `${nm} 卡片${i + 2}：标题超过 ${L.cardTitle} 字符` });
      if ((c.subtitle || '').length > L.cardSubtitle) out.push({ level: 'err', text: `${nm} 卡片${i + 2}：副标题超过 ${L.cardSubtitle} 字符` });
      chkBtns(`${nm} 卡片${i + 2}`, c.buttons);
    });
  });
  sortedPages(draft).forEach(p => {
    const q = p.quickReplies || [];
    const nm = p.name || p.id;
    if (q.length > L.quickReplies) out.push({ level: 'err', text: `${nm}：快速回复最多 ${L.quickReplies} 个（当前 ${q.length}）` });
    q.forEach(b => {
      if ((b.text || '').length > L.btnText) out.push({ level: 'err', text: `${nm}：快速回复「${b.text}」文案超过 ${L.btnText} 字符` });
      if (b.event === 'Url') out.push({ level: 'err', text: `${nm}：快速回复「${b.text}」不支持 URL，请改用卡片按钮或底部菜单` });
    });
  });
  return out;
}

function issuesBannerHtml() {
  if (isWa()) return waIssuesBannerHtml();
  const list = msIssues();
  if (!isMs()) return '';
  if (!list.length) return '<div class="ms-issues ok">Messenger 渠道校验通过</div>';
  return `<div class="ms-issues"><div class="ms-issues-title">Messenger 渠道校验：${list.filter(i => i.level === 'err').length} 项超限，${list.filter(i => i.level === 'warn').length} 项提示</div>${list.map(i => `<div class="ms-issue ${i.level}">${i.level === 'err' ? '超限' : '提示'}　${esc(i.text)}</div>`).join('')}</div>`;
}

function syncHeaderFields() {
  if (!draft) return;
  const nameEl = document.getElementById('f-name');
  if (nameEl) draft.name = nameEl.value.trim();
  const plEl = document.getElementById('f-pl');
  if (plEl) draft.productLineId = plEl.value || draft.productLineId;
  const platEl = document.getElementById('f-platform');
  if (platEl) draft.platform = platEl.value || draft.platform || defaultPlatform();
  const botEl = document.getElementById('f-bot');
  if (botEl) draft.botId = botEl.value || draft.botId;
  const firstEl = document.getElementById('f-first');
  if (firstEl) draft.firstPageId = firstEl.value || '';
  const remarkEl = document.getElementById('f-remark');
  if (remarkEl) draft.remark = remarkEl.value.trim();
}

function switchEditorTab(tab) {
  if (isNew && tab !== 'basic') {
    showToast(BASIC_SAVE_HINT, 'err');
    return;
  }
  syncHeaderFields();
  editorTab = tab;
  renderEditor();
}

function requireSavedBasic() {
  if (!isNew) return true;
  showToast(BASIC_SAVE_HINT, 'err');
  return false;
}

function onEditorPlChange() {
  if (!isNew) return;
  dirty = true;
  draft.productLineId = document.getElementById('f-pl').value;
  draft.platform = pickPlatform(draft.productLineId, draft.platform || defaultPlatform(), false);
  draft.botId = defaultBot(draft.productLineId, draft.platform);
  const menus = menusByScope(draft.productLineId, draft.botId, draft.platform);
  draft.mainMenuId = menus[0]?.id || '';
  renderEditor();
}

function onEditorBotChange() {
  dirty = true;
  draft.botId = document.getElementById('f-bot').value;
  const menus = menusByScope(draft.productLineId, draft.botId, draft.platform);
  if (!menus.some(m => m.id === draft.mainMenuId)) draft.mainMenuId = menus[0]?.id || '';
  renderEditor();
}

function onEditorPlatformChange() {
  dirty = true;
  if (isNew) draft.productLineId = document.getElementById('f-pl')?.value || draft.productLineId;
  draft.platform = document.getElementById('f-platform').value;
  draft.botId = defaultBot(draft.productLineId, draft.platform);
  const menus = menusByScope(draft.productLineId, draft.botId, draft.platform);
  draft.mainMenuId = menus[0]?.id || '';
  renderEditor();
}

function scopedMenus() {
  return menusByScope(draft.productLineId, draft.botId, draft.platform);
}

function setMainMenu(id) {
  syncHeaderFields();
  draft.mainMenuId = id;
  dirty = true;
  renderEditor();
}

function copyMenu(id) {
  if (!requireSavedBasic()) return;
  const src = menuById(id);
  if (!src) return;
  const copy = clone(src);
  copy.id = nextId('menu');
  const name = `${src.name || '菜单'} 副本`;
  copy.name = name.length > 30 ? name.slice(0, 30) : name;
  copy.buttons = (copy.buttons || []).map(b => ({ ...b, id: nextId('btn') }));
  DB.menus.push(copy);
  saveStore();
  renderEditor();
  showToast('底部菜单已复制');
}

function menuUsedByOtherFlow(id) {
  return DB.flows.some(f => f.id !== draft.id && (
    f.mainMenuId === id ||
    (f.pages || []).some(p => p.mainMenuOverrideId === id)
  ));
}

async function deleteMenu(id) {
  if (!requireSavedBasic()) return;
  if (id === draft.mainMenuId) {
    showToast('当前主菜单不可删除，请先设置其他主菜单', 'err');
    return;
  }
  if (menuUsedByOtherFlow(id)) {
    showToast('该底部菜单被其他对话流使用，无法删除', 'err');
    return;
  }
  const menu = menuById(id);
  if (!menu) return;
  const ok = await confirmModal({ title: `确认删除底部菜单 ${menu.name || menu.id}？`, confirmText: '确认删除' });
  if (!ok) return;
  DB.menus = DB.menus.filter(m => m.id !== id);
  let touched = false;
  (draft.pages || []).forEach(p => {
    if (p.mainMenuOverrideId === id) {
      p.mainMenuOverrideId = '';
      touched = true;
    }
    (p.cardButtons || []).forEach(b => {
      if (b.menuId === id) {
        b.menuId = '';
        touched = true;
      }
    });
  });
  DB.menus.forEach(m => (m.buttons || []).forEach(b => {
    if (b.menuId === id) b.menuId = '';
  }));
  saveStore();
  if (touched && !isNew) persistDraftToStore();
  dirty = touched;
  renderEditor();
  showToast('底部菜单已删除');
}

function setFirstPage(id) {
  syncHeaderFields();
  if (!pageById(draft, id)) return;
  draft.firstPageId = id;
  dirty = true;
  renderEditor();
}

function bindSortableList(containerSel, itemSel, onReorder) {
  const container = document.querySelector(containerSel);
  if (!container) return;
  let dragEl = null;
  container.querySelectorAll(itemSel).forEach(el => {
    el.draggable = true;
    el.addEventListener('dragstart', e => {
      if (e.target.closest('button, a, input, select, textarea')) {
        e.preventDefault();
        return;
      }
      dragEl = el;
      el.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', el.dataset.id || '');
    });
    el.addEventListener('dragend', () => {
      if (dragEl) dragEl.classList.remove('dragging');
      const ids = [...container.querySelectorAll(itemSel)].map(x => x.dataset.id).filter(Boolean);
      dragEl = null;
      if (typeof onReorder === 'function') onReorder(ids);
    });
    el.addEventListener('dragover', e => {
      e.preventDefault();
      const over = e.currentTarget;
      if (!dragEl || over === dragEl) return;
      const rect = over.getBoundingClientRect();
      const before = e.clientY < rect.top + rect.height / 2;
      over.parentNode.insertBefore(dragEl, before ? over : over.nextSibling);
    });
    el.addEventListener('drop', e => e.preventDefault());
  });
}

function sameIds(a, b) {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

function reorderMenuButtons(ids) {
  const current = menuButtons().map(b => b.id);
  if (sameIds(ids, current)) return;
  const map = Object.fromEntries((menuDraft.buttons || []).map(b => [b.id, b]));
  menuDraft.buttons = ids.map((id, i) => {
    const b = map[id];
    if (b) b.sort = i + 1;
    return b;
  }).filter(Boolean);
  menuDirty = true;
  renderMenuDrawer();
}

function uploadFieldHtml(inputId, value) {
  const has = !!value;
  return `<div class="upload-field">
    <input type="file" id="${inputId}" accept="${isWa() ? 'image/jpeg,image/png,image/gif' : 'image/jpeg,image/png'}" hidden onchange="onImageFileChange('${inputId}')" />
    <button type="button" class="upload-preview${has ? ' has-file' : ''}" onclick="document.getElementById('${inputId}').click()">
      ${has ? `<img src="${esc(value)}" alt="">` : `<span>${isWa() ? '点击上传 jpg / png，≤5MB' : '点击上传 JPEG/PNG ≤500KB'}</span>`}
    </button>
    ${has ? `<button type="button" class="link-btn" onclick="clearUploadedImage('${inputId}')">移除</button>` : ''}
  </div>`;
}

function readImageFile(file, done) {
  if (!file) return;
  if (isWa() && /^image\/(jpeg|png|gif)$/.test(file.type)) {
    if (file.size > 5 * 1024 * 1024) { showToast('图片需 ≤5MB', 'err'); return; }
    const r = new FileReader();
    r.onload = () => done(r.result);
    r.readAsDataURL(file);
    return;
  }
  if (!/^image\/(jpeg|png)$/.test(file.type)) {
    showToast('仅支持 JPEG/PNG', 'err');
    return;
  }
  if (file.size > 500 * 1024) {
    showToast('图片需 ≤500KB', 'err');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => done(reader.result);
  reader.readAsDataURL(file);
}

function onImageFileChange(inputId) {
  const input = document.getElementById(inputId);
  const file = input?.files?.[0];
  readImageFile(file, dataUrl => {
    if (inputId === 'pg-image') {
      if (isMs() || isWa()) syncPageForm();
      pageDraft.image = dataUrl;
      pageDirty = true;
      renderPageDrawer();
    } else if (inputId.startsWith('pg-mc-img-')) {
      syncPageForm();
      pageDraft.moreCards[Number(inputId.slice(10))].image = dataUrl;
      pageDirty = true;
      renderPageDrawer();
    } else if (inputId === 'bt-end-image') {
      syncBtnDraftFromForm();
      btnDraft.endImage = dataUrl;
      btnDirty = true;
      renderButtonDrawer();
    } else if (inputId === 'bt-image') {
      syncBtnDraftFromForm();
      btnDraft.image = dataUrl;
      if (!isMs()) btnDraft.text = '';
      btnDirty = true;
      renderButtonDrawer();
    }
  });
}

function clearUploadedImage(inputId) {
  if (inputId === 'pg-image') {
    if (isMs() || isWa()) syncPageForm();
    pageDraft.image = '';
    pageDirty = true;
    renderPageDrawer();
  } else if (inputId.startsWith('pg-mc-img-')) {
    syncPageForm();
    pageDraft.moreCards[Number(inputId.slice(10))].image = '';
    pageDirty = true;
    renderPageDrawer();
  } else if (inputId === 'bt-end-image') {
    syncBtnDraftFromForm();
    btnDraft.endImage = '';
    btnDirty = true;
    renderButtonDrawer();
  } else if (inputId === 'bt-image') {
    syncBtnDraftFromForm();
    btnDraft.image = '';
    btnDirty = true;
    renderButtonDrawer();
  }
}

function renderEditor() {
  const scopeLocked = !isNew;
  const pages = sortedPages(draft);
  const menus = scopedMenus();
  const locked = isNew;
  const dis = locked ? 'disabled' : '';
  const lockHint = locked ? `<p class="editor-lock-hint">${BASIC_SAVE_HINT}</p>` : '';
  ensurePreviewPage();
  const basicPane = `
    <section class="card">
      <h4 class="card-title">基本信息</h4>
      <div class="field">
        <label class="field-label">产品线<span class="req">*</span>${scopeMark(6, '新建对话流：产品线-平台-Bot 三级联动，平台新增 WhatsApp（进入 WhatsApp 页面编辑）')}</label>
        <select class="select" id="f-pl" ${scopeLocked ? 'disabled' : ''} onchange="onEditorPlChange()">${productLineOptions(draft.productLineId)}</select>
      </div>
      <div class="field">
        <label class="field-label">平台<span class="req">*</span></label>
        <select class="select" id="f-platform" ${scopeLocked ? 'disabled' : ''} onchange="onEditorPlatformChange()">${platformOptions(draft.platform || defaultPlatform(), draft.productLineId)}</select>
      </div>
      <div class="field">
        <label class="field-label">Bot<span class="req">*</span></label>
        <select class="select" id="f-bot" ${scopeLocked ? 'disabled' : ''} onchange="onEditorBotChange()">${botOptions(draft.productLineId, draft.botId, draft.platform)}</select>
      </div>
      <div class="field">
        <label class="field-label">对话流名称<span class="req">*</span></label>
        <input class="input" id="f-name" maxlength="30" placeholder="请输入对话流名称" value="${esc(draft.name)}" />
      </div>
      <div class="field">
        <label class="field-label">备注</label>
        <textarea class="textarea" id="f-remark" maxlength="500" placeholder="请输入备注">${esc(draft.remark || '')}</textarea>
      </div>
    </section>`;
  const pagesPane = `
    <section class="card">
      ${lockHint}
      <div class="section-toolbar">
        <h4 class="card-title" style="margin:0">页面列表</h4>
        <button class="btn btn-primary" type="button" ${dis} onclick="openPageEdit(null)">
          <i data-lucide="plus"></i>添加页面
        </button>
      </div>
      <div class="page-list">
        ${pages.length ? pages.map(p => `
          <div class="page-list-item${p.id === previewPageId ? ' selected' : ''}" data-page-id="${esc(p.id)}" onclick="selectPreviewPage('${esc(p.id)}')">
            <div class="grow">
              <div class="title">${p.id === draft.firstPageId ? '<span class="tag tag-primary">首屏</span> ' : ''}${esc(p.name || p.id)} <span class="tag tag-gray">${esc(p.id)}</span></div>
              <div class="meta">${esc(pageMeta(p))}</div>
            </div>
            <div class="page-list-ops" onclick="event.stopPropagation()">
              <button class="link-btn" type="button" ${dis} onclick="openPageEdit('${esc(p.id)}')">编辑</button>
              <button class="link-btn" type="button" ${p.id === draft.firstPageId || locked ? 'disabled' : ''} onclick="setFirstPage('${esc(p.id)}')">设为首屏</button>
              <button class="link-btn" type="button" ${dis} onclick="copyPage('${esc(p.id)}')">复制</button>
              <button class="link-btn link-btn-danger" type="button" ${pages.length <= 1 || locked ? 'disabled' : ''} onclick="deletePage('${esc(p.id)}')">删除</button>
            </div>
          </div>`).join('') : '<div class="table-empty">暂无页面，请添加</div>'}
      </div>
    </section>`;
  const menusPane = `
    <section class="card">
      ${lockHint}
      <div class="section-toolbar">
        <h4 class="card-title" style="margin:0">底部菜单</h4>
        <button class="btn btn-outline" type="button" ${dis} onclick="openMenuEdit(null)">
          <i data-lucide="plus"></i>新建底部菜单
        </button>
      </div>
      <div class="table-scroll">
        <table class="table table-nowrap menu-pick-table">
          <thead>
            <tr>
              <th>菜单名称</th>
              <th>编辑</th>
              <th>设为主菜单</th>
              <th>复制</th>
              <th>删除</th>
            </tr>
          </thead>
          <tbody>
            ${menus.length ? menus.map(m => {
              const isMain = m.id === draft.mainMenuId;
              return `<tr>
                <td>${esc(m.name || m.id)}${isMain ? '<span class="main-menu-mark" title="当前主菜单"><i data-lucide="house"></i></span>' : ''}</td>
                <td><button class="link-btn" type="button" ${dis} onclick="openMenuEdit('${esc(m.id)}')">编辑</button></td>
                <td><button class="link-btn" type="button" ${isMain || locked ? 'disabled' : ''} onclick="setMainMenu('${esc(m.id)}')">设为主菜单</button></td>
                <td><button class="link-btn" type="button" ${dis} onclick="copyMenu('${esc(m.id)}')">复制</button></td>
                <td><button class="link-btn link-btn-danger" type="button" ${isMain || locked ? 'disabled' : ''} onclick="deleteMenu('${esc(m.id)}')">删除</button></td>
              </tr>`;
            }).join('') : `<tr><td colspan="5"><div class="table-empty">暂无底部菜单</div></td></tr>`}
          </tbody>
        </table>
      </div>
    </section>`;
  const pane = !isNew && editorTab === 'pages' ? pagesPane : (!isNew && editorTab === 'menus' && !isMs() && !isWa() ? menusPane : basicPane);
  document.getElementById('content').innerHTML = `
    <div class="flow-editor-head">
      <div>
        <h1>对话流编辑${draft.name ? ` · ${esc(draft.name)}` : ''}</h1>
        <p class="page-desc" style="margin:4px 0 0">${statusTag(draft.status)}</p>
      </div>
      <div class="page-header-actions">
        <button class="btn btn-outline" type="button" onclick="goBack()">返回列表</button>
        <button class="btn btn-primary" type="button" onclick="saveFlow()">保存</button>
      </div>
    </div>
    <div class="flow-editor-grid">
      <aside class="viber-preview-col">
        <div class="viber-preview-caption">${previewCaption()}</div>
        <div id="flow-preview-host">${viberPreviewHtml(pageById(draft, previewPageId))}</div>
      </aside>
      <div class="flow-editor-main">
        ${issuesBannerHtml()}
        <div class="tabs">
          <button class="tab${editorTab === 'basic' || isNew ? ' active' : ''}" type="button" onclick="switchEditorTab('basic')">基本信息</button>
          ${isNew ? '' : `<button class="tab${editorTab === 'pages' ? ' active' : ''}" type="button" onclick="switchEditorTab('pages')">页面列表</button>
          ${isMs() || isWa() ? '' : `<button class="tab${editorTab === 'menus' ? ' active' : ''}" type="button" onclick="switchEditorTab('menus')">底部菜单</button>`}`}
        </div>
        ${pane}
      </div>
    </div>`;
  bindEditorDirty();
  refreshIcons();
}

function bindEditorDirty() {
  const root = document.getElementById('content');
  if (!root) return;
  root.querySelectorAll('input, select, textarea').forEach(el => {
    el.addEventListener('input', () => { dirty = true; });
    el.addEventListener('change', () => { dirty = true; syncHeaderFields(); refreshMainPreview(); });
  });
}

function nextFlowId() {
  let id = nextId('flow');
  while (flowById(id)) id = nextId('flow');
  return id;
}

function nextPageId() {
  let id = nextId('page');
  while ((draft.pages || []).some(p => p.id === id)) id = nextId('page');
  return id;
}

function saveFlow() {
  syncHeaderFields();
  const msErrs = (isWa() ? waIssues() : msIssues()).filter(i => i.level === 'err');
  if (msErrs.length) {
    showToast(`存在 ${msErrs.length} 项超限，无法保存：${msErrs[0].text}`, 'err');
    return;
  }
  if (isNew && !draft.id) draft.id = nextFlowId();
  if (!draft.name) {
    showToast('请填写对话流名称', 'err');
    return;
  }
  if (!draft.productLineId) {
    showToast('请选择产品线', 'err');
    return;
  }
  if (!draft.botId) {
    showToast('请选择 Bot', 'err');
    return;
  }
  if (isNew && flowById(draft.id)) {
    draft.id = nextFlowId();
  }
  const creating = isNew;
  if (creating) ensureDefaultFlowStructure();
  if (!persistDraftToStore()) {
    showToast('保存失败', 'err');
    return;
  }
  dirty = false;
  showToast(creating ? '保存成功，已自动创建默认首页与底部菜单' : '保存成功');
  if (creating) editorTab = 'pages';
  history.replaceState(null, '', `flow-editor.html?id=${encodeURIComponent(draft.id)}`);
  renderEditor();
}

function ensureDefaultFlowStructure() {
  if (!(draft.pages || []).length) {
    let pageId = 'page_home';
    let n = 2;
    while ((draft.pages || []).some(p => p.id === pageId)) {
      pageId = `page_home${n}`;
      n += 1;
    }
    draft.pages = [makePage(pageId, '首页', '首页', { order: 0, status: 'active' })];
    draft.firstPageId = pageId;
    previewPageId = pageId;
  }
  const menu = emptyMenu(draft.productLineId, draft.botId, draft.platform);
  menu.id = nextId('menu');
  menu.name = `${draft.name} 主菜单`;
  DB.menus.push(menu);
  draft.mainMenuId = menu.id;
}

async function goBack() {
  syncHeaderFields();
  if (dirty) {
    const ok = await confirmModal({ title: '确认离开？', message: '有未保存的改动', confirmText: '确认离开', danger: false });
    if (!ok) return;
  }
  location.href = 'flows.html';
}

function copyPage(id) {
  const src = pageById(draft, id);
  if (!src) return;
  const copy = clone(src);
  let newId = `${src.id}_copy`;
  let n = 2;
  while (pageById(draft, newId)) {
    newId = `${src.id}_copy${n}`;
    n += 1;
  }
  copy.id = newId;
  copy.name = `${src.name} 副本`;
  copy.order = Math.max(-1, ...sortedPages(draft).map(p => p.order || 0)) + 1;
  copy.cardButtons = (copy.cardButtons || []).map((b, i) => ({ ...b, id: nextId('cb') || `cb_${Date.now()}_${i}` }));
  draft.pages.push(copy);
  dirty = true;
  previewPageId = copy.id;
  renderEditor();
  showToast('页面已复制到草稿');
}

async function deletePage(id) {
  if (sortedPages(draft).length <= 1) {
    showToast('至少保留 1 个页面', 'err');
    return;
  }
  const ok = await confirmModal({ title: '确认删除该页面？', confirmText: '确认删除' });
  if (!ok) return;
  draft.pages = draft.pages.filter(p => p.id !== id);
  if (draft.firstPageId === id) draft.firstPageId = sortedPages(draft)[0]?.id || '';
  if (previewPageId === id) previewPageId = draft.firstPageId;
  dirty = true;
  renderEditor();
}

function openPageEdit(id) {
  if (!requireSavedBasic()) return;
  syncHeaderFields();
  pageIsNew = !id;
  pageDirty = false;
  pageDraft = id ? clone(pageById(draft, id)) : emptyPage(Math.max(-1, ...sortedPages(draft).map(p => p.order || 0)) + 1);
  if (id) previewPageId = id;
  document.getElementById('pageDrawerTitle').textContent = id ? '编辑页面' : '添加页面';
  renderPageDrawer();
  openDrawer('pageDrawer');
}

function renderPageDrawer() {
  const p = pageDraft;
  const body = document.getElementById('pageDrawerBody');
  body.className = 'drawer-body drawer-body--split';
  body.innerHTML = `
    <div class="detail-preview viber-preview-pane">
      <div class="viber-preview-caption">${previewCaption()}</div>
      <div id="page-preview-host">${viberPreviewHtml(p)}</div>
    </div>
    <div class="detail-main" id="page-form-host">
    <div class="field">
      <label class="field-label">Bot</label>
      <input class="input" disabled value="${esc(DB.bots.find(b => b.id === draft.botId)?.botName || draft.botId || '-')}" />
    </div>
    <div class="field">
      <label class="field-label">对话流</label>
      <input class="input" disabled value="${esc(draft.name || draft.id || '当前对话流')}" />
    </div>
    <div class="field">
      <label class="field-label">页面名称<span class="req">*</span></label>
      <input class="input" id="pg-name" maxlength="30" placeholder="请输入页面名称" value="${esc(p.name)}" />
    </div>
    ${isWa() ? waPageFieldsHtml(p) : isMs() ? msCardFieldsHtml(p) : `<div class="field">
      <label class="field-label">图片</label>
      ${uploadFieldHtml('pg-image', p.image)}
    </div>
    <div class="field">
      <label class="field-label">文本</label>
      <textarea class="textarea" id="pg-text" maxlength="2000" placeholder="请输入页面文本内容，支持 {nickname} 等占位符">${esc(p.text || '')}</textarea>
    </div>
    <div class="field">
      <label class="field-label">卡片按钮（≤2，文案 / 主次 / 点击后操作）</label>
      <div class="btn-list" id="pg-cards">${renderCardRows()}</div>
      <button class="btn btn-outline" type="button" ${(p.cardButtons || []).length >= 2 ? 'disabled' : ''} onclick="addCardButton()">添加卡片按钮</button>
    </div>`}
    ${isMs() ? `<div class="field">
      <label class="field-label">快速回复 Quick Replies（≤${MS_LIMITS.quickReplies}，文案 ≤${MS_LIMITS.btnText}，可选小图标）</label>
      <div class="btn-list" id="pg-qrs">${renderQrRows()}</div>
      <button class="btn btn-outline" type="button" ${(p.quickReplies || []).length >= MS_LIMITS.quickReplies ? 'disabled' : ''} onclick="addQr()">添加快速回复</button>
      <div class="field-hint">点击一个后整组消失；不支持 URL（需要链接请用卡片按钮；底部菜单在 Messenger Bot 配置页）</div>
    </div>` : ''}
    ${isMs() || isWa() ? '' : `    <div class="field">
      <label class="field-label">底部菜单</label>
      <select class="select" id="pg-menu" data-prev="${esc(p.mainMenuOverrideId || '')}" onfocus="this.dataset.prev=this.value" onchange="onPgMenuChange(this)">
        <option value="">使用对话流默认底部菜单</option>
        <option value="none"${p.mainMenuOverrideId === 'none' ? ' selected' : ''}>不使用底部菜单</option>
        ${menuOptions(draft.productLineId, draft.botId, p.mainMenuOverrideId, draft.platform)}
        <option value="__new__">+ 新建底部菜单…</option>
      </select>
    </div>
`}
    <div class="field">
      <label class="field-label">状态<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="pg-status" value="active"${p.status !== 'disabled' ? ' checked' : ''}> 启用</label>
        <label><input type="radio" name="pg-status" value="disabled"${p.status === 'disabled' ? ' checked' : ''}> 停用</label>
      </div>
    </div>
    <div class="field">
      <label class="field-label">是否需要绑定</label>
      <div class="radio-group">
        <label><input type="radio" name="pg-bind" value="yes"${p.needBind ? ' checked' : ''}> 是</label>
        <label><input type="radio" name="pg-bind" value="no"${p.needBind ? '' : ' checked'}> 否</label>
      </div>
    </div>
    </div>`;
  const form = document.getElementById('page-form-host');
  if (form) {
    form.oninput = () => { pageDirty = true; refreshPagePreview(); };
    form.onchange = () => { pageDirty = true; refreshPagePreview(); };
  }
  updatePageErrors();
  refreshIcons();
}

function setPageType(v) {
  syncPageForm();
  pageDraft.msType = v;
  pageDirty = true;
  renderPageDrawer();
}

function msTextFieldsHtml(p) {
  return `
    <div class="field">
      <label class="field-label">文本内容<span class="req">*</span><span class="counter" id="cnt-pg-text"></span></label>
      <textarea class="textarea" id="pg-text" rows="6" placeholder="支持 {nickname} 等占位符">${esc(p.text || '')}</textarea>
      <div class="field-error" id="err-pg-text"></div>
      <div class="field-hint">不带按钮时最多 ${MS_LIMITS.textMsg} 字符；带按钮时最多 ${MS_LIMITS.textWithBtn} 字符（Messenger 的带按钮文本消息上限）</div>
    </div>
    <div class="field">
      <label class="field-label">按钮（≤${MS_LIMITS.cardButtons}，文案 ≤${MS_LIMITS.btnText} / 点击后操作）</label>
      <div class="btn-list" id="pg-cards">${renderCardRows(0)}</div>
      <button class="btn btn-outline" type="button" ${(p.cardButtons || []).length >= MS_LIMITS.cardButtons ? 'disabled' : ''} onclick="addCardButton(0)">添加按钮</button>
    </div>`;
}

function msCardFieldsHtml(p) {
  const typeSel = `<div class="field">
      <label class="field-label">消息类型<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="pg-type" ${p.msType !== 'text' ? 'checked' : ''} onchange="setPageType('card')"> 卡片（图文，可多张轮播）</label>
        <label><input type="radio" name="pg-type" ${p.msType === 'text' ? 'checked' : ''} onchange="setPageType('text')"> 纯文本</label>
      </div>
    </div>`;
  if (p.msType === 'text') return typeSel + msTextFieldsHtml(p);
  const more = p.moreCards || [];
  const total = 1 + more.length;
  return typeSel + `
    <div class="field">
      <label class="field-label">卡片 1 · 头图</label>
      ${uploadFieldHtml('pg-image', p.image)}
      <div class="field-hint">建议比例 1.91:1，非该比例将被平台裁剪或缩放；GIF 不会播放动画</div>
    </div>
    <div class="field">
      <label class="field-label">卡片标题<span class="counter" id="cnt-pg-text"></span></label>
      <input class="input" id="pg-text" placeholder="最多 80 字符，支持 {nickname} 等占位符" value="${esc(p.text || '')}" />
      <div class="field-error" id="err-pg-text"></div>
    </div>
    <div class="field">
      <label class="field-label">卡片副标题<span class="counter" id="cnt-pg-subtitle"></span></label>
      <input class="input" id="pg-subtitle" placeholder="最多 80 字符" value="${esc(p.subtitle || '')}" />
      <div class="field-error" id="err-pg-subtitle"></div>
    </div>
    <div class="field">
      <label class="field-label">卡片 1 · 按钮（≤3，文案 ≤20 / 点击后操作）</label>
      <div class="btn-list" id="pg-cards">${renderCardRows(0)}</div>
      <button class="btn btn-outline" type="button" ${(p.cardButtons || []).length >= MS_LIMITS.cardButtons ? 'disabled' : ''} onclick="addCardButton(0)">添加卡片按钮</button>
    </div>
    <div class="field">
      <label class="field-label">更多卡片（横向轮播，共 ≤10 张，当前 ${total} 张）</label>
      ${more.map((c, i) => `
        <div class="ms-more-card">
          <div class="ms-more-head"><b>卡片 ${i + 2}</b><button class="link-btn link-btn-danger" type="button" onclick="deleteMoreCard(${i})">删除卡片</button></div>
          <div class="field"><label class="field-label">头图</label>${uploadFieldHtml('pg-mc-img-' + i, c.image)}</div>
          <div class="field"><label class="field-label">标题<span class="counter" id="cnt-mc-title-${i}"></span></label><input class="input" data-mc="title" data-i="${i}" placeholder="最多 80 字符" value="${esc(c.title || '')}" /></div>
          <div class="field"><label class="field-label">副标题<span class="counter" id="cnt-mc-subtitle-${i}"></span></label><input class="input" data-mc="subtitle" data-i="${i}" placeholder="最多 80 字符" value="${esc(c.subtitle || '')}" /></div>
          <div class="field"><label class="field-label">按钮（≤3）</label>
            <div class="btn-list">${renderCardRows(i + 1)}</div>
            <button class="btn btn-outline" type="button" ${(c.buttons || []).length >= MS_LIMITS.cardButtons ? 'disabled' : ''} onclick="addCardButton(${i + 1})">添加卡片按钮</button>
          </div>
        </div>`).join('')}
      <button class="btn btn-outline" type="button" onclick="addMoreCard()">添加卡片</button>
      ${total >= MS_LIMITS.cards ? '<div class="field-error" style="display:block">最多 10 张卡片</div>' : ''}
    </div>`;
}

function cardListOf(ci) {
  return ci ? ((pageDraft.moreCards[ci - 1].buttons = pageDraft.moreCards[ci - 1].buttons || [])) : (pageDraft.cardButtons = pageDraft.cardButtons || []);
}

function addMoreCard() {
  syncPageForm();
  if (1 + (pageDraft.moreCards || []).length >= MS_LIMITS.cards) {
    showToast('最多 10 张卡片', 'err');
    return;
  }
  pageDraft.moreCards = pageDraft.moreCards || [];
  pageDraft.moreCards.push({ id: nextId('mc'), title: '', subtitle: '', image: '', buttons: [] });
  pageDirty = true;
  renderPageDrawer();
}

async function deleteMoreCard(i) {
  const ok = await confirmModal({ title: `确认删除卡片 ${i + 2}？`, confirmText: '确认删除' });
  if (!ok) return;
  syncPageForm();
  pageDraft.moreCards.splice(i, 1);
  pageDirty = true;
  renderPageDrawer();
}

function updatePageErrors() {
  if (isWa() && pageDraft) return waUpdatePageErrors();
  if (!isMs() || !pageDraft) return false;
  const L = MS_LIMITS;
  let bad = false;
  const chk = (val, max, cntId, errId, msg) => {
    const c = document.getElementById(cntId);
    if (c) c.textContent = ` ${(val || '').length}/${max}`;
    const over = (val || '').length > max;
    if (errId) fieldError(errId, over ? msg : '');
    if (over) bad = true;
  };
  if (pageDraft.msType === 'text') {
    const nb = (pageDraft.cardButtons || []).length;
    const max = nb ? L.textWithBtn : L.textMsg;
    chk(pageDraft.text, max, 'cnt-pg-text', 'err-pg-text', nb ? `带按钮的纯文本最多 ${L.textWithBtn} 字符` : `纯文本最多 ${L.textMsg} 字符`);
    const btn = document.getElementById('pageSaveBtn');
    if (btn) btn.disabled = bad;
    return bad;
  }
  chk(pageDraft.text, L.cardTitle, 'cnt-pg-text', 'err-pg-text', `标题最多 ${L.cardTitle} 字符`);
  chk(pageDraft.subtitle, L.cardSubtitle, 'cnt-pg-subtitle', 'err-pg-subtitle', `副标题最多 ${L.cardSubtitle} 字符`);
  (pageDraft.moreCards || []).forEach((c, i) => {
    chk(c.title, L.cardTitle, `cnt-mc-title-${i}`, '', '');
    chk(c.subtitle, L.cardSubtitle, `cnt-mc-subtitle-${i}`, '', '');
  });
  const btn = document.getElementById('pageSaveBtn');
  if (btn) btn.disabled = bad;
  return bad;
}

function cardStyleLabel(style) {
  return style === 'secondary' ? '次' : '主';
}

function renderCardRows(ci = 0) {
  const src = cardListOf(ci);
  const list = src.slice().sort((a, b) => (a.sort || 0) - (b.sort || 0));
  if (!list.length) return '<div class="table-empty" style="padding:12px">暂无卡片按钮</div>';
  return list.map(b => {
    const idx = src.indexOf(b);
    return `
    <div class="btn-row">
      <div class="grow">${esc(b.text || '未命名')} · ${esc(cardStyleLabel(b.style))} · ${esc(eventLabel(b.event))}${b.needBind ? ' · 需绑定' : ''}</div>
      <button class="link-btn" type="button" onclick="openButtonEdit('card', ${idx}, ${ci})">编辑</button>
      <button class="link-btn link-btn-danger" type="button" onclick="deleteCardButton(${idx}, ${ci})">删除</button>
    </div>`;
  }).join('');
}

function syncPageForm() {
  if (!pageDraft) return;
  pageDraft.name = (document.getElementById('pg-name')?.value || '').trim();
  pageDraft.pageType = pageDraft.pageType || '首页';
  pageDraft.text = document.getElementById('pg-text')?.value || '';
  if (isWa()) waSyncPageForm();
  if (isMs() && pageDraft.msType !== 'text') {
    pageDraft.subtitle = document.getElementById('pg-subtitle')?.value || '';
    document.querySelectorAll('[data-mc]').forEach(el => {
      const c = (pageDraft.moreCards || [])[Number(el.dataset.i)];
      if (c) c[el.dataset.mc] = el.value;
    });
  }
  pageDraft.mainMenuOverrideId = document.getElementById('pg-menu')?.value || '';
  pageDraft.status = document.querySelector('input[name="pg-status"]:checked')?.value || 'active';
  pageDraft.needBind = document.querySelector('input[name="pg-bind"]:checked')?.value === 'yes';
}

function renderQrRows() {
  const list = pageDraft.quickReplies || [];
  if (!list.length) return '<div class="table-empty" style="padding:12px">暂无快速回复</div>';
  return list.map((b, idx) => `
    <div class="btn-row">
      <div class="grow">${esc(b.text || '未命名')}${b.image ? '（含图标）' : ''} · ${esc(eventLabel(b.event))}${b.event === 'Event' ? ' / ' + esc(evLabel(b.eventType)) : ''}</div>
      <button class="link-btn" type="button" onclick="openButtonEdit('qr', ${idx})">编辑</button>
      <button class="link-btn link-btn-danger" type="button" onclick="deleteQr(${idx})">删除</button>
    </div>`).join('');
}

function addQr() { openButtonEdit('qr', null); }

async function deleteQr(i) {
  const ok = await confirmModal({ title: '确认删除该快速回复？', confirmText: '确认删除' });
  if (!ok) return;
  syncPageForm();
  pageDraft.quickReplies.splice(i, 1);
  pageDirty = true;
  renderPageDrawer();
}

function addCardButton(ci = 0) {
  syncPageForm();
  if (cardListOf(ci).length >= cardBtnLimit(ci)) {
    showToast(isWa() ? `回复按钮最多 ${cardBtnLimit(ci)} 个` : `卡片按钮最多 ${cardBtnLimit()} 个`, 'err');
    return;
  }
  openButtonEdit('card', null, ci);
}

async function deleteCardButton(i, ci = 0) {
  const ok = await confirmModal({ title: '确认删除该卡片按钮？', confirmText: '确认删除' });
  if (!ok) return;
  syncPageForm();
  cardListOf(ci).splice(i, 1);
  pageDirty = true;
  renderPageDrawer();
}

function savePage() {
  if (!requireSavedBasic()) return;
  syncPageForm();
  if (pageIsNew && !pageDraft.id) pageDraft.id = nextPageId();
  if (!pageDraft.name) {
    showToast('请填写页面名称', 'err');
    return;
  }
  if (updatePageErrors()) {
    showToast('存在超限内容，请修正后保存', 'err');
    return;
  }
  if (pageIsNew && (draft.pages || []).some(p => p.id === pageDraft.id)) {
    pageDraft.id = nextPageId();
  }
  if (pageIsNew) {
    draft.pages.push(clone(pageDraft));
    if (!draft.firstPageId) draft.firstPageId = pageDraft.id;
  } else {
    const idx = draft.pages.findIndex(p => p.id === pageDraft.id);
    if (idx >= 0) draft.pages[idx] = clone(pageDraft);
  }
  previewPageId = pageDraft.id;
  pageDirty = false;
  dirty = true;
  closeDrawer('pageDrawer');
  renderEditor();
  showToast('页面已保存到草稿');
}

async function maybeClosePage() {
  if (document.getElementById('buttonDrawer')?.classList.contains('open')) return false;
  if (!pageDirty) return true;
  return confirmModal({ title: '确认取消？', message: '页面有未保存的改动', confirmText: '确认离开', danger: false });
}

function openMenuEdit(id) {
  if (!requireSavedBasic()) return;
  syncHeaderFields();
  menuIsNew = !id;
  menuDirty = false;
  menuDraft = id ? clone(menuById(id)) : emptyMenu(draft.productLineId, draft.botId, draft.platform);
  if (!menuDraft) {
    showToast('未找到该底部菜单', 'err');
    return;
  }
  document.getElementById('menuDrawerTitle').textContent = id ? '编辑底部菜单' : '新建底部菜单';
  renderMenuDrawer();
  openDrawer('menuDrawer');
}

function menuButtons() {
  return (menuDraft.buttons || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0));
}

function renderMenuDrawer() {
  const m = menuDraft;
  const btns = menuButtons();
  const page = pageById(draft, previewPageId) || sortedPages(draft)[0] || emptyPage(0);
  const body = document.getElementById('menuDrawerBody');
  body.className = 'drawer-body drawer-body--split';
  body.innerHTML = `
    <div class="detail-preview viber-preview-pane">
      <div class="viber-preview-caption">${previewCaption()}</div>
      <div id="menu-preview-host">${viberPreviewHtml(page, m)}</div>
    </div>
    <div class="detail-main" id="menu-form-host">
    <div class="field">
      <label class="field-label">Bot<span class="req">*</span></label>
      <select class="select" id="mn-bot">${botOptions(m.productLineId || draft.productLineId, m.botId, m.platform || draft.platform)}</select>
    </div>
    <div class="field">
      <label class="field-label">底部菜单名称<span class="req">*</span></label>
      <input class="input" id="mn-name" maxlength="30" placeholder="请输入底部菜单名称" value="${esc(m.name)}" />
    </div>
    <div class="field">
      <label class="field-label">状态<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="mn-status" value="active"${m.status !== 'disabled' ? ' checked' : ''}> 启用</label>
        <label><input type="radio" name="mn-status" value="disabled"${m.status === 'disabled' ? ' checked' : ''}> 停用</label>
      </div>
    </div>
    <div class="field">
      <label class="field-label">${isMs() ? `底部菜单项 Persistent Menu（≤${MS_LIMITS.menuItems}，文案 ≤${MS_LIMITS.menuTitle}，仅文字）` : '菜单按钮（≤6，文案或图片）'}</label>
      <div class="btn-list" id="menu-btn-sort-list">${renderMenuRows()}</div>
      <button class="btn btn-outline" type="button" ${btns.length >= menuBtnLimit() ? 'disabled' : ''} onclick="addMenuButton()">${isMs() ? '添加菜单项' : '添加菜单按钮'}</button>
    </div>
    </div>`;
  const form = document.getElementById('menu-form-host');
  if (form) {
    form.oninput = () => { menuDirty = true; refreshMenuPreview(); };
    form.onchange = () => { menuDirty = true; refreshMenuPreview(); };
  }
  bindSortableList('#menu-btn-sort-list', '.btn-row[data-id]', reorderMenuButtons);
  refreshIcons();
}

function renderMenuRows() {
  const list = menuButtons();
  if (!list.length) return '<div class="table-empty" style="padding:12px">暂无按钮</div>';
  return list.map(b => {
    const idx = menuDraft.buttons.indexOf(b);
    const show = isMs() ? `${b.text || '未命名'}` : (b.image ? '图片' : (b.text || '未命名'));
    return `<div class="btn-row" data-id="${esc(b.id)}">
      <span class="drag-handle" title="拖动排序"><i data-lucide="grip-vertical"></i></span>
      <div class="grow">${esc(show)} · ${esc(eventLabel(b.event))}${b.event === 'Event' ? ' / ' + esc(evLabel(b.eventType)) : ''}${b.needBind ? ' · 需绑定' : ''}</div>
      <button class="link-btn" type="button" onclick="openButtonEdit('menu', ${idx})">编辑</button>
      <button class="link-btn link-btn-danger" type="button" onclick="deleteMenuButton(${idx})">删除</button>
    </div>`;
  }).join('');
}

function syncMenuForm() {
  if (!menuDraft) return;
  menuDraft.name = (document.getElementById('mn-name')?.value || '').trim();
  menuDraft.productLineId = menuDraft.productLineId || draft.productLineId;
  menuDraft.platform = menuDraft.platform || draft.platform || defaultPlatform();
  menuDraft.botId = document.getElementById('mn-bot')?.value || menuDraft.botId;
  menuDraft.status = document.querySelector('input[name="mn-status"]:checked')?.value || 'active';
}

function addMenuButton() {
  syncMenuForm();
  if ((menuDraft.buttons || []).length >= menuBtnLimit()) {
    showToast(`菜单按钮最多 ${menuBtnLimit()} 个`, 'err');
    return;
  }
  menuDraft.buttons = menuDraft.buttons || [];
  openButtonEdit('menu', null);
}

async function deleteMenuButton(i) {
  const ok = await confirmModal({ title: '确认删除该菜单按钮？', confirmText: '确认删除' });
  if (!ok) return;
  syncMenuForm();
  menuDraft.buttons.splice(i, 1);
  menuDirty = true;
  renderMenuDrawer();
}

function saveMenu() {
  if (!requireSavedBasic()) return;
  syncMenuForm();
  if (!menuDraft.name) {
    showToast('请填写底部菜单名称', 'err');
    return;
  }
  if ((menuDraft.buttons || []).length > menuBtnLimit()) {
    showToast(`菜单按钮最多 ${menuBtnLimit()} 个`, 'err');
    return;
  }
  if (menuIsNew) {
    menuDraft.id = nextId('menu');
    DB.menus.push(clone(menuDraft));
    if (!draft.mainMenuId) draft.mainMenuId = menuDraft.id;
  } else {
    const idx = DB.menus.findIndex(x => x.id === menuDraft.id);
    if (idx >= 0) DB.menus[idx] = clone(menuDraft);
    else DB.menus.push(clone(menuDraft));
  }
  saveStore();
  menuDirty = false;
  dirty = true;
  closeDrawer('menuDrawer');
  renderEditor();
  showToast('底部菜单已保存');
}

async function maybeCloseMenu() {
  if (document.getElementById('buttonDrawer')?.classList.contains('open')) return false;
  if (!menuDirty) return true;
  return confirmModal({ title: '确认取消？', message: '底部菜单有未保存的改动', confirmText: '确认离开', danger: false });
}

function openButtonEdit(source, index, cardIdx = 0) {
  if (source === 'card') syncPageForm();
  if (source === 'menu') syncMenuForm();
  if (source === 'qr') { syncPageForm(); pageDraft.quickReplies = pageDraft.quickReplies || []; }
  btnCtx = { source, index, cardIdx };
  btnDirty = false;
  const list = source === 'card' ? cardListOf(cardIdx) : (source === 'qr' ? pageDraft.quickReplies : (menuDraft.buttons || []));
  const fallbackStyle = source === 'card' && list.every(x => (x.style || 'primary') === 'primary')
    ? (list.length ? 'secondary' : 'primary')
    : 'primary';
  btnDraft = index == null ? emptyButton(fallbackStyle, list.length + 1) : clone(list[index]);
  if (source === 'card') btnDraft.image = '';
  if (!btnDraft.browser && btnDraft.autoLogin) btnDraft.browser = 'internal';
  document.getElementById('buttonDrawerTitle').textContent = isWa() ? '回复按钮' : source === 'card' ? '卡片按钮' : (source === 'qr' ? '快速回复' : (isMs() ? '底部菜单项' : '菜单按钮'));
  renderButtonDrawer();
  openDrawer('buttonDrawer');
}

function needBindFieldHtml(name, checked) {
  return `
    <div class="field">
      <label class="field-label">是否需要绑定</label>
      <div class="radio-group">
        <label><input type="radio" name="${name}" value="yes"${checked ? ' checked' : ''}> 是</label>
        <label><input type="radio" name="${name}" value="no"${checked ? '' : ' checked'}> 否</label>
      </div>
    </div>`;
}

function actionFieldsHtml(b) {
  return `
    <div class="field">
      <label class="field-label">点击后操作<span class="req">*</span></label>
      <select class="select" id="bt-event" onchange="onBtnEventChange()">
        ${BUTTON_EVENTS.filter(e => !((isMs() || isWa()) && e.value === 'Home') && !((btnCtx.source === 'qr' || isWa()) && e.value === 'Url')).map(e => optionHtml(e.value, e.label, b.event)).join('')}
      </select>
    </div>
    <div class="event-params" id="bt-params">${renderEventParams(b.event)}</div>`;
}

function renderButtonDrawer() {
  const b = btnDraft;
  const isMenu = btnCtx.source === 'menu';
  const isQr = btnCtx.source === 'qr';
  const display = b.image ? 'image' : 'text';
  const ms = isMs();
  const txtMax = ms ? '' : 'maxlength="25"';
  const styleNote = ms ? '<div class="field-hint">Messenger 无主次样式，仅影响排序（主在前）</div>' : '';
  const cardFields = `
    <div class="field">
      <label class="field-label">按钮文案<span class="req">*</span>${ms ? '<span class="counter" id="cnt-bt-text"></span>' : ''}</label>
      <input class="input" id="bt-text" ${txtMax} placeholder="${ms ? '最多 20 字符' : '请输入按钮文案'}" value="${esc(b.text)}" oninput="onBtTextInput()" />
      <div class="field-error" id="err-bt-text"></div>
    </div>
    <div class="field">
      <label class="field-label">样式<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="bt-style" value="primary"${b.style !== 'secondary' ? ' checked' : ''}> 主</label>
        <label><input type="radio" name="bt-style" value="secondary"${b.style === 'secondary' ? ' checked' : ''}> 次</label>
      </div>
      ${styleNote}
    </div>
    ${needBindFieldHtml('bt-bind', !!b.needBind)}
    ${actionFieldsHtml(b)}`;
  const msMenuFields = `
    <div class="field">
      <label class="field-label">${isQr ? '快速回复文案' : '菜单文案'}<span class="req">*</span><span class="counter" id="cnt-bt-text"></span></label>
      <input class="input" id="bt-text" placeholder="最多 ${isQr ? 20 : 30} 字符，可含 emoji" value="${esc(b.text)}" oninput="onBtTextInput()" />
      <div class="field-error" id="err-bt-text"></div>
    </div>
    ${isQr ? `<div class="field">
      <label class="field-label">图标（可选）</label>
      ${uploadFieldHtml('bt-image', b.image)}
      <div class="field-hint">快速回复小图标，建议 ≥24×24，会被裁剪为方形；底部菜单和卡片按钮不支持图片</div>
    </div>` : '<div class="field-hint" style="margin-bottom:12px">Messenger 底部菜单仅支持文字，无图片和主次样式</div>'}
    ${needBindFieldHtml('bt-bind', !!b.needBind)}
    ${actionFieldsHtml(b)}`;
  const menuFields = `
    <div class="field">
      <label class="field-label">展示方式<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="bt-display" value="text"${display !== 'image' ? ' checked' : ''} onchange="onBtnDisplayChange()"> 文案</label>
        <label><input type="radio" name="bt-display" value="image"${display === 'image' ? ' checked' : ''} onchange="onBtnDisplayChange()"> 图片</label>
      </div>
    </div>
    ${display === 'image' ? `<div class="field">
      <label class="field-label">图片<span class="req">*</span></label>
      ${uploadFieldHtml('bt-image', b.image)}
    </div>` : `<div class="field">
      <label class="field-label">按钮文案<span class="req">*</span></label>
      <input class="input" id="bt-text" maxlength="25" placeholder="请输入按钮文案" value="${esc(b.text)}" />
    </div>`}
    ${needBindFieldHtml('bt-bind', !!b.needBind)}
    ${actionFieldsHtml(b)}`;
  document.getElementById('buttonDrawerBody').innerHTML = isWa() ? waBtnFieldsHtml(b) : ((isMenu || isQr) ? (ms ? msMenuFields : menuFields) : cardFields);
  onBtTextInput();
  document.getElementById('buttonDrawerBody').oninput = () => { btnDirty = true; };
  document.getElementById('buttonDrawerBody').onchange = () => { btnDirty = true; };
}

function onBtTextInput() {
  if (isWa()) return waOnBtInput();
  if (!isMs()) return;
  const el = document.getElementById('bt-text');
  if (!el) return;
  const n = el.value.length;
  const c = document.getElementById('cnt-bt-text');
  const lim = btnTextLimit();
  if (c) c.textContent = ` ${n}/${lim}`;
  fieldError('err-bt-text', n > lim ? `文案最多 ${lim} 字符` : '');
  const sb = document.getElementById('buttonSaveBtn');
  if (sb) sb.disabled = n > lim;
}

function rerenderBtnParams() {
  const host = document.getElementById('bt-params');
  if (host && btnDraft) host.innerHTML = renderEventParams(btnDraft.event);
}

async function quickCreatePage() {
  const values = await promptModal({
    title: '新建页面',
    confirmText: '创建',
    fields: [
      { id: 'name', label: '页面名称', placeholder: '请输入页面名称', required: true }
    ],
    validate(v) {
      if (!v.name) return '请填写页面名称';
      if (v.name.length > 30) return '页面名称最多 30 个字符';
      return '';
    }
  });
  if (!values) return null;
  const id = nextPageId();
  const order = Math.max(-1, ...(draft.pages || []).map(p => p.order || 0)) + 1;
  draft.pages = draft.pages || [];
  draft.pages.push(makePage(id, values.name, '首页', { order, status: 'active' }));
  if (!draft.firstPageId) draft.firstPageId = id;
  if (!previewPageId) previewPageId = id;
  dirty = true;
  if (!isNew) persistDraftToStore();
  return id;
}

async function quickCreateMenu() {
  const values = await promptModal({
    title: '新建底部菜单',
    confirmText: '创建',
    fields: [
      { id: 'name', label: '底部菜单名称', placeholder: '请输入底部菜单名称', required: true }
    ],
    validate(v) {
      if (!v.name) return '请填写底部菜单名称';
      if (v.name.length > 30) return '底部菜单名称最多 30 个字符';
      return '';
    }
  });
  if (!values) return null;
  const menu = emptyMenu(draft.productLineId, draft.botId, draft.platform);
  menu.id = nextId('menu');
  menu.name = values.name;
  DB.menus.push(menu);
  if (!draft.mainMenuId) draft.mainMenuId = menu.id;
  dirty = true;
  saveStore();
  return menu.id;
}

async function onBtPageChange(sel) {
  if (!btnDraft) return;
  if (sel.value !== '__new__') {
    btnDraft.pageId = sel.value || '';
    sel.dataset.prev = sel.value || '';
    return;
  }
  const id = await quickCreatePage();
  btnDraft.pageId = id || sel.dataset.prev || '';
  rerenderBtnParams();
}

async function onBtMenuChange(sel) {
  if (!btnDraft) return;
  if (sel.value !== '__new__') {
    btnDraft.menuId = sel.value || '';
    sel.dataset.prev = sel.value || '';
    return;
  }
  const id = await quickCreateMenu();
  btnDraft.menuId = id || sel.dataset.prev || '';
  rerenderBtnParams();
}

async function onPgMenuChange(sel) {
  if (!pageDraft) return;
  if (sel.value !== '__new__') {
    pageDraft.mainMenuOverrideId = sel.value || '';
    sel.dataset.prev = sel.value || '';
    pageDirty = true;
    refreshPagePreview();
    return;
  }
  const id = await quickCreateMenu();
  pageDraft.mainMenuOverrideId = id || sel.dataset.prev || '';
  pageDirty = true;
  const current = pageDraft.mainMenuOverrideId || '';
  sel.innerHTML = `
    <option value="">使用对话流默认底部菜单</option>
    <option value="none"${current === 'none' ? ' selected' : ''}>不使用底部菜单</option>
    ${menuOptions(draft.productLineId, draft.botId, current, draft.platform)}
    <option value="__new__">+ 新建底部菜单…</option>`;
  sel.value = current;
  sel.dataset.prev = current;
  refreshPagePreview();
}

function renderEventParams(ev) {
  const b = btnDraft;
  if (ev === 'Page') {
    const pages = sortedPages(draft).filter(p => p.id);
    return `<div class="field" style="margin:0">
      <label class="field-label">跳转页面<span class="req">*</span></label>
      <select class="select" id="bt-page" data-prev="${esc(b.pageId || '')}" onfocus="this.dataset.prev=this.value" onchange="onBtPageChange(this)">
        <option value="">请选择页面</option>
        ${pages.map(p => optionHtml(p.id, `${p.name} (${p.id})`, b.pageId)).join('')}
        <option value="__new__">+ 新建页面…</option>
      </select>
    </div>`;
  }
  if (ev === 'Url') {
    const browser = b.browser || (b.autoLogin ? 'internal' : 'external');
    return `<div class="field">
      <label class="field-label">URL<span class="req">*</span></label>
      <input class="input" id="bt-url" placeholder="请输入 URL" value="${esc(b.url)}" />
    </div>
    <div class="field" style="margin:0">
      <label class="field-label">浏览器<span class="req">*</span></label>
      <div class="radio-group">
        ${BROWSER_TARGETS.map(t => `<label><input type="radio" name="bt-browser" value="${t.value}"${browser === t.value ? ' checked' : ''}> ${t.label}</label>`).join('')}
      </div>
    </div>`;
  }
  if (ev === 'Flow') {
    return `<div class="field" style="margin:0">
      <label class="field-label">对话流<span class="req">*</span></label>
      <select class="select" id="bt-flow">
        <option value="">请选择对话流</option>
        ${publishedFlowOptions(draft.productLineId, draft.botId, b.flowId, draft.platform)}
      </select>
    </div>`;
  }
  if (ev === 'Event') {
    return `<div class="field">
      <label class="field-label">事件<span class="req">*</span>${isWa() ? scopeMark('14、16', '新增「打开菜单」（未配置菜单不可选）；「分享手机号」按页面按钮数决定点 1 下 / 点 2 下') : ''}</label>
      <select class="select" id="bt-builtin" onchange="onBuiltinChange()">
        <option value="">请选择事件</option>
        ${isWa() ? waEventOptionsHtml(b.eventType) : (isMs() ? MS_EVENTS : builtinEventsFor(draft.platform)).map(e => optionHtml(e.value, e.label, b.eventType)).join('')}
      </select>
      ${isWa() ? waEventHintHtml() : ''}
      ${b.eventType === 'Rebind' ? `<div class="field-hint" id="bt-rebind-hint">${scopeMark('换绑 1', '事件新增「账号换绑」（Viber / Messenger / WhatsApp）')}用户点击后进入换绑流程，提示文案和图片在「IM Bot 配置」中设置。未绑定用户点击进入绑定流程；客服会话中点击提示先结束客服会话。</div>` : ''}
    </div>${b.eventType === 'SharePhone' ? renderShareAfter(b) : ''}${b.eventType === 'Support' && !isMs() && !isWa() ? renderEndSupportImage(b) : ''}`;
  }
  if (ev === 'Home') {
    return `<div class="field" style="margin:0">
      <label class="field-label">底部菜单<span class="req">*</span></label>
      <select class="select" id="bt-menu" data-prev="${esc(b.menuId || '')}" onfocus="this.dataset.prev=this.value" onchange="onBtMenuChange(this)">
        <option value="">请选择底部菜单</option>
        ${menuOptions(draft.productLineId, draft.botId, b.menuId, draft.platform)}
        <option value="__new__">+ 新建底部菜单…</option>
      </select>
    </div>`;
  }
  return '';
}

function renderEndSupportImage(b) {
  return `<div class="field">
      <label class="field-label">结束客服图片</label>
      ${uploadFieldHtml('bt-end-image', b.endImage)}
      <div class="field-hint">客服会话中展示，用户点击该图片后结束客服并关闭键盘</div>
    </div>`;
}

function renderShareAfter(b) {
  const after = b.shareAfter || '';
  const pages = sortedPages(draft).filter(p => p.id);
  return `<div class="field">
      <label class="field-label">分享后操作<span class="req">*</span></label>
      <select class="select" id="bt-share-after" onchange="onShareAfterChange()">
        <option value="">请选择</option>
        ${SHARE_AFTER_ACTIONS.map(e => optionHtml(e.value, e.label, after)).join('')}
      </select>
    </div>
    ${after === 'Page' ? `<div class="field" style="margin:0">
      <label class="field-label">页面<span class="req">*</span></label>
      <select class="select" id="bt-page" data-prev="${esc(b.pageId || '')}" onfocus="this.dataset.prev=this.value" onchange="onBtPageChange(this)">
        <option value="">请选择页面</option>
        ${pages.map(p => optionHtml(p.id, `${p.name} (${p.id})`, b.pageId)).join('')}
        <option value="__new__">+ 新建页面…</option>
      </select>
    </div>` : ''}
    ${after === 'Flow' ? `<div class="field" style="margin:0">
      <label class="field-label">对话流<span class="req">*</span></label>
      <select class="select" id="bt-flow">
        <option value="">请选择对话流</option>
        ${publishedFlowOptions(draft.productLineId, draft.botId, b.flowId, draft.platform)}
      </select>
    </div>` : ''}`;
}

function onBtnDisplayChange() {
  const mode = document.querySelector('input[name="bt-display"]:checked')?.value || 'text';
  syncBtnDraftFromForm();
  if (mode === 'text') btnDraft.image = '';
  else btnDraft.text = '';
  btnDirty = true;
  renderButtonDrawer();
}

function onBtnEventChange() {
  syncBtnDraftFromForm();
  btnDraft.event = document.getElementById('bt-event').value;
  btnDirty = true;
  const host = document.getElementById('bt-params');
  if (host) host.innerHTML = renderEventParams(btnDraft.event);
}

function onBuiltinChange() {
  syncBtnDraftFromForm();
  btnDraft.eventType = document.getElementById('bt-builtin')?.value || '';
  btnDirty = true;
  const host = document.getElementById('bt-params');
  if (host) host.innerHTML = renderEventParams(btnDraft.event);
}

function onShareAfterChange() {
  syncBtnDraftFromForm();
  btnDraft.shareAfter = document.getElementById('bt-share-after')?.value || '';
  btnDirty = true;
  const host = document.getElementById('bt-params');
  if (host) host.innerHTML = renderEventParams(btnDraft.event);
}

function syncBtnDraftFromForm() {
  if (!btnDraft) return;
  const textEl = document.getElementById('bt-text');
  if (textEl) btnDraft.text = textEl.value.trim();
  const ev = document.getElementById('bt-event')?.value;
  if (ev) btnDraft.event = ev;
  if (document.getElementById('bt-page')) btnDraft.pageId = document.getElementById('bt-page').value || '';
  if (document.getElementById('bt-url')) btnDraft.url = document.getElementById('bt-url').value.trim();
  const browser = document.querySelector('input[name="bt-browser"]:checked')?.value;
  if (browser) btnDraft.browser = browser;
  if (document.getElementById('bt-flow')) btnDraft.flowId = document.getElementById('bt-flow').value || '';
  if (document.getElementById('bt-builtin')) btnDraft.eventType = document.getElementById('bt-builtin').value || '';
  if (document.getElementById('bt-share-after')) btnDraft.shareAfter = document.getElementById('bt-share-after').value || '';
  if (document.getElementById('bt-menu')) btnDraft.menuId = document.getElementById('bt-menu').value || '';
  const bind = document.querySelector('input[name="bt-bind"]:checked')?.value;
  if (bind) btnDraft.needBind = bind === 'yes';
  const style = document.querySelector('input[name="bt-style"]:checked')?.value;
  if (style) btnDraft.style = style;
}

function readButtonForm() {
  syncBtnDraftFromForm();
  const isMenu = btnCtx.source === 'menu' || btnCtx.source === 'qr';
  const display = isMenu && !isMs()
    ? (document.querySelector('input[name="bt-display"]:checked')?.value || (btnDraft.image ? 'image' : 'text'))
    : 'text';
  const ev = btnDraft.event || 'Page';
  return {
    id: btnDraft.id || nextId('btn'),
    text: (display === 'image' && !isMs()) ? '' : (btnDraft.text || '').trim(),
    event: ev,
    pageId: ev === 'Page' || (ev === 'Event' && btnDraft.eventType === 'SharePhone' && btnDraft.shareAfter === 'Page')
      ? (btnDraft.pageId || '')
      : '',
    url: ev === 'Url' ? (btnDraft.url || '').trim() : '',
    browser: ev === 'Url' ? (btnDraft.browser || 'external') : '',
    flowId: ev === 'Flow' || (ev === 'Event' && btnDraft.eventType === 'SharePhone' && btnDraft.shareAfter === 'Flow')
      ? (btnDraft.flowId || '')
      : '',
    eventType: ev === 'Event' ? (btnDraft.eventType || '') : '',
    endImage: ev === 'Event' && btnDraft.eventType === 'Support' && !isMs() && !isWa() ? (btnDraft.endImage || '') : '',
    desc: isWa() ? (document.getElementById('bt-desc')?.value || btnDraft.desc || '').trim() : '',
    shareAfter: ev === 'Event' && btnDraft.eventType === 'SharePhone' ? (btnDraft.shareAfter || '') : '',
    menuId: ev === 'Home' ? (btnDraft.menuId || '') : '',
    needBind: !!btnDraft.needBind,
    style: (btnCtx.source === 'card')
      ? (document.querySelector('input[name="bt-style"]:checked')?.value || 'primary')
      : (btnDraft.style || 'primary'),
    image: btnCtx.source === 'qr' || (btnCtx.source === 'menu' && display === 'image' && !isMs()) ? (btnDraft.image || '') : '',
    sort: Number(btnDraft.sort || 1)
  };
}

function validateButtonAction(b) {
  if (!b.event) {
    showToast('请选择点击后操作', 'err');
    return false;
  }
  if (b.event === 'Page' && !b.pageId) {
    showToast('请选择跳转页面', 'err');
    return false;
  }
  if (b.event === 'Url' && !b.url) {
    showToast('请填写 URL', 'err');
    return false;
  }
  if (b.event === 'Flow' && !b.flowId) {
    showToast('请选择对话流', 'err');
    return false;
  }
  if (b.event === 'Home' && !b.menuId) {
    showToast('请选择底部菜单', 'err');
    return false;
  }
  if (b.event === 'Event' && !b.eventType) {
    showToast('请选择事件', 'err');
    return false;
  }
  if (b.event === 'Event' && b.eventType === 'SharePhone') {
    if (!b.shareAfter) {
      showToast('请选择分享后操作', 'err');
      return false;
    }
    if (b.shareAfter === 'Page' && !b.pageId) {
      showToast('请选择分享后页面', 'err');
      return false;
    }
    if (b.shareAfter === 'Flow' && !b.flowId) {
      showToast('请选择分享后对话流', 'err');
      return false;
    }
  }
  return true;
}

function saveButton() {
  const b = readButtonForm();
  if (btnCtx.source === 'qr') {
    if (!b.text) { showToast('请填写快速回复文案', 'err'); return; }
    if (b.text.length > MS_LIMITS.btnText) { showToast(`快速回复文案最多 ${MS_LIMITS.btnText} 字符`, 'err'); return; }
    if (!validateButtonAction(b)) return;
    if (btnCtx.index == null && (pageDraft.quickReplies || []).length >= MS_LIMITS.quickReplies) { showToast(`快速回复最多 ${MS_LIMITS.quickReplies} 个`, 'err'); return; }
    if (btnCtx.index == null) pageDraft.quickReplies.push(b);
    else pageDraft.quickReplies[btnCtx.index] = b;
    pageDirty = true;
    renderPageDrawer();
  } else if (btnCtx.source === 'menu') {
    if (isMs()) {
      if (!b.text) {
        showToast('请填写菜单文案', 'err');
        return;
      }
      if (b.text.length > MS_LIMITS.menuTitle) {
        showToast(`菜单文案最多 ${MS_LIMITS.menuTitle} 字符`, 'err');
        return;
      }
    } else {
      if (!b.image && !b.text) {
        showToast('请填写按钮文案或上传图片', 'err');
        return;
      }
      if (b.image && b.text) {
        showToast('文案与图片只能选其一', 'err');
        return;
      }
    }
    if (!validateButtonAction(b)) return;
    if (btnCtx.index == null && (menuDraft.buttons || []).length >= menuBtnLimit()) {
      showToast(`菜单按钮最多 ${menuBtnLimit()} 个`, 'err');
      return;
    }
    if (btnCtx.index == null) menuDraft.buttons.push(b);
    else menuDraft.buttons[btnCtx.index] = b;
    menuDirty = true;
    renderMenuDrawer();
  } else {
    if (!b.text) {
      showToast('请填写按钮文案', 'err');
      return;
    }
    if (isMs() && b.text.length > MS_LIMITS.btnText) {
      showToast(`按钮文案最多 ${MS_LIMITS.btnText} 字符`, 'err');
      return;
    }
    if (isWa() && !waValidateButton(b)) return;
    if (!validateButtonAction(b)) return;
    const cl = cardListOf(btnCtx.cardIdx || 0);
    if (btnCtx.index == null && cl.length >= cardBtnLimit(btnCtx.cardIdx || 0)) {
      showToast(isWa() ? `回复按钮最多 ${cardBtnLimit(btnCtx.cardIdx || 0)} 个` : `卡片按钮最多 ${cardBtnLimit()} 个`, 'err');
      return;
    }
    if (btnCtx.index == null) cl.push(b);
    else cl[btnCtx.index] = b;
    pageDirty = true;
    renderPageDrawer();
  }
  btnDirty = false;
  closeDrawer('buttonDrawer');
}

async function maybeCloseButton() {
  if (!btnDirty) return true;
  return confirmModal({ title: '确认取消？', message: '按钮有未保存的改动', confirmText: '确认离开', danger: false });
}

document.addEventListener('DOMContentLoaded', () => {
  initShell('flow-editor');
  const id = qs('id');
  if (id) {
    const f = flowById(id);
    if (!f) {
      document.getElementById('content').innerHTML = '<div class="empty-page">对话流不存在</div>';
      return;
    }
    draft = clone(f);
    isNew = false;
  } else {
    const pl = qs('pl') || defaultProductLine();
    const platform = qs('platform') || defaultPlatform();
    const bot = qs('bot') || defaultBot(pl, platform);
    draft = emptyFlow(pl, bot, platform);
    isNew = true;
  }
  if (!draft.platform) draft.platform = defaultPlatform();
  previewPageId = draft.firstPageId || sortedPages(draft)[0]?.id || '';
  bindDrawerClose({
    beforeClose: async drawerId => {
      if (drawerId === 'buttonDrawer') return maybeCloseButton();
      if (drawerId === 'pageDrawer') return maybeClosePage();
      if (drawerId === 'menuDrawer') return maybeCloseMenu();
      return true;
    }
  });
  document.getElementById('pageSaveBtn').addEventListener('click', savePage);
  document.getElementById('pageCancelBtn').addEventListener('click', async () => {
    if (await maybeClosePage()) closeDrawer('pageDrawer');
  });
  document.getElementById('menuSaveBtn').addEventListener('click', saveMenu);
  document.getElementById('menuCancelBtn').addEventListener('click', async () => {
    if (await maybeCloseMenu()) closeDrawer('menuDrawer');
  });
  document.getElementById('buttonSaveBtn').addEventListener('click', saveButton);
  document.getElementById('buttonCancelBtn').addEventListener('click', async () => {
    if (await maybeCloseButton()) closeDrawer('buttonDrawer');
  });
  renderEditor();
});
