/* IM Bot 配置 · WhatsApp（WA PRD 6.4.3 / 6.4.4）：菜单、关键词、列表入口 / URL 提示文案、文字处理与客服、分享手机号 + 预览 */

const WA_MENU_ACTIONS = [{ value: 'Page', label: '页面' }, { value: 'Flow', label: '对话流' }, { value: 'Event', label: '事件' }];

function waFlowsOfBot() {
  return DB.flows.filter(f => f.platform === 'whatsapp' && f.productLineId === filters.pl && f.botId === filters.bot && f.type !== 'system' && f.status === 'published');
}

function waSceneNames() {
  return DB.scenes.filter(s => s.platform === 'whatsapp' && s.productLineId === filters.pl && s.botId === filters.bot).map(s => s.name);
}

/* 提示文案修改后：已有 URL 页面正文 + 提示文案 > 1024 的页面（发布时列出并禁止发布） */
function waUrlOverflowPages(c) {
  const tip = (c.urlTip || '').trim();
  if (!tip) return [];
  const out = [];
  DB.flows.filter(f => f.platform === 'whatsapp' && f.productLineId === filters.pl && f.botId === filters.bot).forEach(f => {
    (f.pages || []).forEach(p => {
      if (p.btnType !== 'url') return;
      const body = p.text || '';
      let len = body.length + (body ? 1 : 0) + tip.length;
      const single = p.waType === 'card' && !(p.moreCards || []).length;
      if (single && p.cardText) len += p.cardText.length + 1;
      if (len > WA_LIMITS.btnBody) out.push(`${f.name} / ${p.name || p.id}（${len} 字符）`);
    });
  });
  return out;
}

function waKeywordError(k, list, skipIdx) {
  const v = String(k || '').trim();
  if (!v) return '请输入关键词';
  if (v.length > WA_LIMITS.keywordLen) return `关键词最多 ${WA_LIMITS.keywordLen} 字符`;
  if (list.some((x, i) => i !== skipIdx && waNorm(x) === waNorm(v))) return '关键词已存在';
  const names = waSceneNames().map(waNorm);
  if (names.includes(waNorm(v)) || names.includes('/' + waNorm(v))) return '关键词不能与来源名称相同';
  return '';
}

