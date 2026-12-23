/* IM Bot 配置 · Viber + 三平台共用「账号换绑」配置块（换绑 PRD 6.2 / 6.3） */

function isVbCfg() { return filters.platform === 'viber'; }

/* ---------- 账号换绑配置块（三平台） ---------- */
function rebindValidate(c) {
  const errs = [];
  const p = (c.rebindPrompt || '').trim();
  if (!p) errs.push('账号换绑：请输入提示文案');
  else if (c.rebindPrompt.length > REBIND_LIMITS.prompt) errs.push(`账号换绑：提示文案最多 ${REBIND_LIMITS.prompt} 字符`);
  return errs;
}

function setRebindPrompt(v) {
  cfg.rebindPrompt = v;
  const e = document.getElementById('rb-prompt-cnt'); if (e) e.textContent = ` ${v.length}/${REBIND_LIMITS.prompt}`;
  fieldError('err-rb-prompt', !v.trim() ? '请输入提示文案' : v.length > REBIND_LIMITS.prompt ? `提示文案最多 ${REBIND_LIMITS.prompt} 字符` : '');
  touch();
}

function rbImageMaxKB() { return isWaCfg() ? 5 * 1024 : 500; }
function rbImageMaxLabel() { return isWaCfg() ? '≤5MB' : '≤500KB'; }

function rbUploadHtml() {
  const v = cfg.rebindImage || '';
  return `<div class="upload-field">
    <input type="file" id="rb-image" accept="image/jpeg,image/png" hidden onchange="onRbImage(this)" />
    <button type="button" class="upload-preview${v ? ' has-file' : ''}" onclick="document.getElementById('rb-image').click()">
      ${v ? `<img src="${esc(v)}" alt="">` : `<span>点击上传 jpg / png，${rbImageMaxLabel()}</span>`}
    </button>
    ${v ? '<button type="button" class="link-btn" id="rb-image-clear" onclick="cfg.rebindImage=\'\';dirty=true;render()">移除</button>' : ''}
  </div>`;
}

function onRbImage(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (!/^image\/(jpeg|png)$/.test(file.type)) { showToast('仅支持 jpg / png', 'err'); input.value = ''; return; }
  if (file.size > rbImageMaxKB() * 1024) { showToast(`图片需 ${rbImageMaxLabel()}`, 'err'); input.value = ''; return; }
  const r = new FileReader();
  r.onload = () => { cfg.rebindImage = r.result; dirty = true; render(); };
  r.readAsDataURL(file);
}

function previewRebind() {
  rebindSim(filters.platform, { prompt: cfg.rebindPrompt, image: cfg.rebindImage }, 'Change Account');
}

