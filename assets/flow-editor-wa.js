/* 对话流编辑器 · WhatsApp（WA PRD 6.3）：消息类型 / 按钮类型二选一 / 动态正文上限 / 卡片与轮播 / 自动追加菜单按钮与 URL 提示文案 / 预览 */

let waListOpen = false;   // 预览：列表展开态
let waMenuShown = false;  // 预览：点了菜单按钮，追加菜单列表消息
let waMenuListOpen = false;

function isWa() { return draft?.platform === 'whatsapp'; }
function waCfgOfDraft() { return getWaCfg(draft.productLineId, draft.botId); }
function waMenuOn(cfg) { return !!(cfg && (cfg.items || []).length); }
function waSorted(list) { return (list || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0)); }
function waIsGif(img) { return /^data:image\/gif/i.test(img || '') || /\.gif(\?|$)/i.test(img || ''); }
function waHttps(u) { return /^https:\/\/[^\s]+$/.test((u || '').trim()); }

function waCards(p) {
  if (!p) return [];
  return [
    { image: p.image || '', text: p.cardText || '', buttons: p.cardButtons || [], urlBtn: p.urlBtn || { text: '', url: '' } },
    ...(p.moreCards || []).map(c => ({ image: c.image || '', text: c.text || '', buttons: c.buttons || [], urlBtn: c.urlBtn || { text: '', url: '' } }))
  ];
}

/* 渲染模型：决定发出的消息形态、是否追加菜单按钮、正文上限 */
function waModel(p, cfg) {
  const menuOn = waMenuOn(cfg);
  const isCard = p.waType === 'card';
  const cards = isCard ? waCards(p) : [];
  const isCarousel = isCard && cards.length > 1;
  const bt = p.btnType || 'reply';
  const own = waSorted(p.cardButtons);
  const tip = (cfg.urlTip || '').trim();
  const m = { isCard, isCarousel, cards, btnType: bt, own, menuAppend: false, menuNote: '', kind: 'text', tip: '', limit: WA_LIMITS.textBody };
  const body = p.text || '';
  if (bt === 'url' && tip) m.tip = tip;
  m.body = m.tip ? `${body}${body ? '\n' : ''}${m.tip}` : body;
  if (isCarousel) {
    m.kind = 'carousel';
    m.limit = WA_LIMITS.btnBody;
    m.bodyLen = m.body.length;
    return m;
  }
  if (isCard) {
    m.kind = 'card';
    m.limit = WA_LIMITS.btnBody;
    const ct = cards[0].text || '';
    m.bodyLen = ct.length + m.body.length + (ct && m.body ? 1 : 0);
    if (bt === 'reply' && menuOn) {
      if (own.length < WA_LIMITS.singleReplies) m.menuAppend = true;
      else m.menuNote = 'full';
    }
    return m;
  }
  m.bodyLen = m.body.length;
  if (bt === 'none') { m.kind = 'text'; m.limit = WA_LIMITS.textBody; return m; }
  if (bt === 'url') { m.kind = 'url'; m.limit = WA_LIMITS.btnBody; return m; }
  if (menuOn) {
    if (own.length < WA_LIMITS.textReplies) m.menuAppend = true;
    else m.menuNote = 'full';
    if (own.length > 2 && own.length < WA_LIMITS.textReplies) m.menuNote = 'list';
  }
  const total = own.length + (m.menuAppend ? 1 : 0);
  if (!total) { m.kind = 'text'; m.limit = WA_LIMITS.textBody; }
  else if (total <= 3) { m.kind = 'buttons'; m.limit = WA_LIMITS.btnBody; }
  else { m.kind = 'list'; m.limit = WA_LIMITS.textBody; }
  return m;
}

function waReplyLimit(p, ci) {
  if (!p || p.waType !== 'card') return WA_LIMITS.textReplies;
  return 1 + (p.moreCards || []).length > 1 ? WA_LIMITS.carouselReplies : WA_LIMITS.singleReplies;
}