function waValidate(c) {
  const errs = [];
  const L = WA_LIMITS;
  const has = c.items.length > 0;
  if (c.items.length > L.menuItems) errs.push(`菜单项最多 ${L.menuItems} 项`);
  if (has) {
    if (!c.menuBody.trim()) errs.push('请填写菜单正文');
    else if (c.menuBody.length > L.menuBody) errs.push(`菜单正文最多 ${L.menuBody} 字符`);
  }
  const seen = {};
  c.items.forEach((it, i) => {
    const n = `菜单项 ${i + 1}`;
    if (!it.title.trim()) errs.push(`${n}：请填写标题`);
    else if (it.title.length > L.menuTitle) errs.push(`${n}：标题最多 ${L.menuTitle} 字符`);
    if (it.title.trim() && seen[waNorm(it.title)]) errs.push(`${n}：标题不能重复`);
    seen[waNorm(it.title)] = true;
    if ((it.desc || '').length > L.menuDesc) errs.push(`${n}：描述最多 ${L.menuDesc} 字符`);
    if ((it.action === 'Page' || it.action === 'Flow') && !it.flowId) errs.push(`${n}：请选择对话流`);
    if (it.action === 'Page' && it.flowId && !it.pageId) errs.push(`${n}：请选择页面`);
    if (it.action === 'Event' && !it.eventType) errs.push(`${n}：请选择事件`);
  });
  if (has) {
    if (!c.menuBtn.trim()) errs.push('请填写菜单按钮文案');
    else if (c.menuBtn.length > L.btnTitle) errs.push(`菜单按钮文案最多 ${L.btnTitle} 字符`);
    if (c.keywords.length > L.keywords) errs.push(`关键词最多 ${L.keywords} 个`);
    c.keywords.forEach((k, i) => { const e = waKeywordError(k, c.keywords, i); if (e) errs.push(`关键词「${k}」：${e}`); });
  }
  if (!c.listBtn.trim()) errs.push('请填写列表入口按钮文案');
  else if (c.listBtn.length > L.listBtn) errs.push(`列表入口按钮文案：最多 ${L.listBtn} 字符`);
  if (c.urlTip.length > L.urlTip) errs.push(`URL 页面提示文案：最多 ${L.urlTip} 字符`);
  const over = waUrlOverflowPages(c);
  if (over.length) errs.push(`以下 URL 页面正文 + 提示文案超过 1024 字符，请先缩短正文或提示文案：${over.join('；')}`);
  if (!c.boundToSupport) {
    if (!c.askMsg.trim()) errs.push('请填写询问消息');
    else if (c.askMsg.length > L.askMsg) errs.push(`询问消息最多 ${L.askMsg} 字符`);
    if (!c.transferBtn.trim()) errs.push('请填写转接按钮文案');
    else if (c.transferBtn.length > L.btnTitle) errs.push(`转接按钮文案最多 ${L.btnTitle} 字符`);
  }
  if (!c.joinMsg.trim()) errs.push('请填写接入消息');
  else if (c.joinMsg.length > L.joinMsg) errs.push(`接入消息最多 ${L.joinMsg} 字符`);
  if (!c.endBtn.trim()) errs.push('请填写结束会话按钮文案');
  else if (c.endBtn.length > L.btnTitle) errs.push(`结束会话按钮文案：最多 ${L.btnTitle} 字符`);
  { const e = timeoutError(c.supportTimeout); if (e) errs.push(`客服超时时长：${e}`); }
  if (!c.endFlowId) errs.push('请选择结束后进入的对话流');
  [['sharePrompt', '分享提示文案'], ['nonPhTip', '非 PH 号码提示'], ['retryTip', '重试提示']].forEach(([k, n]) => {
    if (!c[k].trim()) errs.push(`请填写${n}`);
    else if (c[k].length > L.shareText) errs.push(`${n}：最多 ${L.shareText} 字符`);
  });
  return errs;
}

/* ---------- 数据操作 ---------- */
function waSetItem(i, k, v, rerender) {
  const it = cfg.items[i];
  it[k] = v;
  if (k === 'action') { it.flowId = ''; it.pageId = ''; it.eventType = ''; }
  if (k === 'flowId') it.pageId = '';
  dirty = true;
  if (rerender) render(); else { touch(); waUpdateCounters(); }
}

function waAddItem() {
  if (cfg.items.length >= WA_LIMITS.menuItems) { showToast(`最多 ${WA_LIMITS.menuItems} 项`, 'err'); return; }
  cfg.items.push({ id: nextId('wmi'), title: '', desc: '', action: 'Event', flowId: '', pageId: '', eventType: '' });
  dirty = true;
  render();
}

function waAddKeyword() {
  const el = document.getElementById('kw-input');
  const v = (el?.value || '').trim();
  if (!v) return;
  if (cfg.keywords.length >= WA_LIMITS.keywords) { kwError = `最多 ${WA_LIMITS.keywords} 个关键词`; render(); return; }
  kwError = waKeywordError(v, cfg.keywords, -1);
  if (!kwError) { cfg.keywords.push(v); dirty = true; }
  render();
  if (kwError) { const n = document.getElementById('kw-input'); if (n) { n.value = v; n.focus(); } }
  else document.getElementById('kw-input')?.focus();
}

function waDelKeyword(i) { cfg.keywords.splice(i, 1); kwError = ''; dirty = true; render(); }

