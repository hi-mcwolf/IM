/* 账号换绑流程模拟（换绑 PRD 4.2 / 6.4）：对话流预览、IM Bot 配置预览共用。
   演示数据：当前账号手机号 09171234567（bingoplus3xaixb）；以 0000 结尾的号码视为未注册；其他号码视为已注册。
   预览不发真实短信，任意 4 位数字视为正确。 */

const RB_DEMO = { curPhone: '639171234567', curLogin: 'bingoplus3xaixb' };
let rb = null;

function rbNormPhone(s) {
  const v = String(s || '').replace(/[\s-]/g, '');
  let m = v.match(/^09(\d{9})$/); if (m) return '639' + m[1];
  m = v.match(/^\+?639(\d{9})$/); if (m) return '639' + m[1];
  return '';
}
function rbMaskPhone(p) { return '****' + String(p).slice(-4); }
function rbMaskLogin(s) { s = String(s); return s.length <= 4 ? s : s.slice(0, 2) + '*'.repeat(s.length - 4) + s.slice(-2); }
function rbLoginOf(p) { return p === RB_DEMO.curPhone ? RB_DEMO.curLogin : (p.endsWith('0000') ? '' : 'player' + p.slice(-4)); }

const RB_TEXT = {
  badPhone: 'Please enter a valid PH mobile number, e.g. 09171234567.',
  notReg: "This number isn't registered. Please check and try again.",
  same: 'This number is already linked to your current account.',
  sent: p => `We've sent a 4-digit code to ${rbMaskPhone(p)}. Please enter it within 5 minutes.`,
  wait: n => `Please wait ${n}s before requesting a new code.`,
  badCode: 'Incorrect code. Please try again.',
  limit: "You've reached today's limit. Please try again tomorrow.",
  tooMany: 'Too many attempts. Please try again later.',
  timeout: 'Account change timed out. Tap Change Account to start again.',
  ok: l => `Your account has been changed to ${rbMaskLogin(l)}.`
};

/* 入口：platform = viber / messenger / whatsapp；rc = { prompt, image }；btnText = 用户点的按钮文案 */
function rebindSim(platform, rc, btnText) {
  rb = { platform, rc, step: 'phone', errors: 0, sends: 0, phone: '', lastSend: 0, done: false, msgs: [] };
  rbOut(btnText || 'Change Account');
  if (rc.image) rbIn(`<div class="rb-img">${/^(data:|https?:)/.test(rc.image) ? `<img src="${esc(rc.image)}" alt="" onerror="this.replaceWith('图片')">` : '图片'}</div>`, true);
  rbIn(esc(rc.prompt || '（未配置提示文案）'), true);
  rbSys(platform === 'whatsapp' ? '进入「换绑中」；WhatsApp 输入框始终显示' : platform === 'messenger' ? '进入「换绑中」，键盘显示（键盘默认显示 = 关时为用户级覆盖）' : '进入「换绑中」，本期间发送的消息键盘设为显示');
  rbOpen();
}

function rbIn(html, raw, resend) { rb.msgs.push({ who: 'bot', html: raw ? html : esc(html), resend: !!resend }); }
function rbOut(t) { rb.msgs.push({ who: 'user', html: esc(t) }); }
function rbSys(t) { rb.msgs.push({ who: 'sys', html: esc(t) }); }

function rbExit(text, note) {
  if (text) rbIn(text);
  rbSys(note || '退出换绑，键盘按配置恢复');
  rb.done = true;
}

function rbErr(text) {
  rb.errors += 1;
  if (rb.errors >= REBIND_LIMITS.maxErrors) { rbExit(RB_TEXT.tooMany, `错误累计 ${rb.errors} 次，退出换绑，键盘按配置恢复`); return; }
  rbIn(text, false, rb.step === 'code');
  rbSys(`错误 ${rb.errors}/${REBIND_LIMITS.maxErrors}`);
}

function rbSend(p) {
  if (rb.sends >= REBIND_LIMITS.dailySends) { rbExit(RB_TEXT.limit, '当日发送次数已达上限，退出换绑'); return; }
  rb.sends += 1; rb.phone = p; rb.step = 'code'; rb.lastSend = Date.now();
  rbIn(RB_TEXT.sent(p), false, true);
  rbSys(`已发送验证码（今日第 ${rb.sends}/${REBIND_LIMITS.dailySends} 次）；预览中任意 4 位数字视为正确`);
}

function rbHandlePhone(p) {
  const login = rbLoginOf(p);
  if (!login) { rbErr(RB_TEXT.notReg); return; }
  if (p === RB_DEMO.curPhone) { rbExit(RB_TEXT.same); return; }
  rbSend(p);
}