/* 页面校验：返回 [{key, text, level}]，key 对应表单字段错误位 */
function waPageIssues(p, cfg) {
  const out = [];
  const err = (key, text) => out.push({ key, text, level: 'err' });
  const warn = (key, text) => out.push({ key, text, level: 'warn' });
  const m = waModel(p, cfg);
  const L = WA_LIMITS;
  if (m.isCarousel && m.btnType === 'none') err('type', '轮播页面不能选「无」（每张卡至少 1 个按钮）');
  if (!(p.text || '').trim() && (!m.isCard || m.isCarousel)) err('body', '请填写正文');
  if (m.bodyLen > m.limit) err('body', `正文最多 ${m.limit} 字符`);
  if (m.isCard && m.cards.length > L.cards) err('cards', `最多 ${L.cards} 张卡片`);
  m.cards.forEach((c, i) => {
    if (m.isCarousel && !c.image) err(`card-${i}-img`, '轮播每张卡片必须有图片');
    if (c.image && waIsGif(c.image)) err(`card-${i}-img`, '不支持动图');
    if (m.isCarousel) {
      if ((c.text || '').length > L.carouselCardText) err(`card-${i}-text`, `卡片文字最多 ${L.carouselCardText} 字符`);
      if (((c.text || '').match(/\n/g) || []).length > L.carouselNewlines) err(`card-${i}-text`, `卡片文字最多 ${L.carouselNewlines} 个换行`);
    }
  });
  const btnGroups = m.isCarousel ? m.cards.map(c => c.buttons) : [p.cardButtons || []];
  if (m.btnType === 'reply' || (m.isCarousel && m.btnType === 'none')) {
    const lim = waReplyLimit(p, 0);
    btnGroups.forEach((g, i) => {
      if (!g.length) err(`btns-${i}`, m.isCarousel ? '每张卡片至少 1 个回复按钮' : '请至少添加 1 个回复按钮（或将按钮类型改为「无」）');
      if (g.length > lim) err(`btns-${i}`, `回复按钮最多 ${lim} 个`);
    });
    if (m.isCarousel && new Set(btnGroups.map(g => g.length)).size > 1) err('btns-0', '轮播每张卡片的按钮数量必须一致');
    const all = btnGroups.flat();
    const seen = {};
    const menuT = waNorm(cfg.menuBtn || 'Menu');
    all.forEach(b => {
      const t = (b.text || '').trim();
      const gi = btnGroups.findIndex(g => g.includes(b));
      if (!t) err(`btns-${gi}`, '请填写按钮文案');
      if (t.length > L.btnTitle) err(`btns-${gi}`, `按钮文案最多 ${L.btnTitle} 字符`);
      if (t && seen[waNorm(t)]) err(`btns-${gi}`, '按钮文案不能重复');
      seen[waNorm(t)] = true;
      if (m.menuAppend && t && waNorm(t) === menuT) err(`btns-${gi}`, '按钮文案不能与菜单按钮文案相同');
      if ((b.desc || '').length > L.btnDesc) err(`btns-${gi}`, `按钮描述最多 ${L.btnDesc} 字符`);
      if (b.event === 'Event' && b.eventType === 'OpenMenu' && !waMenuOn(cfg)) err(`btns-${gi}`, `按钮「${t}」：该 Bot 未配置菜单，「打开菜单」不可选`);
      if (b.event === 'Url') err(`btns-${gi}`, `按钮「${t}」：回复按钮不支持 URL，请将按钮类型改为 URL`);
    });
  }
  if (m.btnType === 'url') {
    (m.isCard ? m.cards : [{ urlBtn: p.urlBtn || {} }]).forEach((c, i) => {
      const u = c.urlBtn || {};
      if (!(u.text || '').trim()) err(`url-${i}`, '请填写 URL 按钮文案');
      else if (u.text.length > L.btnTitle) err(`url-${i}`, `按钮文案最多 ${L.btnTitle} 字符`);
      if (!waHttps(u.url)) err(`url-${i}`, '请输入合法的 https 链接');
    });
  }
  if (m.menuNote === 'list') warn('auto', '已配置菜单，按钮超过 2 个将以列表形式展示');
  if (m.menuNote === 'full') warn('auto', '按钮已满，本页不显示菜单按钮');
  return out;
}

function waIssues() {
  if (!isWa()) return [];
  const cfg = waCfgOfDraft();
  const out = [];
  sortedPages(draft).forEach(p => {
    waPageIssues(p, cfg).forEach(i => out.push({ level: i.level, text: `${p.name || p.id}：${i.text}` }));
  });
  return out;
}