function rebindBlockHtml() {
  const wa = isWaCfg();
  const howSent = wa ? '有图片时以图片消息发送，文案作为图片说明（WhatsApp 上限 1024）；无图片时以文本消息发送。'
    : '有图片时先发图片消息，再单独发送文案。';
  return `
        <section class="card" style="margin-top:16px" id="rb-block">
          <h4 class="card-title">账号换绑${scopeMark('换绑 3', '新增：按 Bot 配置换绑首条提示文案、图片；其余提示为系统固定文案')}</h4>
          <div class="field-hint" style="margin-bottom:12px">已绑定用户点击事件为「账号换绑」的按钮 / 快速回复 / 菜单项后，先收到这里配置的提示，再输入新账号的手机号，通过 4 位短信验证码校验后换绑。对该 Bot 下所有换绑入口生效。</div>
          <div class="field">
            <label class="field-label">提示文案<span class="req">*</span><span class="counter" id="rb-prompt-cnt"> ${(cfg.rebindPrompt || '').length}/${REBIND_LIMITS.prompt}</span></label>
            <textarea class="textarea" rows="3" id="rb-prompt" oninput="setRebindPrompt(this.value)">${esc(cfg.rebindPrompt || '')}</textarea>
            <div class="field-error" id="err-rb-prompt"></div>
            <div class="field-hint">用户点击换绑后收到的第一条消息。请写明「输入要绑定账号的手机号」，并给出格式示例，例如：Please enter the mobile number of the account you want to bind (e.g. 09171234567). ${howSent}</div>
          </div>
          <div class="field">
            <label class="field-label">提示图片</label>
            ${rbUploadHtml()}
            <div class="field-hint">选填，点击上传；仅支持 jpg / png，${rbImageMaxLabel()}（与对话流页面图片一致）。不配置时只发文案。</div>
          </div>
          <div class="field">
            <label class="field-label">系统固定文案</label>
            <div class="field-hint" style="line-height:1.8">以下提示不可配置：手机号格式错误、手机号未注册、已是当前账号、验证码已发送（附 Resend 按钮）、重新发送等待、验证码错误 / 过期、当日次数超限、错误满 3 次、超时退出、客服会话中、换绑成功。<br>规则：仅菲律宾手机号（09 / 639 / +639 开头）；验证码 4 位、5 分钟有效、60 秒后可重发、每天最多发送 5 次；手机号与验证码错误累计 3 次、点其他按钮 / 菜单或 10 分钟无输入即退出。</div>
          </div>
          <button class="btn btn-outline" type="button" id="rb-preview-btn" onclick="previewRebind()">预览换绑流程</button>
        </section>`;
}

/* ---------- Viber：键盘与文字处理 ---------- */
function vbValidate(c) {
  const errs = [];
  if (c.composerShown && !c.boundToSupport) {
    if (!c.promptText.trim()) errs.push('请填写询问消息');
    else if (c.promptText.length > 200) errs.push('询问消息最多 200 字符');
    if (!c.qrTitle.trim()) errs.push('请填写转接按钮文案');
    else if (c.qrTitle.length > 20) errs.push('转接按钮文案最多 20 字符');
  }
  return errs.concat(rebindValidate(c));
}

function vbUpdateCounters() {
  const set = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
  set('mc-prompt-cnt', ` ${cfg.promptText.length}/200`);
  set('mc-qrt-cnt', ` ${cfg.qrTitle.length}/20`);
}

function vbPreviewHtml() {
  const bot = (DB.bots || []).find(b => b.id === filters.bot);
  const ask = sim === 'ask';
  const shown = cfg.composerShown || ask;
  const body = ask ? `<div class="rb-user"><span>How do I withdraw?</span></div>
      <div class="viber-msg"><div class="viber-bubble"><div class="viber-text">${esc(cfg.promptText)}</div><div class="viber-card-btns"><button class="viber-card-btn primary" type="button">${esc(cfg.qrTitle || 'Chat with Agent')}</button></div></div></div>
      <div class="rb-sys">转接按钮在消息内，留在历史消息上可再次点击；用户点击后开启客服，并把最近 10 条输入一并发给客服</div>`
    : '<div class="viber-empty">对话内容</div>';
  return `
    <div class="ms-sim"><label>模拟用户状态：<select onchange="setSim(this.value)"><option value="">默认</option>${cfg.composerShown && !cfg.boundToSupport ? `<option value="ask"${ask ? ' selected' : ''}>已绑定用户打字（先询问）</option>` : ''}</select></label></div>
    <div class="viber-chat" style="min-height:300px">
      <div class="viber-chat-head"><span class="avatar">${esc((bot?.botName || 'B').slice(0, 1).toUpperCase())}</span><div class="meta"><div class="name">${esc(bot?.botName || 'Bot')}</div><div class="sub">Viber</div></div></div>
      <div class="viber-chat-body">${body}</div>
      <div class="vb-composer ${shown ? 'on' : 'off'}">${shown ? '<span class="vb-input">Type a message…</span>' : ''}<div class="ms-state">${shown ? (cfg.composerShown ? '键盘已显示（键盘默认显示 = 开）' : '键盘已显示') : '键盘已隐藏（默认状态；开启客服、分享手机号、账号换绑时显示）'}</div></div>
    </div>
    <div class="ms-note">近似预览，以 Viber 实际显示为准</div>`;
}