function waUpdateCounters() {
  const set = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
  cfg.items.forEach((it, i) => {
    set(`wm-t-${i}`, `${it.title.length}/${WA_LIMITS.menuTitle}`);
    set(`wm-d-${i}`, `${(it.desc || '').length}/${WA_LIMITS.menuDesc}`);
  });
  [['menuBody', WA_LIMITS.menuBody], ['menuBtn', WA_LIMITS.btnTitle], ['listBtn', WA_LIMITS.listBtn], ['urlTip', WA_LIMITS.urlTip],
    ['askMsg', WA_LIMITS.askMsg], ['transferBtn', WA_LIMITS.btnTitle], ['joinMsg', WA_LIMITS.joinMsg], ['endBtn', WA_LIMITS.btnTitle],
    ['sharePrompt', WA_LIMITS.shareText], ['nonPhTip', WA_LIMITS.shareText], ['retryTip', WA_LIMITS.shareText]].forEach(([k, max]) => {
    set(`wc-${k}`, ` ${(cfg[k] || '').length}/${max}`);
    const e = document.getElementById(`wce-${k}`);
    if (e) e.textContent = (cfg[k] || '').length > max ? `最多 ${max} 字符` : '';
  });
}

/* ---------- 渲染 ---------- */
function waTargetHtml(it, i) {
  const flows = waFlowsOfBot();
  if (it.action === 'Page') {
    const pages = it.flowId ? (flowById(it.flowId)?.pages || []) : [];
    return `<select class="select" onchange="setItem(${i},'flowId',this.value,true)"><option value="">请选择对话流</option>${flows.map(f => optionHtml(f.id, f.name, it.flowId)).join('')}</select>
      <select class="select" onchange="setItem(${i},'pageId',this.value)"><option value="">请选择页面</option>${pages.map(p => optionHtml(p.id, p.name, it.pageId)).join('')}</select>`;
  }
  if (it.action === 'Flow') return `<select class="select" onchange="setItem(${i},'flowId',this.value)"><option value="">请选择对话流</option>${flows.map(f => optionHtml(f.id, f.name, it.flowId)).join('')}</select>`;
  return `<select class="select" onchange="setItem(${i},'eventType',this.value,true)"><option value="">请选择事件</option>${WA_MENU_EVENTS.map(e => optionHtml(e.value, e.label, it.eventType)).join('')}</select>`;
}

function waItemRows() {
  if (!cfg.items.length) return '<div class="table-empty" style="padding:12px">暂无菜单项（未配置菜单：不追加菜单按钮，关键词不生效，「打开菜单」事件不可选）</div>';
  return cfg.items.map((it, i) => `
    <div class="mc-item wa-mc-item" data-id="${esc(it.id)}">
      <div class="mc-item-no"><span class="drag-handle" title="拖动排序">⋮⋮</span>${i + 1}</div>
      <div><input class="input" placeholder="标题，最多 24 字符" value="${esc(it.title)}" oninput="setItem(${i},'title',this.value)" /><div class="counter mc-cnt" id="wm-t-${i}">${it.title.length}/${WA_LIMITS.menuTitle}</div></div>
      <div><input class="input" placeholder="描述（选填），最多 72 字符" value="${esc(it.desc || '')}" oninput="setItem(${i},'desc',this.value)" /><div class="counter mc-cnt" id="wm-d-${i}">${(it.desc || '').length}/${WA_LIMITS.menuDesc}</div></div>
      <select class="select" onchange="setItem(${i},'action',this.value,true)">${WA_MENU_ACTIONS.map(a => optionHtml(a.value, a.label, it.action)).join('')}</select>
      <div class="mc-target">${waTargetHtml(it, i)}</div>
      <div class="mc-ops">
        <button class="link-btn" type="button" onclick="moveItem(${i},-1)" ${i === 0 ? 'disabled' : ''}>上移</button>
        <button class="link-btn" type="button" onclick="moveItem(${i},1)" ${i === cfg.items.length - 1 ? 'disabled' : ''}>下移</button>
        <button class="link-btn link-btn-danger" type="button" onclick="delItem(${i})">删除</button>
      </div>
    </div>`).join('');
}