function waIssuesBannerHtml() {
  const list = waIssues();
  const errs = list.filter(i => i.level === 'err');
  if (!errs.length) {
    const warns = list.filter(i => i.level === 'warn');
    return `<div class="ms-issues ok">WhatsApp 渠道校验通过${warns.length ? `<div style="color:#B26B00;margin-top:4px">${warns.map(w => `提示　${esc(w.text)}`).join('<br>')}</div>` : ''}</div>`;
  }
  return `<div class="ms-issues"><div class="ms-issues-title">WhatsApp 渠道校验：${errs.length} 项超限，${list.length - errs.length} 项提示</div>${list.map(i => `<div class="ms-issue ${i.level}">${i.level === 'err' ? '超限' : '提示'}　${esc(i.text)}</div>`).join('')}</div>`;
}

function waPageMeta(p) {
  const cfg = waCfgOfDraft();
  const m = waModel(p, cfg);
  const parts = [m.isCard ? (m.isCarousel ? `${m.cards.length} 张卡片（轮播）` : '单卡片') : '纯文本'];
  if (m.btnType === 'none') parts.push('无按钮');
  else if (m.btnType === 'url') parts.push('URL 按钮');
  else {
    const n = m.isCarousel ? (m.cards[0].buttons || []).length : m.own.length;
    parts.push(`${n} 个回复按钮${m.isCarousel ? '/卡' : ''}`);
    if (m.menuAppend) parts.push('+ 菜单按钮');
    if (m.kind === 'list') parts.push('以列表发送');
  }
  if (p.needBind) parts.push('需绑定');
  return parts.join(' · ');
}

/* ---------- 页面抽屉表单 ---------- */
function waBtnRowsHtml(ci) {
  const src = cardListOf(ci);
  const list = waSorted(src);
  if (!list.length) return '<div class="table-empty" style="padding:12px">暂无回复按钮</div>';
  return list.map(b => {
    const idx = src.indexOf(b);
    const act = b.event === 'Event' ? waEventLabel(b.eventType) : (b.event === 'Page' ? `页面：${pageById(draft, b.pageId)?.name || b.pageId || '-'}` : (b.event === 'Flow' ? `对话流：${flowById(b.flowId)?.name || b.flowId || '-'}` : eventLabel(b.event)));
    return `<div class="btn-row">
      <div class="grow">${esc(b.text || '未命名')} · ${esc(act)}${b.desc ? ` · <span class="cell-muted">${esc(b.desc)}</span>` : ''}${b.needBind ? ' · 需绑定' : ''}</div>
      <button class="link-btn" type="button" onclick="openButtonEdit('card', ${idx}, ${ci})">编辑</button>
      <button class="link-btn link-btn-danger" type="button" onclick="deleteCardButton(${idx}, ${ci})">删除</button>
    </div>`;
  }).join('');
}

function waBtnAreaHtml(p, ci) {
  const bt = p.btnType || 'reply';
  const isCard = p.waType === 'card';
  const carousel = isCard && 1 + (p.moreCards || []).length > 1;
  if (bt === 'none') return `<div class="field"><label class="field-label">按钮</label><div class="field-hint">按钮类型为「无」，本页不带按钮${carousel ? '（轮播页不能选「无」）' : ''}</div><div class="field-error" id="err-btns-${ci}"></div></div>`;
  if (bt === 'url') {
    const u = (ci ? (p.moreCards[ci - 1].urlBtn = p.moreCards[ci - 1].urlBtn || { text: '', url: '' }) : (p.urlBtn = p.urlBtn || { text: '', url: '' }));
    return `<div class="field">
      <label class="field-label">URL 按钮<span class="req">*</span><span class="counter">${carousel ? '每张卡 1 个' : '每页 1 个'}</span></label>
      <div class="wa-url-row">
        <input class="input" data-url="text" data-ci="${ci}" placeholder="按钮文案，最多 20 字符" value="${esc(u.text || '')}" />
        <input class="input" data-url="url" data-ci="${ci}" placeholder="https://" value="${esc(u.url || '')}" />
      </div>
      <div class="field-error" id="err-url-${ci}"></div>
      <div class="field-hint">仅支持 https 链接；点击用设备默认浏览器打开，不回传系统；链接自动登录沿用 V1</div>
    </div>`;
  }
  const lim = waReplyLimit(p, ci);
  const n = cardListOf(ci).length;
  return `<div class="field">
      <label class="field-label">回复按钮<span class="req">*</span><span class="counter">${isCard ? (carousel ? `轮播每卡最多 ${lim} 个，各卡数量一致` : '卡片最多 3 个') : '纯文本最多 10 个'}（${n}/${lim}）</span></label>
      <div class="btn-list">${waBtnRowsHtml(ci)}</div>
      <button class="btn btn-outline" type="button" ${n >= lim ? 'disabled' : ''} onclick="addCardButton(${ci})">添加回复按钮</button>
      <div class="field-error" id="err-btns-${ci}"></div>
      ${ci === 0 ? '<div class="ms-issue warn" id="wa-btn-hint-0" style="display:none;margin-top:6px"></div>' : ''}
    </div>`;
}