function renderVb() {
  if (!cfg) {
    document.getElementById('content').innerHTML = headerHtml() + '<section class="card"><div class="table-empty">该产品线下没有开通 Viber 的 Bot</div></section>';
    refreshIcons();
    return;
  }
  const showBound = cfg.composerShown;
  const showPrompt = showBound && !cfg.boundToSupport;
  document.getElementById('content').innerHTML = `${headerHtml()}
    <div class="mc-grid">
      <div class="mc-main">
        <div id="mc-errs"></div>
        <section class="card" id="vb-kb-block">
          <h4 class="card-title">键盘与文字处理${scopeMark('换绑 4', 'Viber 新增：键盘默认显示（默认关）；开启时已绑定用户发文字直接转人工客服 / 先询问')}</h4>
          <div class="field-hint" style="margin-bottom:12px">控制用户能不能直接打字，以及已绑定用户在没有客服会话时打字怎么办。底部菜单仍在对话流中配置。</div>
          <div class="field">
            <label class="field-label">键盘默认显示</label>
            <div class="radio-group">${radio('vb-show', 1, '开', 'setField(\'composerShown\', true)', cfg.composerShown)}${radio('vb-show', 0, '关', 'setField(\'composerShown\', false)', !cfg.composerShown)}</div>
            <div class="field-hint">开：用户随时可以在输入框打字（系统发送的所有消息键盘均设为显示）。<br>关：与现状一致，输入框默认隐藏；点「开启客服」「分享手机号」「账号换绑」后才临时显示，结束后自动隐藏。</div>
          </div>
          ${showBound ? `<div class="field">
            <label class="field-label">已绑定用户发文字</label>
            <div class="radio-group">${radio('vb-bound', 1, '直接转人工客服', 'setField(\'boundToSupport\', true)', cfg.boundToSupport)}${radio('vb-bound', 0, '先询问，用户确认后再转', 'setField(\'boundToSupport\', false)', !cfg.boundToSupport)}</div>
            <div class="field-hint">直接转：用户一打字就开启客服会话，打的字作为第一条消息发给客服。<br>先询问：机器人先回复下面的「询问消息」，用户点击「转接按钮」才转人工，避免随手打字就占用客服。<br>未绑定的用户不受此影响，打字后按策略匹配进入绑定流程；换绑中、等待手机号时打的字先按校验处理。</div>
          </div>` : ''}
          ${showPrompt ? `<div class="field">
            <label class="field-label">询问消息<span class="req">*</span><span class="counter" id="mc-prompt-cnt"> ${cfg.promptText.length}/200</span></label>
            <textarea class="textarea" rows="2" oninput="setText('promptText',this.value)">${esc(cfg.promptText)}</textarea>
            <div class="field-hint">用户打字后，机器人先回复这条消息。请写成问句，并提示用户点击下方按钮，例如：Do you need help from our support team? Tap the button below.</div>
          </div>
          <div class="field">
            <label class="field-label">转接按钮文案<span class="req">*</span><span class="counter" id="mc-qrt-cnt"> ${cfg.qrTitle.length}/20</span></label>
            <input class="input" style="max-width:320px" value="${esc(cfg.qrTitle)}" oninput="setText('qrTitle',this.value)" />
            <div class="field-hint">显示在询问消息里的按钮，例如：Chat with Agent。Viber 没有快速回复，按钮放在消息内，留在历史消息上可再次点击；点击后开启客服，并把最近 10 条输入一并发给客服。</div>
          </div>` : ''}
        </section>
        ${rebindBlockHtml()}
      </div>
      <aside class="mc-side"><div class="viber-preview-caption">Viber 预览</div><div id="mc-preview"></div></aside>
    </div>`;
  renderErrors();
  renderPreview();
  refreshIcons();
}