function waTextField(k, label, hint, opts = {}) {
  const max = opts.max;
  const ctl = opts.area
    ? `<textarea class="textarea" rows="${opts.rows || 2}" oninput="setText('${k}',this.value)">${esc(cfg[k] || '')}</textarea>`
    : `<input class="input" style="max-width:${opts.w || 360}px" value="${esc(cfg[k] || '')}" oninput="setText('${k}',this.value)" />`;
  return `<div class="field">
    <label class="field-label">${label}${opts.req ? '<span class="req">*</span>' : ''}<span class="counter" id="wc-${k}"> ${(cfg[k] || '').length}/${max}</span></label>
    ${ctl}
    <div class="field-error" id="wce-${k}"></div>
    <div class="field-hint">${hint}</div>
  </div>`;
}

function renderWa() {
  if (!cfg) {
    document.getElementById('content').innerHTML = headerHtml() + '<section class="card"><div class="table-empty">该产品线下没有开通 WhatsApp 的 Bot</div></section>';
    refreshIcons();
    return;
  }
  const has = cfg.items.length > 0;
  const flows = waFlowsOfBot();
  document.getElementById('content').innerHTML = `${headerHtml()}
    <div class="mc-grid">
      <div class="mc-main">
        <div id="mc-errs"></div>
        <section class="card">
          <h4 class="card-title">菜单</h4>
          <div class="field-hint" style="margin-bottom:10px">WhatsApp 没有常驻菜单。这里配置的菜单以「列表消息」发送：用户点页面上自动追加的「菜单按钮」或发送关键词时收到。对所有用户、所有对话流相同；点击只做固定路由，不重新匹配策略。最多 ${WA_LIMITS.menuItems} 项，不支持 URL（需要链接时指向一个 URL 页面）。</div>
          ${has ? waTextField('menuBody', '菜单正文', '菜单列表上方的文字（平台要求列表必须有正文）', { max: WA_LIMITS.menuBody, area: true, req: true }) : ''}
          <label class="field-label">菜单项<span class="counter">${cfg.items.length}/${WA_LIMITS.menuItems}，可拖动或上移 / 下移排序</span></label>
          <div class="mc-list" id="wa-menu-list">${waItemRows()}</div>
          <button class="btn btn-outline" type="button" onclick="addItem()" ${cfg.items.length >= WA_LIMITS.menuItems ? 'disabled' : ''}>添加菜单项</button>
          ${has ? `<div style="margin-top:16px">
          ${waTextField('menuBtn', '菜单按钮文案', '自动追加在页面按钮最后，最多 20 字符。纯文本页运营按钮 >2 时整页转列表；单卡页按钮已满 3 个、轮播页、URL 页不追加。', { max: WA_LIMITS.btnTitle, req: true, w: 240 })}
          <div class="field">
            <label class="field-label">关键词<span class="counter">${cfg.keywords.length}/${WA_LIMITS.keywords}</span></label>
            <div class="wa-tags">${cfg.keywords.map((k, i) => `<span class="msel-tag"><span class="msel-tag-text">${esc(k)}</span><button type="button" class="msel-tag-remove" onclick="waDelKeyword(${i})">×</button></span>`).join('')}
              <input class="input wa-tag-input" id="kw-input" placeholder="输入后回车添加" maxlength="40" onkeydown="if(event.key==='Enter'){event.preventDefault();waAddKeyword()}" ${cfg.keywords.length >= WA_LIMITS.keywords ? 'disabled' : ''} />
              <button class="btn btn-outline btn-sm" type="button" onclick="waAddKeyword()">添加</button></div>
            <div class="field-error" id="err-kw">${esc(kwError)}</div>
            <div class="field-hint">用户发送整条消息等于关键词时（去首尾空格、不区分大小写），回复菜单；系统同时识别「/ + 关键词」（如 /menu）。每个 ≤20 字符，最多 10 个；不得与该 Bot 下来源名称相同。</div>
          </div></div>` : ''}
        </section>
        <section class="card" style="margin-top:16px">
          <h4 class="card-title">系统自动追加的文案</h4>
          ${waTextField('listBtn', '列表入口按钮文案', '回复按钮超过 3 个、或发送菜单时，展开列表的按钮文字；同时作为列表分组标题。页面列表与菜单列表共用。', { max: WA_LIMITS.listBtn, req: true, w: 240 })}
          ${waTextField('urlTip', 'URL 页面提示文案', '填写后自动追加到所有 URL 页面正文末尾；请确保文案中的关键词已在上方关键词中。不填不追加。修改后，已有 URL 页面正文 + 提示文案超过 1024 的，发布时列出这些页面并禁止发布。', { max: WA_LIMITS.urlTip, w: 480 })}
        </section>
        <section class="card" style="margin-top:16px">
          <h4 class="card-title">文字处理与客服</h4>
          <div class="field">
            <label class="field-label">直接转客服</label>
            <div class="radio-group">${radio('wa-bound', 1, '直接转人工客服', 'setField(\'boundToSupport\', true)', cfg.boundToSupport)}${radio('wa-bound', 0, '先询问，用户确认后再转', 'setField(\'boundToSupport\', false)', !cfg.boundToSupport)}</div>
            <div class="field-hint">直接转：用户一打字就开启客服会话，打的字作为第一条消息发给客服。<br>先询问：机器人先回复下面的「询问消息」+ 转接按钮（配置了菜单时再带菜单按钮），用户点击转接按钮才转人工。<br>未绑定用户打字按无来源走策略匹配；与来源名称、关键词一致的消息优先按来源 / 菜单处理。WhatsApp 输入框始终显示，此项始终生效。</div>
          </div>
          ${cfg.boundToSupport ? '' : `
          ${waTextField('askMsg', '询问消息', '最多 200 字符。用户打字后机器人先回复这条消息，请写成问句并提示点击下方按钮。', { max: WA_LIMITS.askMsg, area: true, req: true })}
          ${waTextField('transferBtn', '转接按钮文案', '最多 20 字符。回复按钮；点击后开启客服，并把最近 10 条输入一并发给客服。', { max: WA_LIMITS.btnTitle, req: true, w: 240 })}`}
          ${waTextField('joinMsg', '接入消息', '开启客服后发给用户的第一条消息，最多 200 字符；附「结束会话」按钮，客服会话中仅此一条带按钮。', { max: WA_LIMITS.joinMsg, area: true, req: true })}
          ${waTextField('endBtn', '结束会话按钮文案', '附在接入消息下的按钮，最多 20 字符；坐席回复原样发出，不附按钮；用户点历史上的该按钮时，会话已结束则按过期按钮处理。', { max: WA_LIMITS.btnTitle, req: true, w: 240 })}
          <div class="field">
            <label class="field-label">客服超时时长（分钟）<span class="req">*</span></label>
            <input class="input" id="mc-timeout" type="number" min="5" max="120" step="1" style="max-width:160px" value="${esc(cfg.supportTimeout)}" oninput="setTimeoutVal(this.value)" />
            <div class="field-error" id="err-timeout">${esc(timeoutError(cfg.supportTimeout))}</div>
            <div class="field-hint">超时自动结束客服会话：最后一条消息（用户或坐席）后 N 分钟无新消息，自动关闭会话、通知 Sobot、进入结束后对话流。默认 20，范围 5~120。</div>
          </div>
          <div class="field">
            <label class="field-label">结束后进入对话流<span class="req">*</span></label>
            <select class="select" id="wa-end-flow" style="max-width:360px" onchange="setField('endFlowId', this.value)"><option value="">请选择对话流</option>${flows.map(f => optionHtml(f.id, f.name, cfg.endFlowId)).join('')}</select>
            <div class="field-hint">用户点结束、超时、坐席结束三种情况都进入该对话流首页。</div>
          </div>
        </section>
        <section class="card" style="margin-top:16px">
          <h4 class="card-title">分享手机号</h4>
          ${waTextField('sharePrompt', '分享提示文案', '分享联系方式消息的正文，最多 1024 字符；首次发送及打字 / 名片等未分享时重发均用此文案。', { max: WA_LIMITS.shareText, area: true, req: true })}
          ${waTextField('nonPhTip', '非 PH 号码提示', '分享的号码不是菲律宾号码时的正文，最多 1024 字符；随消息附分享联系方式按钮。', { max: WA_LIMITS.shareText, area: true, req: true })}
          ${waTextField('retryTip', '重试提示', '连续 3 次未分享成功后发送，最多 1024 字符；附「分享手机号」回复按钮（Share Phone）+ 菜单按钮。', { max: WA_LIMITS.shareText, area: true, req: true })}
        </section>
      </div>
      <aside class="mc-side"><div class="viber-preview-caption">WhatsApp 预览</div><div id="mc-preview"></div></aside>
    </div>`;
  renderErrors();
  renderPreview();
  waUpdateCounters();
  bindWaMenuSort();
  refreshIcons();
}