function waPageFieldsHtml(p) {
  if (!p.waType) p.waType = 'text';
  if (!p.btnType) p.btnType = 'reply';
  const isCard = p.waType === 'card';
  const cards = isCard ? 1 + (p.moreCards || []).length : 0;
  const carousel = cards > 1;
  const typeSel = `<div class="field">
      <label class="field-label">消息类型<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="pg-watype" value="text" ${!isCard ? 'checked' : ''} onchange="waSetType('text')"> 纯文本</label>
        <label><input type="radio" name="pg-watype" value="card" ${isCard ? 'checked' : ''} onchange="waSetType('card')"> 卡片</label>
      </div>
      <div class="field-hint">卡片数 1 为单卡，2~10 为轮播。切换类型不删除已填内容，但只发布当前类型的内容</div>
    </div>
    <div class="field">
      <label class="field-label">按钮类型<span class="req">*</span></label>
      <div class="radio-group">
        <label${carousel ? ' title="轮播页不能选「无」（每张卡至少 1 个按钮）"' : ''}><input type="radio" name="pg-btntype" value="none" ${p.btnType === 'none' ? 'checked' : ''} ${carousel ? 'disabled' : ''} onchange="waSetBtnType('none')"> 无</label>
        <label><input type="radio" name="pg-btntype" value="reply" ${p.btnType === 'reply' ? 'checked' : ''} onchange="waSetBtnType('reply')"> 回复按钮</label>
        <label><input type="radio" name="pg-btntype" value="url" ${p.btnType === 'url' ? 'checked' : ''} onchange="waSetBtnType('url')"> URL</label>
      </div>
      <div class="field-error" id="err-type"></div>
      <div class="field-hint">二选一：一次点击只发一条消息。回复按钮点击后回传系统；URL 按钮打开链接，不回传系统</div>
    </div>
    <div class="field">
      <label class="field-label">正文${!isCard || carousel ? '<span class="req">*</span>' : ''}<span class="counter" id="cnt-pg-text"></span></label>
      <textarea class="textarea" id="pg-text" rows="5" placeholder="${carousel ? '轮播主消息，必填' : (isCard ? '单卡选填，与卡片文字合并显示' : '请输入正文')}，支持 {nickname} 等占位符">${esc(p.text || '')}</textarea>
      <div class="field-error" id="err-pg-text"></div>
      <div class="field-hint">建议一屏内看完（约 300 字）</div>
      <div class="field-hint" id="wa-body-hint"></div>
    </div>`;
  if (!isCard) return typeSel + waBtnAreaHtml(p, 0) + waAutoBoxHtml();
  const more = p.moreCards || [];
  const cardBlock = (i, c) => `
      <div class="ms-more-card">
        <div class="ms-more-head"><b>卡片 ${i + 1}</b>${i > 0 ? `<button class="link-btn link-btn-danger" type="button" onclick="deleteMoreCard(${i - 1})">删除卡片</button>` : ''}</div>
        <div class="field"><label class="field-label">卡片图片${carousel ? '<span class="req">*</span>' : ''}</label>${uploadFieldHtml(i ? 'pg-mc-img-' + (i - 1) : 'pg-image', c.image)}
          <div class="field-error" id="err-card-${i}-img"></div>
          <div class="field-hint">jpg / png，≤5MB；${carousel ? '轮播每张卡片必须有图片' : '单卡选填'}；不支持动图</div></div>
        <div class="field"><label class="field-label">卡片文字<span class="counter" id="cnt-card-${i}"></span></label>
          <textarea class="textarea" rows="2" ${i ? `data-mc="text" data-i="${i - 1}"` : 'id="pg-cardtext"'} placeholder="最多 160 字符，最多 2 个换行">${esc(c.text || '')}</textarea>
          <div class="field-error" id="err-card-${i}-text"></div>
          <div class="field-hint">${carousel ? '轮播：≤160 字符，≤2 个换行' : '单卡：与正文合计 ≤1024'}；WhatsApp 卡片没有标题 / 副标题之分</div></div>
        ${carousel || i === 0 ? waBtnAreaHtml(p, i) : ''}
      </div>`;
  return typeSel + `
    <div class="field">
      <label class="field-label">卡片（共 ${cards} 张，${carousel ? '轮播' : '单卡'}；最多 ${WA_LIMITS.cards} 张）</label>
      ${cardBlock(0, { image: p.image, text: p.cardText })}
      ${more.map((c, i) => cardBlock(i + 1, c)).join('')}
      <button class="btn btn-outline" type="button" ${cards >= WA_LIMITS.cards ? 'disabled' : ''} onclick="waAddCard()">添加卡片</button>
      <div class="field-error" id="err-cards"></div>
    </div>` + waAutoBoxHtml();
}