function rbSubmit() {
  const inp = document.getElementById('rb-input');
  const v = (inp.value || '').trim();
  if (!v || !rb || rb.done) return;
  inp.value = '';
  rbOut(v);
  const p = rbNormPhone(v);
  if (rb.step === 'phone') {
    if (!p) rbErr(RB_TEXT.badPhone); else rbHandlePhone(p);
  } else if (p) {
    rbSys('等待验证码时输入了手机号：按新号码处理，原验证码失效');
    rbHandlePhone(p);
  } else if (/^\d{4}$/.test(v)) {
    const login = rbLoginOf(rb.phone);
    rbIn(RB_TEXT.ok(login));
    rbSys(`关联已更新：${RB_DEMO.curLogin} → ${login}；写变更记录「用户换绑」`);
    rbExit('', '退出换绑，键盘按配置恢复；按新账号标签重新匹配策略，发送命中对话流首页');
  } else {
    rbErr(RB_TEXT.badCode);
  }
  rbRender();
}

function rbResend() {
  if (!rb) return;
  rbOut('Resend');
  if (rb.done) { rbIn(RB_TEXT.timeout); rbSys('已退出换绑，历史上的 Resend 不处理'); rbRender(); return; }
  const left = REBIND_LIMITS.resendSec - Math.floor((Date.now() - rb.lastSend) / 1000);
  if (left > 0) rbIn(RB_TEXT.wait(left), false, true); else rbSend(rb.phone);
  rbRender();
}

function rbTimeout() {
  if (!rb || rb.done) return;
  rbExit(RB_TEXT.timeout, `${REBIND_LIMITS.idleMinutes} 分钟无输入，退出换绑，键盘按配置恢复`);
  rbRender();
}

function rbResendHtml() {
  if (rb.platform === 'messenger') return '<div class="rb-btns"><button class="ms-qr" type="button" onclick="rbResend()">Resend</button></div>';
  if (rb.platform === 'whatsapp') return '<div class="rb-btns"><button class="wa-btn" type="button" onclick="rbResend()">↩ Resend</button></div>';
  return '<div class="rb-btns"><button class="viber-card-btn primary" type="button" onclick="rbResend()">Resend</button></div>';
}

function rbRender() {
  const body = document.getElementById('rb-body');
  if (!body) return;
  const last = rb.msgs.map((m, i) => (m.resend ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
  body.innerHTML = rb.msgs.map((m, i) => m.who === 'user' ? `<div class="rb-user"><span>${m.html}</span></div>`
    : m.who === 'sys' ? `<div class="rb-sys">${m.html}</div>`
    : `<div class="rb-bot"><div class="rb-bubble">${m.html}</div>${m.resend && (rb.platform !== 'messenger' || i === last) ? rbResendHtml() : ''}</div>`).join('');
  body.scrollTop = body.scrollHeight;
  const inp = document.getElementById('rb-input');
  if (inp) inp.placeholder = rb.done ? '已退出换绑' : (rb.step === 'phone' ? '输入手机号，如 09171234567' : '输入 4 位验证码（或新手机号）');
  const st = document.getElementById('rb-state');
  if (st) st.textContent = rb.done ? '状态：已退出换绑' : `状态：换绑中 · ${rb.step === 'phone' ? '等待手机号' : '等待验证码'} · 错误 ${rb.errors}/${REBIND_LIMITS.maxErrors}`;
}

function rbClose() { const el = document.getElementById('rb-modal'); if (el) el.remove(); rb = null; }

function rbOpen() {
  const keep = rb; // rbClose 会清空 rb
  rbClose();
  const el = document.createElement('div');
  el.id = 'rb-modal';
  el.className = 'modal-root open';
  const name = { viber: 'Viber', messenger: 'Messenger', whatsapp: 'WhatsApp' }[keep.platform] || '';
  el.innerHTML = `<div class="modal-mask" onclick="rbClose()"></div>
    <div class="modal-card rb-card" role="dialog" aria-modal="true">
      <h3 class="modal-title">账号换绑流程模拟 · ${name}</h3>
      <div class="field-hint">演示数据：当前账号手机号 09171234567；以 0000 结尾的号码视为未注册；不发真实短信，任意 4 位数字视为正确。</div>
      <div class="rb-body rb-${keep.platform}" id="rb-body"></div>
      <div class="rb-state" id="rb-state"></div>
      <div class="rb-inputrow"><input class="input" id="rb-input" onkeydown="if(event.key==='Enter'){event.preventDefault();rbSubmit()}" /><button class="btn btn-primary" type="button" onclick="rbSubmit()">发送</button></div>
      <div class="modal-actions"><button class="btn btn-outline" type="button" onclick="rbTimeout()">模拟 10 分钟无输入</button><button class="btn btn-outline" type="button" onclick="rbClose()">关闭</button></div>
    </div>`;
  document.body.appendChild(el);
  rb = keep;
  rbRender();
  document.getElementById('rb-input').focus();
}

/* 预览按钮点击属性：事件为「账号换绑」时返回 onclick，否则返回空串 */
function rebindClickAttr(b, platform, pl, botId) {
  if (!b || b.event !== 'Event' || b.eventType !== 'Rebind') return '';
  return `onclick="rebindSim('${platform}', rebindCfgOf('${platform}','${esc(pl)}','${esc(botId)}'), this.dataset.t)" data-t="${esc(b.text || b.title || 'Change Account')}"`;
}