/* 菜单项拖动排序 */
function bindWaMenuSort() {
  const box = document.getElementById('wa-menu-list');
  if (!box) return;
  let dragEl = null;
  box.querySelectorAll('.wa-mc-item').forEach(el => {
    el.draggable = true;
    el.addEventListener('dragstart', e => {
      if (e.target.closest('input, select, button')) { e.preventDefault(); return; }
      dragEl = el; el.classList.add('dragging');
    });
    el.addEventListener('dragover', e => {
      e.preventDefault();
      if (!dragEl || el === dragEl) return;
      const r = el.getBoundingClientRect();
      box.insertBefore(dragEl, e.clientY < r.top + r.height / 2 ? el : el.nextSibling);
    });
    el.addEventListener('dragend', () => {
      if (dragEl) dragEl.classList.remove('dragging');
      dragEl = null;
      const ids = [...box.querySelectorAll('.wa-mc-item')].map(x => x.dataset.id);
      const map = Object.fromEntries(cfg.items.map(it => [it.id, it]));
      const next = ids.map(id => map[id]).filter(Boolean);
      if (next.some((it, i) => it !== cfg.items[i])) { cfg.items = next; dirty = true; render(); }
    });
  });
}

/* ---------- 预览 ---------- */
function waPvFmt(t) { return esc(t || '').replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }
function waPvIn(t) { return `<div class="wa-msg"><div class="wa-bubble">${t}</div></div>`; }
function waPvOut(t) { return `<div class="wa-out"><span>${esc(t)}</span></div>`; }
function waPvBtns(list) { return `<div class="wa-btns">${list.map(t => `<button class="wa-btn" type="button">↩ ${esc(t)}</button>`).join('')}</div>`; }