function waAutoBoxHtml() {
  return `<div class="field"><label class="field-label">系统自动追加</label><div class="wa-auto" id="wa-auto-hints"></div></div>`;
}

function waAutoHints(p, cfg, m) {
  const out = [];
  const menuOn = waMenuOn(cfg);
  if (!menuOn) out.push('该 Bot 未在「IM Bot 配置」配置菜单：不追加菜单按钮，「打开菜单」事件不可选');
  else if (m.btnType === 'reply' && !m.isCarousel) {
    if (m.menuAppend) out.push(`菜单按钮「${cfg.menuBtn || 'Menu'}」追加在最后一个按钮之后`);
    if (m.menuNote === 'list') out.push('<b class="wa-warn">已配置菜单，按钮超过 2 个将以列表形式展示</b>');
    if (m.menuNote === 'full') out.push('<b class="wa-warn">按钮已满，本页不显示菜单按钮</b>');
  } else if (m.isCarousel) out.push('轮播页不追加菜单按钮');
  else if (m.btnType === 'url') out.push('URL 页面不追加菜单按钮');
  if (m.btnType === 'url') out.push(cfg.urlTip ? `URL 页面提示文案「${esc(cfg.urlTip)}」换行追加到正文末尾，计入正文长度` : 'IM Bot 配置未填 URL 页面提示文案，不追加');
  if (m.kind === 'list') out.push(`以列表发送：入口按钮与分组标题为「${esc(cfg.listBtn || 'Options')}」（IM Bot 配置）；按钮描述作为行描述显示`);
  return out.map(t => `<div>· ${t}</div>`).join('');
}

function waSyncPageForm() {
  const p = pageDraft;
  const ct = document.getElementById('pg-cardtext');
  if (ct) p.cardText = ct.value;
  document.querySelectorAll('#page-form-host [data-mc="text"]').forEach(el => {
    const c = (p.moreCards || [])[Number(el.dataset.i)];
    if (c) c.text = el.value;
  });
  document.querySelectorAll('#page-form-host [data-url]').forEach(el => {
    const ci = Number(el.dataset.ci);
    const u = ci ? (p.moreCards[ci - 1].urlBtn = p.moreCards[ci - 1].urlBtn || { text: '', url: '' }) : (p.urlBtn = p.urlBtn || { text: '', url: '' });
    u[el.dataset.url] = el.value;
  });
}

function waSetType(v) {
  syncPageForm();
  pageDraft.waType = v;
  pageDirty = true;
  renderPageDrawer();
}

function waSetBtnType(v) {
  syncPageForm();
  const prev = pageDraft.btnType || 'reply';
  if (prev !== v && prev !== 'none' && v !== 'none') showToast('切换后另一类按钮不会发送');
  pageDraft.btnType = v;
  pageDirty = true;
  renderPageDrawer();
}

function waAddCard() {
  syncPageForm();
  if (1 + (pageDraft.moreCards || []).length >= WA_LIMITS.cards) { showToast('最多 10 张卡片', 'err'); return; }
  pageDraft.moreCards = pageDraft.moreCards || [];
  pageDraft.moreCards.push({ id: nextId('wmc'), text: '', image: '', buttons: [], urlBtn: { text: '', url: '' } });
  pageDirty = true;
  renderPageDrawer();
}

function waUpdatePageErrors() {
  const p = pageDraft;
  const cfg = waCfgOfDraft();
  const m = waModel(p, cfg);
  const issues = waPageIssues(p, cfg);
  const host = document.getElementById('page-form-host');
  if (host) host.querySelectorAll('.field-error[id]').forEach(el => fieldError(el.id, ''));
  const map = {};
  issues.filter(i => i.level === 'err').forEach(i => {
    const id = i.key === 'body' ? 'err-pg-text' : `err-${i.key}`;
    if (!map[id]) map[id] = [];
    if (!map[id].includes(i.text)) map[id].push(i.text);
  });
  Object.entries(map).forEach(([id, msgs]) => fieldError(id, msgs.join('；')));
  const c = document.getElementById('cnt-pg-text');
  if (c) c.textContent = m.tip ? ` ${m.bodyLen}/${m.limit}（含提示文案 ${m.tip.length + 1}）` : ` ${m.bodyLen}/${m.limit}`;
  const bh = document.getElementById('wa-body-hint');
  if (bh) {
    const kindTxt = { text: '文本消息', buttons: '回复按钮消息', list: '列表消息', url: 'URL 按钮消息', card: '单卡片消息', carousel: '轮播主消息' }[m.kind];
    bh.textContent = `当前以「${kindTxt}」发送，正文上限 ${m.limit}${m.kind === 'card' ? '（卡片文字 + 正文合计）' : ''}${m.tip ? '，含 URL 页面提示文案' : ''}`;
  }
  waCards(p).forEach((cd, i) => {
    const e = document.getElementById(`cnt-card-${i}`);
    if (e) e.textContent = m.isCarousel ? ` ${(cd.text || '').length}/${WA_LIMITS.carouselCardText}` : ` ${(cd.text || '').length}`;
  });
  const bhint = document.getElementById('wa-btn-hint-0');
  if (bhint) {
    const t = m.menuNote === 'list' ? '已配置菜单，按钮超过 2 个将以列表形式展示' : (m.menuNote === 'full' ? '按钮已满，本页不显示菜单按钮' : '');
    bhint.textContent = t;
    bhint.style.display = t ? '' : 'none';
  }
  const auto = document.getElementById('wa-auto-hints');
  if (auto) auto.innerHTML = waAutoHints(p, cfg, m);
  const bad = issues.some(i => i.level === 'err');
  const btn = document.getElementById('pageSaveBtn');
  if (btn) btn.disabled = bad;
  return bad;
}

/* ---------- 回复按钮抽屉 ---------- */
function waBtnFieldsHtml(b) {
  return `
    <div class="field">
      <label class="field-label">按钮文案<span class="req">*</span><span class="counter" id="cnt-bt-text"></span></label>
      <input class="input" id="bt-text" placeholder="最多 20 字符" value="${esc(b.text)}" oninput="onBtTextInput()" />
      <div class="field-error" id="err-bt-text"></div>
      <div class="field-hint">同页不重复；以列表发送时作为行标题</div>
    </div>
    <div class="field">
      <label class="field-label">按钮描述<span class="counter" id="cnt-bt-desc"></span></label>
      <input class="input" id="bt-desc" placeholder="最多 72 字符" value="${esc(b.desc || '')}" oninput="onBtTextInput()" />
      <div class="field-error" id="err-bt-desc"></div>
      <div class="field-hint">仅以列表发送时展示，按钮形式发送时忽略</div>
    </div>
    ${needBindFieldHtml('bt-bind', !!b.needBind)}
    ${actionFieldsHtml(b)}`;
}

function waOnBtInput() {
  const t = document.getElementById('bt-text')?.value || '';
  const d = document.getElementById('bt-desc')?.value || '';
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('cnt-bt-text', ` ${t.length}/${WA_LIMITS.btnTitle}`);
  set('cnt-bt-desc', ` ${d.length}/${WA_LIMITS.btnDesc}`);
  fieldError('err-bt-text', t.length > WA_LIMITS.btnTitle ? `按钮文案最多 ${WA_LIMITS.btnTitle} 字符` : '');
  fieldError('err-bt-desc', d.length > WA_LIMITS.btnDesc ? `按钮描述最多 ${WA_LIMITS.btnDesc} 字符` : '');
  const sb = document.getElementById('buttonSaveBtn');
  if (sb) sb.disabled = t.length > WA_LIMITS.btnTitle || d.length > WA_LIMITS.btnDesc;
}

function waEventOptionsHtml(sel) {
  const on = waMenuOn(waCfgOfDraft());
  return WA_EVENTS.map(e => {
    const dis = e.value === 'OpenMenu' && !on;
    return `<option value="${e.value}"${sel === e.value ? ' selected' : ''}${dis ? ' disabled' : ''}>${esc(e.label)}${dis ? '（未配置菜单，不可选）' : ''}</option>`;
  }).join('');
}