function waPreviewHtml() {
  const bot = (DB.bots || []).find(b => b.id === filters.bot);
  const has = cfg.items.length > 0;
  const menuBtns = has ? [cfg.menuBtn || 'Menu'] : [];
  let body = '';
  const shareBtn = '<div class="wa-btns"><button class="wa-btn wa-btn-share" type="button">📞 Share phone number</button></div>';
  if (sim === 'ask') {
    body = waPvOut('How do I withdraw?') + `<div class="wa-msg"><div class="wa-bubble">${waPvFmt(cfg.askMsg)}</div>${waPvBtns([cfg.transferBtn].concat(menuBtns))}</div>`
      + '<div class="wa-sysnote">用户点转接按钮才转人工；不点继续打字会再次回复询问消息</div>';
  } else if (sim === 'support') {
    body = waPvOut(cfg.transferBtn || 'Chat with Agent') + `<div class="wa-msg"><div class="wa-bubble">${waPvFmt(cfg.joinMsg)}</div>${waPvBtns([cfg.endBtn || 'End Chat'])}</div>`
      + waPvIn('Hi, this is Anna from support. How can I help you?') + `<div class="wa-sysnote">坐席回复原样发出，不附按钮；最后一条消息后 ${esc(cfg.supportTimeout)} 分钟无新消息自动结束，进入「${esc(flowById(cfg.endFlowId)?.name || '结束后对话流')}」</div>`;
  } else if (sim === 'share') {
    body = `<div class="wa-msg"><div class="wa-bubble">${waPvFmt(cfg.sharePrompt)}</div>${shareBtn}</div>` + waPvOut('09171234567')
      + `<div class="wa-msg"><div class="wa-bubble">${waPvFmt(cfg.sharePrompt)}</div>${shareBtn}</div><div class="wa-sysnote">打字 / 名片不算分享，重发分享提示文案（计 1 次）</div>`;
  } else if (sim === 'nonph') {
    body = waPvOut('📇 +1 415 555 0101') + `<div class="wa-msg"><div class="wa-bubble">${waPvFmt(cfg.nonPhTip)}</div>${shareBtn}</div>`;
  } else if (sim === 'retry') {
    body = `<div class="wa-sysnote">连续 3 次未分享成功：停止自动重发</div><div class="wa-msg"><div class="wa-bubble">${waPvFmt(cfg.retryTip)}</div>${waPvBtns(['Share Phone'].concat(menuBtns))}</div>`;
  } else if (has) {
    body = waPvOut(cfg.keywords[0] || 'menu') + `<div class="wa-msg"><div class="wa-bubble">${waPvFmt(cfg.menuBody)}<div class="wa-list-entry">☰ ${esc(cfg.listBtn || 'Options')}</div>
      <div class="wa-sheet"><div class="wa-sheet-title">${esc(cfg.listBtn || 'Options')}</div>${cfg.items.map(it => `<div class="wa-row"><div><div class="wa-row-t">${esc(it.title || '未命名')}</div>${it.desc ? `<div class="wa-row-d">${esc(it.desc)}</div>` : ''}</div><span class="wa-radio"></span></div>`).join('')}</div></div></div>`;
  } else {
    body = '<div class="viber-empty">未配置菜单：不追加菜单按钮，关键词不生效</div>';
  }
  return `
    <div class="ms-sim"><label>模拟：<select onchange="setSim(this.value)">
      <option value="">菜单列表（用户发关键词）</option>
      ${cfg.boundToSupport ? '' : `<option value="ask"${sim === 'ask' ? ' selected' : ''}>已绑定用户打字（先询问）</option>`}
      <option value="support"${sim === 'support' ? ' selected' : ''}>客服接入</option>
      <option value="share"${sim === 'share' ? ' selected' : ''}>分享手机号（打字未分享）</option>
      <option value="nonph"${sim === 'nonph' ? ' selected' : ''}>分享了非 PH 号码</option>
      <option value="retry"${sim === 'retry' ? ' selected' : ''}>3 次未成功（重试提示）</option>
    </select></label></div>
    <div class="viber-chat wa-chat" style="min-height:420px">
      <div class="viber-chat-head wa-head"><span class="avatar">${esc((bot?.botName || 'B').slice(0, 1).toUpperCase())}</span><div class="meta"><div class="name">${esc(bot?.botName || 'Bot')}</div><div class="sub">WhatsApp</div></div></div>
      <div class="viber-chat-body wa-body">${body}</div>
      <div class="wa-composer"><span class="wa-input">Message</span><span class="wa-mic">🎤</span></div>
    </div>
    <div class="ms-note">近似预览，以 WhatsApp 实际显示为准</div>`;
}