function waEventHintHtml() {
  return waMenuOn(waCfgOfDraft()) ? '<div class="field-hint">打开菜单：发送 Bot 级菜单（IM Bot 配置）</div>'
    : '<div class="field-hint">该 Bot 未在「IM Bot 配置」配置菜单，「打开菜单」不可选</div>';
}

function waValidateButton(b) {
  if (b.text.length > WA_LIMITS.btnTitle) { showToast(`按钮文案最多 ${WA_LIMITS.btnTitle} 字符`, 'err'); return false; }
  if ((b.desc || '').length > WA_LIMITS.btnDesc) { showToast(`按钮描述最多 ${WA_LIMITS.btnDesc} 字符`, 'err'); return false; }
  if (b.event === 'Event' && b.eventType === 'OpenMenu' && !waMenuOn(waCfgOfDraft())) { showToast('该 Bot 未配置菜单，「打开菜单」不可选', 'err'); return false; }
  const editing = btnCtx.index == null ? null : cardListOf(btnCtx.cardIdx || 0)[btnCtx.index];
  const others = waCards(pageDraft).flatMap(c => c.buttons || []).filter(x => x !== editing);
  if (pageDraft.waType !== 'card') others.splice(0, others.length, ...(pageDraft.cardButtons || []).filter(x => x !== editing));
  if (others.some(x => waNorm(x.text) === waNorm(b.text))) { showToast('按钮文案不能重复', 'err'); return false; }
  return true;
}

/* ---------- 预览 ---------- */
function waFmt(text) {
  return esc(interpolatePreview(text))
    .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
    .replace(/(^|[\s>])_([^_\n]+)_/g, '$1<i>$2</i>')
    .replace(/~([^~\n]+)~/g, '<s>$1</s>')
    .replace(/\n/g, '<br>');
}

function waBtnHtml(b, isMenu) {
  const jump = isMenu ? 'onclick="waClickMenu()"' : (b.event === 'Page' && b.pageId ? `onclick="previewGoPage('${esc(b.pageId)}')"` : (b.event === 'Event' && b.eventType === 'OpenMenu' ? 'onclick="waClickMenu()"' : ''));
  return `<button class="wa-btn${isMenu ? ' wa-btn-menu' : ''}" type="button" ${jump}>↩ ${esc(b.text || '按钮')}</button>`;
}

function waImgHtml(img) {
  return `<div class="wa-img">${img ? `<img src="${esc(img)}" alt="" onerror="this.style.display='none'"><span>${esc(imagePresetLabel(img) || '图片')}</span>` : '<span>（无图片）</span>'}</div>`;
}

function waListHtml(title, rows, open, toggleFn) {
  return `<div class="wa-list-entry" onclick="${toggleFn}()">☰ ${esc(title)}</div>
    ${open ? `<div class="wa-sheet"><div class="wa-sheet-title">${esc(title)}</div>${rows.map(r => `<div class="wa-row" ${r.click || ''}><div><div class="wa-row-t">${esc(r.title || '未命名')}</div>${r.desc ? `<div class="wa-row-d">${esc(r.desc)}</div>` : ''}</div><span class="wa-radio"></span></div>`).join('')}</div>` : ''}`;
}

function waToggleList() { waListOpen = !waListOpen; waRefreshPreviews(); }
function waToggleMenuList() { waMenuListOpen = !waMenuListOpen; waRefreshPreviews(); }
function waClickMenu() { waMenuShown = true; waMenuListOpen = true; waRefreshPreviews(); }
function waRefreshPreviews() {
  refreshMainPreview();
  if (document.getElementById('pageDrawer')?.classList.contains('open')) {
    const host = document.getElementById('page-preview-host');
    if (host) host.innerHTML = viberPreviewHtml(pageDraft);
  }
}

function waMenuMessageHtml(cfg) {
  const rows = (cfg.items || []).map(it => ({ title: it.title, desc: it.desc, click: it.action === 'Page' && it.flowId === draft.id && it.pageId ? `onclick="previewGoPage('${esc(it.pageId)}')"` : '' }));
  return `<div class="wa-out"><span>${esc(cfg.menuBtn || 'Menu')}</span></div>
    <div class="wa-msg"><div class="wa-bubble">${waFmt(cfg.menuBody || '')}${waListHtml(cfg.listBtn || 'Options', rows, waMenuListOpen, 'waToggleMenuList')}</div></div>`;
}

function whatsappPreviewHtml(page) {
  const botName = botDisplayName();
  const cfg = waCfgOfDraft();
  let inner = '<div class="viber-empty">选择或添加页面后在此预览 WhatsApp 效果</div>';
  if (page) {
    const m = waModel(page, cfg);
    const menuBtn = { text: cfg.menuBtn || 'Menu' };
    const btns = m.own.map(b => waBtnHtml(b)).concat(m.menuAppend ? [waBtnHtml(menuBtn, true)] : []);
    const urlEntry = u => `<div class="wa-url-entry">↗ ${esc((u && u.text) || 'URL 按钮')}</div>`;
    if (m.kind === 'carousel') {
      inner = `<div class="wa-msg"><div class="wa-bubble">${waFmt(m.body) || '<span class="cell-muted">（正文必填）</span>'}</div></div>
        <div class="wa-carousel">${m.cards.map(c => `<div class="wa-ccard">${waImgHtml(c.image)}<div class="wa-ctext">${waFmt(c.text) || '<span class="cell-muted">（卡片文字）</span>'}</div>
          ${m.btnType === 'url' ? urlEntry(c.urlBtn) : `<div class="wa-cbtns">${waSorted(c.buttons).map(b => waBtnHtml(b)).join('')}</div>`}</div>`).join('')}</div>`;
    } else if (m.kind === 'card') {
      const c = m.cards[0];
      const txt = [c.text, m.body].filter(Boolean).join('\n');
      inner = `<div class="wa-msg"><div class="wa-bubble wa-bubble-card">${waImgHtml(c.image)}<div class="wa-bt">${waFmt(txt) || '<span class="cell-muted">（卡片文字 / 正文）</span>'}</div>${m.btnType === 'url' ? urlEntry(c.urlBtn) : ''}</div>
        ${m.btnType === 'reply' ? `<div class="wa-btns">${btns.join('')}</div>` : ''}</div>`;
    } else if (m.kind === 'list') {
      const rows = m.own.map(b => ({ title: b.text, desc: b.desc, click: b.event === 'Page' && b.pageId ? `onclick="previewGoPage('${esc(b.pageId)}')"` : '' }))
        .concat(m.menuAppend ? [{ title: menuBtn.text, desc: '', click: 'onclick="waClickMenu()"' }] : []);
      inner = `<div class="wa-msg"><div class="wa-bubble">${waFmt(m.body) || '<span class="cell-muted">（正文）</span>'}${waListHtml(cfg.listBtn || 'Options', rows, waListOpen, 'waToggleList')}</div></div>`;
    } else if (m.kind === 'url') {
      inner = `<div class="wa-msg"><div class="wa-bubble">${waFmt(m.body) || '<span class="cell-muted">（正文）</span>'}${urlEntry(page.urlBtn)}</div></div>`;
    } else {
      inner = `<div class="wa-msg"><div class="wa-bubble">${waFmt(m.body) || '<span class="cell-muted">（正文）</span>'}</div>${m.kind === 'buttons' ? `<div class="wa-btns">${btns.join('')}</div>` : ''}</div>`;
    }
    if (waMenuShown && waMenuOn(cfg)) inner += waMenuMessageHtml(cfg);
  }
  return `
    <div class="viber-chat wa-chat">
      <div class="viber-chat-head wa-head">
        <span class="avatar">${esc((botName || 'B').slice(0, 1).toUpperCase())}</span>
        <div class="meta"><div class="name">${esc(botName)}</div><div class="sub">WhatsApp · ${esc(page ? (page.name || page.id || '未命名页面') : '未选择页面')}</div></div>
      </div>
      <div class="viber-chat-body wa-body">${inner}</div>
      <div class="wa-composer"><span class="wa-input">Message</span><span class="wa-mic">🎤</span></div>
    </div>
    <div class="ms-note">近似预览，以 WhatsApp 实际显示为准</div>`;
}

/* 切换页面时收起列表 / 菜单 */
const _waPreviewGoPage = previewGoPage;
previewGoPage = function (id) { waListOpen = false; waMenuShown = false; _waPreviewGoPage(id); };
const _waSelectPreviewPage = selectPreviewPage;
selectPreviewPage = function (id) { waListOpen = false; waMenuShown = false; _waSelectPreviewPage(id); };
const _waOpenPageEdit = openPageEdit;
openPageEdit = function (id) { waListOpen = false; waMenuShown = false; _waOpenPageEdit(id); };
