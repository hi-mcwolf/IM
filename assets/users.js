/* IM用户管理（《IM 渠道订阅管理》v1.0）：页面筛选 + 统计区 + 用户列表 + 解除关联弹窗 + 任务记录 / 变更记录抽屉
   mock 数据全部在本文件内存中（刷新即重置），不写 mock-data.js 的 STORE_KEY。 */

/* ================= 基础常量 ================= */
const UM_NOW_BASE = new Date(2026, 11, 23, 10, 30, 0);          // 原型「当前时间」：12-23-2026 10:30（UTC+8）
const UM_LOAD_AT = Date.now();
const UM_TODAY = new Date(2026, 11, 23);
const UM_LAUNCH = new Date(2026, 8, 1);                         // 上线日（mock，自定义时间最早可选）
const UM_SNAPSHOT = '12-23-2026 04:00';                         // 最近一次可发送快照
const UM_OPERATOR = 'marvin@';
const UM_PAGE_SIZE = 20;
const UM_TASK_PAGE_SIZE = 10;

const UM_CHANNELS = [
  { id: 'vbot', name: 'Viber Bot', color: '#7360F2', abbr: 'V' },
  { id: 'vbm', name: 'Viber BM', color: '#59267C', abbr: 'BM' },
  { id: 'ms', name: 'Messenger', color: '#0084FF', abbr: 'M' },
  { id: 'wa', name: 'WhatsApp', color: '#25D366', abbr: 'W' },
  { id: 'tg', name: 'Telegram', color: '#229ED9', abbr: 'T' }
];
const UM_REASONS = ['未订阅', '已拉黑', '已退订营销', '未关联', '不在窗口内', '无手机号', '非 Viber 用户', '已屏蔽'];
const UM_CH_REASONS = {
  vbot: ['未订阅', '未关联'],
  ms: ['未订阅', '未关联', '不在窗口内'],
  wa: ['已退订营销', '未关联'],
  tg: ['已拉黑', '未关联'],
  vbm: ['无手机号', '非 Viber 用户', '已屏蔽']
};
/* 取消订阅原因（统计区堆叠） */
const UM_CANCEL_KEYS = [
  { k: 'unsub', label: '用户退订', color: '#FF9A2E' },
  { k: 'block', label: '用户拉黑', color: '#E5484D' },
  { k: 'fail', label: '发送失败识别', color: '#A15CF5' }
];
const UM_SUB_STATUS = ['已订阅', '已退订', '已拉黑'];
const UM_TIME_TYPES = [
  { v: 'createTime', l: '创建时间' },
  { v: 'firstSub', l: '首次订阅时间', sub: true },
  { v: 'lastSub', l: '最后订阅时间', sub: true },
  { v: 'firstUnsub', l: '首次取消订阅时间', sub: true },
  { v: 'lastUnsub', l: '最后取消订阅时间', sub: true },
  { v: 'lastLogin', l: '最后登录时间' },
  { v: 'lastConv', l: '最后一次对话开始时间' },
  { v: 'lastInteract', l: '最后与机器人互动时间' },
  { v: 'lastSend', l: '最近发送时间' }
];

/* 渠道账号：Bot 渠道为 Bot；Viber BM 为 BM 发送账号。stat = 实时订阅/关联 + 04:00 快照 */
const UM_ACCOUNTS = [
  { id: 'vb_bp', pl: 'BingoPlus', ch: 'vbot', name: 'BingoPlus_Official', stat: { total: 412580, subs: 386214, linkedSub: 298870, linkedUnsub: 9120 } },
  { id: 'vb_vip', pl: 'BingoPlus', ch: 'vbot', name: 'BingoPlus_VIP', stat: { total: 58840, subs: 55102, linkedSub: 51276, linkedUnsub: 1630 } },
  { id: 'bm_bp', pl: 'BingoPlus', ch: 'vbm', name: 'BingoPlusPH', stat: { total: 624310, noPhone: 21480, notViber: 88452, blocked: 6230 } },
  { id: 'ms_bp', pl: 'BingoPlus', ch: 'ms', name: 'BingoPlus_Official', stat: { total: 131920, subs: 127604, linkedSub: 96388, linkedUnsub: 2210, outWindow: 61702 } },
  { id: 'ms_rw', pl: 'BingoPlus', ch: 'ms', name: 'Rewards_Support', stat: { total: 22410, subs: 21566, linkedSub: 14920, linkedUnsub: 380, outWindow: 9104 } },
  { id: 'wa_bp', pl: 'BingoPlus', ch: 'wa', name: 'BingoPlus WA', stat: { total: 74215, subs: 69830, linkedSub: 60411, linkedUnsub: 2950 } },
  { id: 'tg_bp', pl: 'BingoPlus', ch: 'tg', name: 'BingoPlus_Official', stat: { total: 96530, subs: 88142, linkedSub: 70560, linkedUnsub: 4012 } },
  { id: 'tg_rw', pl: 'BingoPlus', ch: 'tg', name: 'Rewards_Support', stat: { total: 18300, subs: 17011, linkedSub: 12880, linkedUnsub: 640 } },
  { id: 'vb_gl', pl: 'digiplus', ch: 'vbot', name: 'GameLobby_Bot', stat: { total: 40210, subs: 37540, linkedSub: 30122, linkedUnsub: 990 } },
  { id: 'bm_dp', pl: 'digiplus', ch: 'vbm', name: 'DigiplusPH', stat: { total: 95400, noPhone: 3120, notViber: 14210, blocked: 880 } },
  { id: 'tg_dp', pl: 'digiplus', ch: 'tg', name: 'Digiplus_TG', stat: { total: 26680, subs: 24410, linkedSub: 19055, linkedUnsub: 715 } }
];

/* 星灵标签（当前人数为 mock） */
const UM_XL_TAGS = [
  { v: 'xl_self', l: '自我排除', n: 1284, pl: 'BingoPlus' },
  { v: 'xl_cmp', l: '高风险投诉', n: 312, pl: 'BingoPlus' },
  { v: 'xl_dorm', l: '沉睡 180 天', n: 40216, pl: 'BingoPlus' },
  { v: 'xl_minor', l: '疑似未成年', n: 57, pl: 'BingoPlus' },
  { v: 'xl_rg', l: '责任博彩冷静期', n: 926, pl: 'BingoPlus' },
  { v: 'xl_zero', l: '测试空标签', n: 0, pl: 'BingoPlus' },
  { v: 'xl_dp_self', l: '自我排除', n: 210, pl: 'digiplus' }
];

/* ================= 工具 ================= */
function umNow() { return new Date(UM_NOW_BASE.getTime() + (Date.now() - UM_LOAD_AT)); }
const p2 = n => String(n).padStart(2, '0');
function fmtD(d) { return `${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${d.getFullYear()}`; }
function fmtDT(d) { return `${fmtD(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; }
function isoD(d) { return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }
function parseIso(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function dayDiff(a, b) { return Math.round((b - a) / 86400000); }
function fmtN(n) { return Number(n).toLocaleString('en-US'); }
function chById(id) { return UM_CHANNELS.find(c => c.id === id); }
function chName(id) { return chById(id)?.name || '-'; }
function accById(id) { return UM_ACCOUNTS.find(a => a.id === id); }
function accLabel(a) { return `${a.name}（${chName(a.ch)}）`; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rnd(seed) { let t = (seed + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function dash() { return '<span class="cell-muted">—</span>'; }
function plAccounts(pl) { return UM_ACCOUNTS.filter(a => a.pl === pl); }
function plChannels(pl) { const set = new Set(plAccounts(pl).map(a => a.ch)); return UM_CHANNELS.filter(c => set.has(c.id)); }
function chBadge(id) {
  const c = chById(id);
  return `<span class="um-ch"><i class="um-ch-ic" style="background:${c.color}">${c.abbr}</i>${esc(c.name)}</span>`;
}

/* ================= 统计口径（mock） ================= */
function accStat(a) {
  const s = a.stat;
  if (a.ch === 'vbm') {
    const uns = s.noPhone + s.notViber + s.blocked;
    return { total: s.total, sendable: s.total - uns, reasons: { '无手机号': s.noPhone, '非 Viber 用户': s.notViber, '已屏蔽': s.blocked } };
  }
  const notSub = s.total - s.subs;
  const unlinked = s.subs - s.linkedSub;
  const r = {};
  const first = a.ch === 'wa' ? '已退订营销' : a.ch === 'tg' ? '已拉黑' : '未订阅';
  r[first] = notSub;
  r['未关联'] = unlinked;
  let sendable = s.linkedSub;
  if (a.ch === 'ms') { r['不在窗口内'] = s.outWindow; sendable -= s.outWindow; }
  return { total: s.total, subs: s.subs, linked: s.linkedSub + s.linkedUnsub - (s.unlinkedNow || 0), sendable, reasons: r };
}
/* 某渠道账号某天的新增 / 取消（按原因） */
function dayData(a, d) {
  const key = isoD(d);
  const base = a.stat.subs || 0;
  const r1 = rnd(hashStr(a.id + key));
  const r2 = rnd(hashStr(key + a.id + 'c'));
  const r3 = rnd(hashStr(a.id + 'x' + key));
  const nw = Math.round(base * 0.0016 * (0.55 + r1 * 0.9));
  let cancel = Math.round(nw * (0.25 + r2 * 0.35));
  if (a.id === 'vb_bp' && key === '2026-12-19') cancel = Math.round(nw * 2.4);   // 演示：某天取消突增
  const o = { nw, unsub: 0, block: 0, fail: 0 };
  if (a.ch === 'vbot') { o.unsub = Math.round(cancel * (0.55 + r3 * 0.2)); o.fail = cancel - o.unsub; if (key === '2026-12-19' && a.id === 'vb_bp') { o.fail = Math.round(cancel * 0.7); o.unsub = cancel - o.fail; } }
  else if (a.ch === 'ms') { o.fail = cancel; }
  else if (a.ch === 'wa') { o.unsub = Math.round(cancel * (0.6 + r3 * 0.2)); o.fail = cancel - o.unsub; }
  else if (a.ch === 'tg') { o.block = Math.round(cancel * (0.6 + r3 * 0.2)); o.fail = cancel - o.block; }
  return o;
}
function rangeDays() {
  const out = [];
  for (let d = parseIso(UM.from); d <= parseIso(UM.to); d = addDays(d, 1)) out.push(new Date(d));
  return out;
}
function rangeSum(a) {
  const t = { nw: 0, unsub: 0, block: 0, fail: 0 };
  if (a.ch === 'vbm') return t;
  rangeDays().forEach(d => { const x = dayData(a, d); t.nw += x.nw; t.unsub += x.unsub; t.block += x.block; t.fail += x.fail; });
  return t;
}

/* ================= 用户列表 mock（≥40 行） ================= */
const UM_ROW_SPECS = [
  // [渠道账号, 账户|null, 订阅状态, 附加]
  ['vb_bp', 'bingoplus3xaixb', '已订阅', { res: '成功', src: 'fb_ads_1201' }],
  ['vb_bp', 'mariacruz88', '已订阅', { res: '成功', src: 'organic' }],
  ['vb_bp', null, '已订阅', { src: 'vip_push', chg: 'taskUnlink' }],
  ['vb_bp', 'jdelacruz', '已退订', { res: '失败', fr: '未订阅（receiverNotSubscribed）', chg: 'sendFailVb' }],
  ['vb_bp', 'rsantos21', '已退订', { res: '成功', chg: 'unsubCb' }],
  ['vb_vip', 'vipking777', '已订阅', { res: '成功', src: 'vip_club' }],
  ['vb_vip', null, '已退订', { src: 'vip_club' }],
  ['vb_vip', 'annareyes', '已订阅', { res: '成功', chg: 'resub' }],
  ['vb_gl', 'dp_mark01', '已订阅', { res: '成功', src: 'lobby_banner' }],
  ['vb_gl', null, '已订阅', { src: 'lobby_banner' }],
  ['ms_bp', 'bingoplus3xaixb', '已订阅', { res: '成功', win: true, src: 'm_me_promo' }],
  ['ms_bp', 'kimlopez', '已拉黑', { res: '失败', fr: '已拉黑（551 / 1545041）', chg: 'sendFailMs' }],
  ['ms_bp', 'paolo_g', '已订阅', { res: '失败', fr: '不在窗口内（10 / 2018278）', win: false }],
  ['ms_bp', null, '已订阅', { win: true, chg: 'singleUnlink' }],
  ['ms_rw', 'jenny_ty', '已订阅', { res: '成功', win: true }],
  ['ms_rw', 'marco99', '已订阅', { win: false, src: 'rewards_0912' }],
  ['ms_rw', 'lucky_ana', '已拉黑', { res: '失败', fr: '已拉黑（551 / 1545041）' }],
  ['ms_rw', null, '已订阅', { win: true }],
  ['wa_bp', 'bingoplus3xaixb', '已订阅', { res: '成功', src: 'Hi, I want VIP offers' }],
  ['wa_bp', 'carlo_m', '已退订', { res: '失败', fr: '已退订营销（131050）', chg: 'sendFailWa' }],
  ['wa_bp', 'mia_dg', '已退订', { res: '成功', chg: 'waStop' }],
  ['wa_bp', null, '已订阅', {}],
  ['wa_bp', 'jose_r', '已订阅', { res: '成功' }],
  ['wa_bp', 'ella_v', '已订阅', { res: '失败', fr: '消息未送达（131026）' }],
  ['tg_bp', 'bingoplus3xaixb', '已订阅', { res: '成功', src: 'tg_start' }],
  ['tg_bp', 'nico_p', '已拉黑', { res: '失败', fr: '已拉黑（403 / Forbidden: bot was blocked by the user）', chg: 'sendFailTg' }],
  ['tg_bp', 'ramon_t', '已拉黑', { res: '成功', chg: 'tgKicked' }],
  ['tg_bp', null, '已订阅', {}],
  ['tg_rw', 'jenny_ty', '已订阅', { res: '成功' }],
  ['tg_rw', 'liza_mae', '已订阅', { res: '成功' }],
  ['tg_rw', null, '已拉黑', {}],
  ['tg_dp', 'dp_mark01', '已订阅', { res: '成功' }],
  ['bm_bp', 'bingoplus3xaixb', null, { res: '成功', bm: 'ok' }],
  ['bm_bp', 'mariacruz88', null, { res: '成功', bm: 'ok' }],
  ['bm_bp', 'kimlopez', null, { bm: '无手机号' }],
  ['bm_bp', 'paolo_g', null, { res: '失败', fr: '非 Viber 用户（供应商失败码，待联调）', bm: '非 Viber 用户' }],
  ['bm_bp', 'carlo_m', null, { res: '失败', fr: '已屏蔽（供应商失败码，待联调）', bm: '已屏蔽' }],
  ['bm_dp', 'dp_mark01', null, { res: '成功', bm: 'ok' }],
  ['bm_dp', 'dp_jane', null, { res: '失败', fr: '非 Viber 用户（供应商失败码，待联调）', bm: '非 Viber 用户' }],
  ['vb_bp', 'selfexcl_07', '已订阅', { res: '成功', src: 'organic' }],
  ['ms_bp', 'gabby_s', '已订阅', { res: '成功', win: true }],
  ['wa_bp', 'ton_v', '已订阅', { res: '成功' }],
  ['tg_bp', 'ivy_c', '已订阅', { res: '成功' }],
  ['vb_vip', 'rico_b', '已退订', { res: '失败', fr: '未订阅（receiverNotSubscribed）' }]
];
const UM_NAMES = ['Maria C.', 'Juan D.', 'Anna R.', 'Paolo G.', 'Kim L.', 'Jenny T.', 'Marco P.', 'Ana L.', 'Carlo M.', 'Mia D.', 'Jose R.', 'Ella V.', 'Nico P.', 'Ramon T.', 'Liza M.', 'Ivy C.', 'Ton V.', 'Gabby S.', 'Rico B.', 'Mark O.'];

function socialIdFor(ch, i) {
  const r = hashStr('sid' + i + ch).toString(36);
  if (ch === 'vbot') return (btoa(r + 'Kz5A' + i).replace(/=+$/, '') + '+1K/B3lmGw==').slice(0, 24);
  if (ch === 'ms') return String(7100000000000000 + (hashStr('ps' + i) % 899999999) * 7);
  if (ch === 'wa') return 'PH.' + (hashStr('bs' + i).toString(16).toUpperCase() + 'A1B2C3D4E5F6').slice(0, 16);
  if (ch === 'tg') return String(5000000000 + hashStr('tg' + i) % 899999999);
  return '';
}
function ts(daysAgo, h, m, s) { const d = addDays(UM_TODAY, -daysAgo); d.setHours(h, m, s); return fmtDT(d); }

function seedChanges(kind, row, i) {
  const ln = row.loginname;
  const t = n => ts(n, 9 + (i % 9), (i * 7) % 60, (i * 13) % 60);
  switch (kind) {
    case 'taskUnlink': return [
      { time: ts(1, 2, 0, 41), type: '关联', before: 'selfexcl_02', after: '未关联', trigger: '后台操作', detail: '任务解除（任务 ID 31）' },
      { time: t(40), type: '关联', before: '未关联', after: 'selfexcl_02', trigger: '用户行为', detail: '绑定' }];
    case 'singleUnlink': return [
      { time: ts(3, 15, 22, 8), type: '关联', before: 'gerry_k', after: '未关联', trigger: '后台操作', detail: '单个解除（ops_lily）' },
      { time: t(20), type: '订阅状态', before: '已退订', after: '已订阅', trigger: '用户行为', detail: '发消息' }];
    case 'sendFailVb': return [
      { time: ts(2, 20, 0, 12), type: '订阅状态', before: '已订阅', after: '已退订', trigger: '发送失败', detail: 'receiverNotSubscribed' }];
    case 'unsubCb': return [
      { time: ts(5, 11, 3, 50), type: '订阅状态', before: '已订阅', after: '已退订', trigger: '平台回调', detail: 'unsubscribed' }];
    case 'resub': return [
      { time: ts(4, 18, 40, 2), type: '订阅状态', before: '已退订', after: '已订阅', trigger: '用户行为', detail: '点订阅' },
      { time: ts(12, 8, 15, 30), type: '订阅状态', before: '已订阅', after: '已退订', trigger: '平台回调', detail: 'unsubscribed' },
      { time: ts(30, 10, 0, 1), type: '关联', before: 'annar_old', after: ln, trigger: '用户行为', detail: '绑定' }];
    case 'sendFailMs': return [
      { time: ts(2, 19, 30, 5), type: '订阅状态', before: '已订阅', after: '已拉黑', trigger: '发送失败', detail: '551 / 1545041' }];
    case 'sendFailWa': return [
      { time: ts(1, 12, 0, 9), type: '订阅状态', before: '已订阅', after: '已退订', trigger: '发送失败', detail: '131050' }];
    case 'waStop': return [
      { time: ts(6, 21, 45, 33), type: '订阅状态', before: '已订阅', after: '已退订', trigger: '平台回调', detail: 'user_preferences = stop' }];
    case 'sendFailTg': return [
      { time: ts(1, 20, 0, 3), type: '订阅状态', before: '已订阅', after: '已拉黑', trigger: '发送失败', detail: '403' }];
    case 'tgKicked': return [
      { time: ts(3, 23, 12, 44), type: '订阅状态', before: '已订阅', after: '已拉黑', trigger: '平台回调', detail: 'my_chat_member = kicked' },
      { time: ts(15, 9, 5, 0), type: '订阅状态', before: '已拉黑', after: '已订阅', trigger: '用户行为', detail: '点 /start' }];
    default: return [];
  }
}
/* 可发送快照（按 4.2，原因按 6.2.2 顺序取第一个） */
function snapshotOf(row) {
  if (row.ch === 'vbm') return row.bm === 'ok' ? { ok: true, reason: '' } : { ok: false, reason: row.bm };
  if (row.sub !== '已订阅') return { ok: false, reason: row.ch === 'wa' ? '已退订营销' : row.ch === 'tg' ? '已拉黑' : '未订阅' };
  if (!row.linked) return { ok: false, reason: '未关联' };
  if (row.ch === 'ms' && !row.win) return { ok: false, reason: '不在窗口内' };
  return { ok: true, reason: '' };
}
function buildRows() {
  return UM_ROW_SPECS.map((sp, i) => {
    const [accId, ln, sub, x] = sp;
    const a = accById(accId);
    const ch = a.ch;
    const bm = ch === 'vbm';
    const created = 20 + ((i * 37) % 70);
    const row = {
      id: 'u' + (i + 1), acc: accId, ch, pl: a.pl,
      loginname: ln, linked: bm ? null : !!ln,
      socialName: bm ? '' : UM_NAMES[i % UM_NAMES.length], socialId: bm ? '' : socialIdFor(ch, i),
      nick: bm ? (ln || '') : (ln ? ln.replace(/[0-9_]+/g, '').slice(0, 8) || ln : 'player' + (100 + i)),
      sub: bm ? null : sub, win: x.win, bm: x.bm,
      lastSend: x.res ? ts(i % 4, 20, (i * 3) % 60, (i * 11) % 60) : '',
      lastResult: x.res || '', failReason: x.res === '失败' ? (x.fr || '') : '',
      source: x.src || (bm ? '' : ['organic', 'fb_ads_1201', 'vip_push', ''][i % 4]),
      createTime: ts(created, 8 + (i % 12), (i * 5) % 60, (i * 17) % 60),
      firstSub: '', lastSub: '', firstUnsub: '', lastUnsub: '',
      lastConv: bm ? '' : ts(i % 9, 14, (i * 9) % 60, 5),
      lastLogin: ts((i * 3) % 11, 10, (i * 4) % 60, 30),
      lastInteract: bm ? '' : ts(i % 7, 15, (i * 6) % 60, 12),
      changes: []
    };
    if (!bm) {
      row.firstSub = ts(created, 9, (i * 3) % 60, 0);
      row.lastSub = sub === '已订阅' ? ts(Math.max(1, created - 10 - (i % 5)), 9, 12, 0) : row.firstSub;
      if (sub !== '已订阅' || x.chg === 'resub' || x.chg === 'tgKicked') {
        row.firstUnsub = ts(Math.max(2, created - 5), 11, 0, 0);
        row.lastUnsub = sub !== '已订阅' ? ts(1 + (i % 5), 20, 0, 12) : ts(12, 8, 15, 30);
      }
    }
    if (x.chg) row.changes = seedChanges(x.chg, row, i);
    const snap = snapshotOf(row);
    row.sendable = snap.ok;
    row.reason = snap.reason;
    return row;
  });
}
let UM_ROWS = buildRows();

/* ================= 任务记录 mock ================= */
function makeRuns(start, n, tagN, seed, opts = {}) {
  const runs = [];
  for (let k = 0; k < n; k++) {
    const d = addDays(start, k);
    if (d > UM_TODAY) break;
    const tagCount = tagN + Math.round((rnd(seed + k) - 0.3) * 40);
    const total = tagCount * (opts.bots || 1);
    const failedRun = opts.failDay === k;
    const okN = failedRun ? 0 : Math.round(total * (k === 0 ? 0.71 : 0.04 + rnd(seed * 3 + k) * 0.05));
    const fail = failedRun ? 0 : Math.round(total * 0.002);
    runs.push({
      time: fmtD(d) + ' 02:00:00', tagCount: failedRun ? '—' : tagCount, total: failedRun ? 0 : total,
      ok: okN, skip: failedRun ? 0 : total - okN - fail, fail, status: failedRun ? '失败' : '已完成', err: failedRun ? '取星灵标签名单失败' : ''
    });
  }
  return runs.reverse();
}
const UM_TASKS = [
  /* 迁移自原「移除绑定用户」：成功解除 / 无关联跳过 / 失败显示「—」，保留原总数量和下载 */
  { id: 28, title: '0901 投诉用户清理', method: 'upload', scope: ['vb_bp'], freq: 'once', status: 'done', total: 1260, migrated: true, creator: 'ops_lily', createTime: '09-01-2026 11:20:05', finishTime: '09-01-2026 11:24:47', files: 1 },
  { id: 29, title: '0918 自我排除名单', method: 'upload', scope: ['tg_bp'], freq: 'once', status: 'done', total: 3872, migrated: true, creator: 'ops_kevin', createTime: '09-18-2026 16:02:31', finishTime: '09-18-2026 16:10:02', files: 1 },
  { id: 30, title: '0925活跃V3-5价值触达用户', method: 'upload', scope: ['vb_bp'], freq: 'once', status: 'done', total: 514134, migrated: true, creator: 'ops_lily', createTime: '09-25-2026 10:41:18', finishTime: '09-25-2026 13:55:40', files: 2 },
  /* 本期新任务 */
  { id: 31, title: '1201 自我排除用户（每天）', method: 'tag', tag: 'xl_self', scope: ['__all'], freq: 'daily', start: '2026-12-01', end: '', status: 'active', creator: UM_OPERATOR, createTime: '11-30-2026 17:45:12', bots: 7 },
  { id: 32, title: '1205 高风险投诉', method: 'tag', tag: 'xl_cmp', scope: ['vb_bp', 'ms_bp', 'wa_bp'], freq: 'once', status: 'done', total: 936, ok: 701, skip: 231, fail: 4, creator: 'ops_lily', createTime: '12-05-2026 14:10:00', finishTime: '12-05-2026 14:12:31' },
  { id: 33, title: '1210 冷静期用户（每天）', method: 'tag', tag: 'xl_rg', scope: ['vb_bp', 'tg_bp'], freq: 'daily', start: '2026-12-10', end: '2026-12-20', status: 'ended', creator: 'ops_kevin', createTime: '12-09-2026 19:30:44', bots: 2 },
  { id: 34, title: '1212 沉睡用户（每天）', method: 'tag', tag: 'xl_dorm', scope: ['ms_bp', 'ms_rw'], freq: 'daily', start: '2026-12-12', end: '', status: 'stopped', creator: 'ops_lily', createTime: '12-11-2026 10:00:00', bots: 2, stopAt: 3 },
  { id: 35, title: '1218 名单解除（文件损坏）', method: 'upload', scope: ['tg_rw'], freq: 'once', status: 'failed', total: 0, ok: 0, skip: 0, fail: 0, creator: 'ops_kevin', createTime: '12-18-2026 09:12:40', finishTime: '12-18-2026 09:12:45', err: '系统错误' },
  { id: 36, title: '1222 客诉退推送名单', method: 'upload', scope: ['__all'], freq: 'once', status: 'running', total: 2814 * 7, processed: 9120, creator: UM_OPERATOR, createTime: '12-23-2026 10:05:16', files: 1 }
];
UM_TASKS.forEach(t => {
  if (t.freq !== 'daily') return;
  const tag = UM_XL_TAGS.find(x => x.v === t.tag);
  const start = parseIso(t.start);
  let days = dayDiff(start, UM_TODAY) + 1;
  if (t.end) days = Math.min(days, dayDiff(start, parseIso(t.end)) + 1);
  if (t.stopAt) days = Math.min(days, t.stopAt);
  t.runs = makeRuns(start, days, tag.n, t.id * 101, { bots: t.bots, failDay: t.id === 31 ? 5 : -1 });
});
let umTaskSeq = 37;

/* ================= 页面状态 ================= */
const UM = { pl: defaultProductLine(), ch: '', acc: '', range: '7', from: '', to: '', cFrom: '', cTo: '', rangeErr: '', trendOpen: false, reasonOpen: false };
function setPreset(n) { UM.to = isoD(UM_TODAY); UM.from = isoD(addDays(UM_TODAY, -(n - 1))); }
setPreset(7);
const LF_DEFAULT = () => ({ ln: '', sid: '', src: '', subs: [], linked: '', sendable: '', reasons: [], timeType: 'createTime', tFrom: '', tTo: '' });
let LF = LF_DEFAULT();
let umApplied = null;
let umPage = 1;
const TK = { title: '', status: '', page: 1, open: {} };

function selAccounts() {
  return plAccounts(UM.pl).filter(a => (!UM.ch || a.ch === UM.ch) && (!UM.acc || a.id === UM.acc));
}

/* ================= 通用多选下拉（沿用 .msel 样式） ================= */
const MS = {};
let MS_OPEN = null;
const MS_Q = {};
function msHtml(id) {
  const d = MS[id];
  const sel = d.get();
  const dis = d.disabled ? d.disabled() : false;
  const open = MS_OPEN === id && !dis;
  const opts = d.opts();
  const lab = v => (opts.find(o => o.v === v) || {}).tag || (opts.find(o => o.v === v) || {}).l || v;
  const tags = sel.map(v => `<span class="msel-tag"><span class="msel-tag-text">${esc(lab(v))}</span>${dis ? '' : `<button type="button" class="msel-tag-remove" onclick="msRemove(event,'${id}','${esc(v)}')">×</button>`}</span>`).join('');
  return `<div class="msel um-msel${open ? ' open' : ''}${dis ? ' um-disabled' : ''}" id="${id}">
    <div class="msel-trigger" tabindex="0" onclick="msOpen(event,'${id}')">
      ${tags ? `<span class="msel-tags">${tags}</span>` : `<span class="msel-placeholder">${esc(d.ph)}</span>`}
      <i data-lucide="chevron-down" class="msel-chevron"></i>
    </div>
    ${open ? `<div class="msel-dropdown" onclick="event.stopPropagation()">
      ${d.search ? `<input class="input msel-search" id="${id}-q" placeholder="${esc(d.searchPh || '搜索')}" value="${esc(MS_Q[id] || '')}" oninput="msSearch('${id}', this.value)" />` : ''}
      <div class="msel-list" id="${id}-list">${msListHtml(id)}</div>
    </div>` : ''}
  </div>`;
}
function msListHtml(id) {
  const d = MS[id];
  const sel = d.get();
  const q = (MS_Q[id] || '').trim().toLowerCase();
  const opts = d.opts().filter(o => !q || o.l.toLowerCase().includes(q));
  if (!opts.length) return `<div class="msel-empty">${q ? '无匹配项' : '暂无选项'}</div>`;
  let lastG = null;
  return opts.map(o => {
    let g = '';
    if (o.g !== undefined && o.g !== lastG) { lastG = o.g; if (o.g) g = `<div class="msel-group-label">${esc(o.g)}</div>`; }
    return `${g}<label class="msel-option"><input type="${d.single ? 'radio' : 'checkbox'}" name="${id}-opt" value="${esc(o.v)}" ${sel.includes(o.v) ? 'checked' : ''} onchange="msToggle('${id}','${esc(o.v)}')" />
      <span class="msel-option-body"><span class="msel-option-label">${esc(o.l)}</span>${o.desc ? `<span class="msel-option-desc">${esc(o.desc)}</span>` : ''}</span></label>`;
  }).join('');
}
function msRender(id) {
  const host = document.getElementById(id + '-host');
  if (!host) return;
  host.innerHTML = msHtml(id);
  refreshIcons();
  const q = document.getElementById(id + '-q');
  if (q && MS_OPEN === id) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
function msOpen(ev, id) {
  ev.stopPropagation();
  const prev = MS_OPEN;
  MS_OPEN = MS_OPEN === id ? null : id;
  if (prev && prev !== id) msRender(prev);
  msRender(id);
}
function msSearch(id, q) { MS_Q[id] = q; document.getElementById(id + '-list').innerHTML = msListHtml(id); }
function msToggle(id, v) {
  const d = MS[id];
  let sel = d.get().slice();
  if (d.single) { sel = [v]; MS_OPEN = null; }
  else if (d.toggle) sel = d.toggle(sel, v);
  else sel = sel.includes(v) ? sel.filter(x => x !== v) : sel.concat(v);
  d.set(sel);
  msRender(id);
  if (d.onChange) d.onChange();
}
function msRemove(ev, id, v) {
  ev.stopPropagation();
  const d = MS[id];
  d.set(d.get().filter(x => x !== v));
  msRender(id);
  if (d.onChange) d.onChange();
}
document.addEventListener('click', e => {
  if (!MS_OPEN) return;
  if (e.target.closest && e.target.closest('#' + MS_OPEN + '-host')) return;
  const id = MS_OPEN;
  MS_OPEN = null;
  msRender(id);
});

/* ================= 页面骨架 ================= */
function renderPage() {
  document.getElementById('content').innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">IM用户管理</h1>
        <p class="page-desc">查看五个渠道的订阅与可发送情况，按单个、名单或星灵标签解除关联</p>
      </div>
    </div>
    <section class="card filter-card" id="um-pf"></section>
    <section class="card um-stats" id="um-stats"></section>
    <section class="card filter-card um-lf" id="um-lf"></section>
    <section class="card table-card" id="um-list"></section>`;
  renderPageFilter();
  renderStats();
  renderListFilter();
  renderTable();
}

/* ---------- 页面筛选（6.1.2） ---------- */
function renderPageFilter() {
  const chs = plChannels(UM.pl);
  const accs = UM.ch ? plAccounts(UM.pl).filter(a => a.ch === UM.ch) : [];
  document.getElementById('um-pf').innerHTML = `
    <div class="filter-row">
      <div class="filter-item">
        <span class="filter-label">产品线</span>
        <select class="select" id="pf-pl" onchange="onPfPl(this.value)">${PRODUCT_LINES.map(p => optionHtml(p.id, p.name, UM.pl)).join('')}</select>
      </div>
      <div class="filter-item">
        <span class="filter-label">渠道</span>
        <select class="select" id="pf-ch" onchange="onPfCh(this.value)">${optionHtml('', '全部', UM.ch)}${chs.map(c => optionHtml(c.id, c.name, UM.ch)).join('')}</select>
      </div>
      <div class="filter-item">
        <span class="filter-label">渠道账号</span>
        <select class="select" id="pf-acc" ${UM.ch ? '' : 'disabled'} onchange="onPfAcc(this.value)">${optionHtml('', '全部', UM.acc)}${accs.map(a => optionHtml(a.id, a.name, UM.acc)).join('')}</select>
      </div>
      <span class="um-pf-hint">统计区随筛选立即刷新；用户列表需点「搜索」</span>
    </div>`;
}
function onPageFilterChanged() {
  renderPageFilter();
  // 列表筛选：按渠道收敛不适用项
  const ap = applicableReasons();
  LF.reasons = LF.reasons.filter(r => ap.includes(r));
  if (UM.ch === 'vbm') {
    LF.sid = ''; LF.subs = []; LF.linked = '';
    if (UM_TIME_TYPES.find(t => t.v === LF.timeType)?.sub) LF.timeType = 'createTime';
  }
  MS_OPEN = null;
  renderStats();
  renderListFilter();
}
function onPfPl(v) {
  UM.pl = v;
  if (UM.ch && !plChannels(v).some(c => c.id === UM.ch)) UM.ch = '';
  if (UM.acc && !plAccounts(v).some(a => a.id === UM.acc)) UM.acc = '';
  onPageFilterChanged();
}
function onPfCh(v) { UM.ch = v; UM.acc = ''; onPageFilterChanged(); }
function onPfAcc(v) { UM.acc = v; onPageFilterChanged(); }

/* ---------- 统计区（6.2） ---------- */
function statAgg() {
  const accs = selAccounts();
  const bots = accs.filter(a => a.ch !== 'vbm');
  const agg = { accs, bots, subs: 0, linked: 0, sendable: 0, total: 0, nw: 0, unsub: 0, block: 0, fail: 0, reasons: {} };
  accs.forEach(a => {
    const s = accStat(a);
    agg.sendable += s.sendable;
    agg.total += s.total;
    Object.entries(s.reasons).forEach(([k, v]) => { agg.reasons[k] = (agg.reasons[k] || 0) + v; });
    if (a.ch !== 'vbm') {
      agg.subs += s.subs; agg.linked += s.linked;
      const r = rangeSum(a);
      agg.nw += r.nw; agg.unsub += r.unsub; agg.block += r.block; agg.fail += r.fail;
    }
  });
  agg.cancel = agg.unsub + agg.block + agg.fail;
  return agg;
}
function applicableReasons() {
  const chs = UM.ch ? [UM.ch] : plChannels(UM.pl).map(c => c.id);
  const set = new Set();
  chs.forEach(c => (UM_CH_REASONS[c] || []).forEach(r => set.add(r)));
  return UM_REASONS.filter(r => set.has(r));
}
function renderStats() {
  const g = statAgg();
  const noSub = !g.bots.length;       // 仅 Viber BM：订阅类卡片显示「—」
  const rangeTxt = `${fmtD(parseIso(UM.from))} ~ ${fmtD(parseIso(UM.to))}`;
  const card = (key, title, val, note, extra = '') => `
    <div class="kpi-card um-kpi" data-kpi="${key}">
      <div class="kpi-title">${title}</div>
      <div class="kpi-value um-kpi-val">${val}</div>
      <div class="um-kpi-note">${note}${extra}</div>
    </div>`;
  const v = n => noSub ? '—' : fmtN(n);
  document.getElementById('um-stats').innerHTML = `
    <div class="um-stats-head">
      <h4 class="card-title">订阅与可发送统计</h4>
      <div class="um-range">
        <span class="filter-label">时间范围</span>
        <div class="chip-group">
          <button type="button" class="chip${UM.range === '7' ? ' selected' : ''}" data-range="7" onclick="setRange('7')">近 7 天</button>
          <button type="button" class="chip${UM.range === '30' ? ' selected' : ''}" data-range="30" onclick="setRange('30')">近 30 天</button>
          <button type="button" class="chip${UM.range === 'custom' ? ' selected' : ''}" data-range="custom" onclick="setRange('custom')">自定义</button>
        </div>
        ${UM.range === 'custom' ? `
          <input type="date" class="input um-date" id="st-from" min="${isoD(UM_LAUNCH)}" max="${isoD(UM_TODAY)}" value="${UM.cFrom}" onchange="onCustomRange()" />
          <span class="cell-muted">~</span>
          <input type="date" class="input um-date" id="st-to" min="${isoD(UM_LAUNCH)}" max="${isoD(UM_TODAY)}" value="${UM.cTo}" onchange="onCustomRange()" />` : ''}
        <span class="um-range-err" id="st-range-err">${esc(UM.rangeErr)}</span>
      </div>
    </div>
    <div class="kpi-grid kpi-grid-5 um-kpi-grid">
      ${card('subs', '订阅数', v(g.subs), '实时')}
      ${card('new', '新增订阅', v(g.nw), noSub ? '—' : rangeTxt)}
      ${card('cancel', '取消订阅', v(g.cancel), noSub ? '—' : rangeTxt)}
      ${card('linked', '已关联数', v(g.linked), '实时')}
      ${card('sendable', '可发送数', fmtN(g.sendable), `统计时间：${UM_SNAPSHOT}`, ` <button class="link-btn um-link-sm" type="button" id="btn-reason" onclick="toggleReason()">${UM.reasonOpen ? '收起原因' : '查看原因'}</button>`)}
    </div>
    <div class="um-stats-tools">
      ${noSub ? '<span class="cell-muted um-small">Viber BM 无订阅关系，不统计订阅数、新增 / 取消订阅，不显示订阅趋势</span>'
        : `<button class="btn btn-outline btn-sm" type="button" id="btn-trend" onclick="toggleTrend()"><i data-lucide="${UM.trendOpen ? 'chevron-up' : 'bar-chart-3'}"></i>${UM.trendOpen ? '收起趋势' : '展开趋势'}</button>`}
    </div>
    ${UM.trendOpen && !noSub ? trendHtml(g) : ''}
    ${UM.reasonOpen ? reasonHtml(g) : ''}
    ${!UM.acc ? accTableHtml() : ''}`;
  refreshIcons();
}
function setRange(r) {
  UM.range = r;
  UM.rangeErr = '';
  if (r === 'custom') { UM.cFrom = UM.from; UM.cTo = UM.to; }
  else setPreset(Number(r));
  renderStats();
}
function onCustomRange() {
  const f = document.getElementById('st-from').value;
  const t = document.getElementById('st-to').value;
  UM.cFrom = f; UM.cTo = t;
  let err = '';
  if (!f || !t) err = '请选择时间范围';
  else if (parseIso(f) < UM_LAUNCH || parseIso(t) > UM_TODAY) err = `可选范围 ${fmtD(UM_LAUNCH)} ~ ${fmtD(UM_TODAY)}`;
  else if (f > t) err = '开始日期不能晚于结束日期';
  else if (dayDiff(parseIso(f), parseIso(t)) + 1 > 90) err = '时间范围不能超过 90 天';
  UM.rangeErr = err;
  if (!err) { UM.from = f; UM.to = t; }
  renderStats();
}
function toggleTrend() { UM.trendOpen = !UM.trendOpen; renderStats(); }
function toggleReason() { UM.reasonOpen = !UM.reasonOpen; renderStats(); }

function trendHtml(g) {
  const days = rangeDays();
  const data = days.map(d => {
    const o = { d, nw: 0, unsub: 0, block: 0, fail: 0 };
    g.bots.forEach(a => { const x = dayData(a, d); o.nw += x.nw; o.unsub += x.unsub; o.block += x.block; o.fail += x.fail; });
    o.cancel = o.unsub + o.block + o.fail;
    return o;
  });
  const max = Math.max(1, ...data.map(o => Math.max(o.nw, o.cancel)));
  const step = Math.ceil(days.length / 15);
  const pct = n => (n / max * 100).toFixed(2) + '%';
  const cols = data.map((o, i) => {
    const tip = `${fmtD(o.d)}|新增订阅 ${fmtN(o.nw)}|取消订阅 ${fmtN(o.cancel)}|· 用户退订 ${fmtN(o.unsub)}|· 用户拉黑 ${fmtN(o.block)}|· 发送失败识别 ${fmtN(o.fail)}`;
    return `<div class="um-tcol" data-tip="${esc(tip)}" data-day="${isoD(o.d)}">
      <div class="um-tbars">
        <div class="um-bar um-bar-new" style="height:${pct(o.nw)}"></div>
        <div class="um-bar um-bar-stack" style="height:${pct(o.cancel)}">
          ${UM_CANCEL_KEYS.map(c => o[c.k] ? `<i style="flex:${o[c.k]};background:${c.color}"></i>` : '').join('')}
        </div>
      </div>
      <div class="um-tx">${i % step === 0 ? `${p2(o.d.getMonth() + 1)}-${p2(o.d.getDate())}` : ''}</div>
    </div>`;
  }).join('');
  return `<div class="um-panel" id="um-trend">
    <div class="um-panel-head">
      <span class="um-panel-title">订阅趋势（按天）</span>
      <span class="um-legend"><i style="background:var(--primary)"></i>新增订阅${UM_CANCEL_KEYS.map(c => `<i style="background:${c.color}"></i>取消订阅·${c.label}`).join('')}</span>
    </div>
    <div class="um-chart">
      <div class="um-yaxis"><span>${fmtN(max)}</span><span>${fmtN(Math.round(max / 2))}</span><span>0</span></div>
      <div class="um-plot" onmousemove="trendTip(event)" onmouseleave="hideTip()">${cols}</div>
    </div>
  </div>`;
}
function trendTip(ev) {
  const col = ev.target.closest('.um-tcol');
  const tip = document.getElementById('um-tip');
  if (!col) { hideTip(); return; }
  const parts = col.dataset.tip.split('|');
  tip.innerHTML = `<b>${esc(parts[0])}</b>` + parts.slice(1).map(p => `<div>${esc(p)}</div>`).join('');
  tip.classList.add('show');
  const w = tip.offsetWidth;
  tip.style.left = Math.min(window.innerWidth - w - 8, ev.clientX + 14) + 'px';
  tip.style.top = (ev.clientY + 14) + 'px';
}
function hideTip() { document.getElementById('um-tip')?.classList.remove('show'); }

function reasonHtml(g) {
  const list = applicableReasons();
  const all = g.total;
  return `<div class="um-panel" id="um-reasons">
    <div class="um-panel-head"><span class="um-panel-title">不可发送原因</span><span class="cell-muted um-small">统计时间：${UM_SNAPSHOT}；一个用户满足多个原因时按下表顺序只计第一个</span></div>
    <table class="table um-mini-table">
      <thead><tr><th>不可发送原因</th><th class="num">人数</th><th class="num">占比</th><th>操作</th></tr></thead>
      <tbody>${list.map(r => {
        const n = g.reasons[r] || 0;
        return `<tr><td>${esc(r)}</td><td class="num">${fmtN(n)}</td><td class="num">${all ? (n / all * 100).toFixed(1) : '0.0'}%</td>
          <td><button class="link-btn" type="button" data-reason="${esc(r)}" onclick="viewReasonUsers(this.dataset.reason)">查看用户</button></td></tr>`;
      }).join('')}</tbody>
    </table>
  </div>`;
}
function viewReasonUsers(r) {
  LF.sendable = '否';
  LF.reasons = [r];
  renderListFilter();
  doSearch();
  document.getElementById('um-list').scrollIntoView({ behavior: 'instant', block: 'start' });
}

function accTableHtml() {
  const accs = selAccounts().slice().sort((a, b) => {
    const ci = UM_CHANNELS.findIndex(c => c.id === a.ch) - UM_CHANNELS.findIndex(c => c.id === b.ch);
    return ci || ((b.stat.subs || 0) - (a.stat.subs || 0));
  });
  return `<div class="um-panel" id="um-acc-table">
    <div class="um-panel-head"><span class="um-panel-title">渠道账号明细</span></div>
    <div class="um-hscroll">
    <table class="table table-nowrap um-mini-table">
      <thead><tr><th>渠道</th><th>渠道账号</th><th class="num">订阅数</th><th class="num">新增订阅</th><th class="num">取消订阅</th><th class="num">已关联数</th><th class="num">可发送数</th><th class="num">可发送率</th></tr></thead>
      <tbody>${accs.map(a => {
        const s = accStat(a);
        const bm = a.ch === 'vbm';
        const r = rangeSum(a);
        const c = r.unsub + r.block + r.fail;
        return `<tr><td>${chBadge(a.ch)}</td><td>${esc(a.name)}</td>
          <td class="num">${bm ? dash() : fmtN(s.subs)}</td><td class="num">${bm ? dash() : fmtN(r.nw)}</td><td class="num">${bm ? dash() : fmtN(c)}</td>
          <td class="num">${bm ? dash() : fmtN(s.linked)}</td><td class="num">${fmtN(s.sendable)}</td>
          <td class="num">${bm ? dash() : (s.sendable / s.subs * 100).toFixed(1) + '%'}</td></tr>`;
      }).join('')}</tbody>
    </table></div>
  </div>`;
}

/* ---------- 列表筛选（6.3.2） ---------- */
MS['lf-subs'] = { ph: '全部', opts: () => UM_SUB_STATUS.map(s => ({ v: s, l: s })), get: () => LF.subs, set: v => { LF.subs = v; }, disabled: () => UM.ch === 'vbm' };
MS['lf-reasons'] = { ph: '全部', opts: () => applicableReasons().map(s => ({ v: s, l: s })), get: () => LF.reasons, set: v => { LF.reasons = v; }, disabled: () => LF.sendable === '是' };

function renderListFilter() {
  const bm = UM.ch === 'vbm';
  const inp = (id, key, ph, max, dis) => `<input class="input um-in" id="${id}" maxlength="${max}" placeholder="${ph}" value="${esc(LF[key])}" ${dis ? 'disabled' : ''} oninput="LF.${key}=this.value" />`;
  document.getElementById('um-lf').innerHTML = `
    <div class="filter-row um-lf-row">
      <div class="filter-item"><span class="filter-label">账户</span>${inp('lf-ln', 'ln', '请输入账户', 20)}</div>
      <div class="filter-item"><span class="filter-label">社交账号 ID</span>${inp('lf-sid', 'sid', '请输入社交账号 ID', 100, bm)}</div>
      <div class="filter-item"><span class="filter-label">来源</span>${inp('lf-src', 'src', '请输入来源', 100)}</div>
      <div class="filter-item"><span class="filter-label">订阅状态</span><div class="um-msel-host" id="lf-subs-host">${msHtml('lf-subs')}</div></div>
      <div class="filter-item"><span class="filter-label">已关联</span>
        <select class="select" id="lf-linked" ${bm ? 'disabled' : ''} onchange="LF.linked=this.value">${[['', '全部'], ['是', '是'], ['否', '否']].map(o => optionHtml(o[0], o[1], LF.linked)).join('')}</select></div>
      <div class="filter-item"><span class="filter-label">可发送</span>
        <select class="select" id="lf-sendable" onchange="onLfSendable(this.value)">${[['', '全部'], ['是', '是'], ['否', '否']].map(o => optionHtml(o[0], o[1], LF.sendable)).join('')}</select></div>
      <div class="filter-item"><span class="filter-label">不可发送原因</span><div class="um-msel-host um-msel-wide" id="lf-reasons-host">${msHtml('lf-reasons')}</div></div>
      <div class="filter-item"><span class="filter-label">时间类型</span>
        <select class="select" id="lf-ttype" onchange="LF.timeType=this.value">${UM_TIME_TYPES.map(t => `<option value="${t.v}"${t.v === LF.timeType ? ' selected' : ''}${bm && t.sub ? ' disabled' : ''}>${t.l}</option>`).join('')}</select></div>
      <div class="filter-item"><span class="filter-label">日期范围</span>
        <input type="datetime-local" step="1" class="input um-dt" id="lf-tfrom" value="${esc(LF.tFrom)}" onchange="LF.tFrom=this.value" />
        <span class="cell-muted">-</span>
        <input type="datetime-local" step="1" class="input um-dt" id="lf-tto" value="${esc(LF.tTo)}" onchange="LF.tTo=this.value" /></div>
    </div>
    <div class="um-lf-actions">
      <button class="btn btn-primary" type="button" id="btn-search" onclick="doSearch()"><i data-lucide="search"></i>搜索</button>
      <button class="btn btn-outline" type="button" id="btn-download" onclick="downloadList()"><i data-lucide="download"></i>下载</button>
      <button class="btn btn-outline" type="button" id="btn-unlink" onclick="openUnlinkModal()"><i data-lucide="unlink"></i>解除关联</button>
      <button class="btn btn-outline" type="button" id="btn-tasks" onclick="openTaskDrawer()"><i data-lucide="list-checks"></i>任务记录</button>
    </div>`;
  refreshIcons();
}
function onLfSendable(v) {
  LF.sendable = v;
  if (v === '是') LF.reasons = [];
  msRender('lf-reasons');
}

/* ---------- 列表（6.3.3） ---------- */
function rowTimeVal(r, key) { return r[key] || ''; }
function mdyToIso(s) { // 'MM-DD-YYYY HH:mm:ss' -> 'YYYY-MM-DDTHH:mm:ss'
  if (!s) return '';
  const [d, t] = s.split(' ');
  const [m, dd, y] = d.split('-');
  return `${y}-${m}-${dd}T${t}`;
}
function filterRows(f) {
  return UM_ROWS.filter(r => {
    if (r.pl !== f.pl) return false;
    if (f.ch && r.ch !== f.ch) return false;
    if (f.acc && r.acc !== f.acc) return false;
    if (f.ln && r.loginname !== f.ln.trim()) return false;
    if (f.sid && r.socialId !== f.sid.trim()) return false;
    if (f.src && !(r.source || '').toLowerCase().includes(f.src.trim().toLowerCase())) return false;
    if (f.subs.length && !f.subs.includes(r.sub)) return false;
    if (f.linked && (r.linked === null || (f.linked === '是') !== r.linked)) return false;
    if (f.sendable && (f.sendable === '是') !== r.sendable) return false;
    if (f.reasons.length && !f.reasons.includes(r.reason)) return false;
    if (f.tFrom || f.tTo) {
      const v = mdyToIso(rowTimeVal(r, f.timeType));
      if (!v) return false;
      const norm = s => s.length === 16 ? s + ':00' : s;
      if (f.tFrom && v < norm(f.tFrom)) return false;
      if (f.tTo && v > norm(f.tTo)) return false;
    }
    return true;
  }).sort((a, b) => mdyToIso(b.createTime).localeCompare(mdyToIso(a.createTime)));
}
function doSearch() {
  MS_OPEN = null;
  umApplied = { pl: UM.pl, ch: UM.ch, acc: UM.acc, ...JSON.parse(JSON.stringify(LF)) };
  umPage = 1;
  renderTable();
}
function umGotoPage(p) { umPage = p; renderTable(); }
function downloadList() {
  const n = filterRows({ pl: UM.pl, ch: UM.ch, acc: UM.acc, ...LF }).length;
  showToast(`已按当前筛选导出 ${n} 条（字段与列表一致）`);
}

const UM_COLS = [
  ['socialName', '社交名称'], ['socialId', '社交账号 ID'], ['nick', '昵称'], ['sub', '订阅状态'], ['linked', '已关联'],
  ['sendable', '可发送'], ['reason', '不可发送原因'], ['lastSend', '最近发送时间'], ['lastResult', '最近发送结果'], ['failReason', '失败原因'],
  ['source', '来源'], ['createTime', '创建时间'], ['firstSub', '首次订阅时间'], ['lastSub', '最后订阅时间'], ['firstUnsub', '首次取消订阅时间'],
  ['lastUnsub', '最后取消订阅时间'], ['lastConv', '最后一次对话开始时间'], ['lastLogin', '最后登录时间'], ['lastInteract', '最后与机器人互动时间']
];
function subTag(s) {
  const cls = { '已订阅': 'tag-success', '已退订': 'tag-orange', '已拉黑': 'tag-danger' }[s] || 'tag-gray';
  return `<span class="tag ${cls}">${esc(s)}</span>`;
}
function cellOf(r, k) {
  const bm = r.ch === 'vbm';
  const bmDash = ['socialName', 'socialId', 'sub', 'linked', 'firstSub', 'lastSub', 'firstUnsub', 'lastUnsub'];
  if (bm && bmDash.includes(k)) return dash();
  switch (k) {
    case 'sub': return subTag(r.sub);
    case 'linked': return r.linked ? '是' : '否';
    case 'sendable': return r.sendable ? '<span class="tag tag-success">是</span>' : '<span class="tag tag-gray">否</span>';
    case 'reason': return r.sendable ? dash() : esc(r.reason);
    case 'lastResult': return r.lastResult ? (r.lastResult === '成功' ? '<span class="um-ok">成功</span>' : '<span class="um-fail">失败</span>') : dash();
    case 'failReason': return r.failReason ? `<span class="um-fail-reason" title="${esc(r.failReason)}">${esc(r.failReason)}</span>` : dash();
    default: return r[k] ? esc(r[k]) : dash();
  }
}
function renderTable() {
  const host = document.getElementById('um-list');
  if (!umApplied) { host.innerHTML = ''; return; }
  const all = filterRows(umApplied);
  const start = (umPage - 1) * UM_PAGE_SIZE;
  const list = all.slice(start, start + UM_PAGE_SIZE);
  const tip = `按最近一次统计，统计时间 ${UM_SNAPSHOT}`;
  host.innerHTML = `
    <h4 class="card-title">用户列表</h4>
    <div class="um-table-wrap">
      <table class="table records-table um-table" id="um-table">
        <thead><tr>
          <th class="um-fx um-fx0">#</th><th class="um-fx um-fx1">渠道</th><th class="um-fx um-fx2">渠道账号</th><th class="um-fx um-fx3 um-fx-last">账户</th>
          ${UM_COLS.map(([k, l]) => k === 'sendable'
            ? `<th data-col="${k}"><span class="um-th-tip" data-scope-tip="${esc(tip)}">${l}<i data-lucide="info"></i></span></th>`
            : `<th data-col="${k}">${l}</th>`).join('')}
          <th class="col-ops">操作</th>
        </tr></thead>
        <tbody>${list.length ? list.map((r, i) => {
          const a = accById(r.acc);
          const bm = r.ch === 'vbm';
          const canUnlink = !bm && r.linked;
          return `<tr data-row="${r.id}">
            <td class="um-fx um-fx0">${start + i + 1}</td>
            <td class="um-fx um-fx1">${chBadge(r.ch)}</td>
            <td class="um-fx um-fx2">${esc(a.name)}</td>
            <td class="um-fx um-fx3 um-fx-last" data-col="loginname">${r.loginname && (bm || r.linked) ? esc(r.loginname) : dash()}</td>
            ${UM_COLS.map(([k]) => `<td data-col="${k}">${cellOf(r, k)}</td>`).join('')}
            <td class="col-ops">
              <button class="link-btn link-btn-danger" type="button" data-op="unlink" ${canUnlink ? '' : `disabled title="${bm ? 'Viber BM 无关联关系' : '未关联，无需解除'}"`} onclick="unlinkRow('${r.id}')">解除关联</button>
              <button class="link-btn" type="button" data-op="chg" ${bm ? 'disabled title="Viber BM 无订阅与关联变更"' : ''} onclick="openChanges('${r.id}')">变更记录</button>
            </td>
          </tr>`;
        }).join('') : `<tr><td class="cell-empty" colspan="${UM_COLS.length + 5}">暂无数据</td></tr>`}</tbody>
      </table>
    </div>
    ${renderPagination(all.length, umPage, UM_PAGE_SIZE, 'umGotoPage')}`;
  refreshIcons();
}

/* ---------- 单个解除（6.4.2） ---------- */
async function unlinkRow(id) {
  const r = UM_ROWS.find(x => x.id === id);
  if (!r || r.ch === 'vbm' || !r.linked) return;
  const a = accById(r.acc);
  const ok = await confirmModal({
    title: '解除关联',
    message: `解除后，账户 ${r.loginname} 在 ${a.name} 收不到推送，用户再次进入该 Bot 时需重新绑定。确定解除？`,
    confirmText: '确定'
  });
  if (!ok) return;
  r.changes.unshift({ time: fmtDT(umNow()), type: '关联', before: r.loginname, after: '未关联', trigger: '后台操作', detail: `单个解除（${UM_OPERATOR}）` });
  r.linked = false;
  r.loginname = null;
  a.stat.unlinkedNow = (a.stat.unlinkedNow || 0) + 1;   // 已关联数为实时；可发送 / 不可发送原因按快照，次日 04:00 才变化
  showToast('已解除');
  renderTable();
  renderStats();
}

/* ---------- 变更记录抽屉（6.3.4） ---------- */
function openChanges(id) {
  const r = UM_ROWS.find(x => x.id === id);
  if (!r || r.ch === 'vbm') return;
  const a = accById(r.acc);
  document.getElementById('chgDrawerTitle').textContent = `变更记录 · ${a.name}（${chName(r.ch)}）`;
  const list = r.changes.slice().sort((x, y) => mdyToIso(y.time).localeCompare(mdyToIso(x.time)));
  document.getElementById('chgDrawerBody').innerHTML = `
    <div class="um-chg-meta"><span>社交账号 ID：<b>${esc(r.socialId)}</b></span><span>社交名称：${esc(r.socialName)}</span><span>当前账户：${r.loginname ? esc(r.loginname) : '—'}</span></div>
    <table class="table table-nowrap" id="chg-table">
      <thead><tr><th>时间</th><th>变更类型</th><th>变更前</th><th>变更后</th><th>触发方</th><th>详情</th></tr></thead>
      <tbody>${list.length ? list.map(c => `<tr><td>${esc(c.time)}</td><td>${esc(c.type)}</td><td>${esc(c.before)}</td><td>${esc(c.after)}</td><td>${esc(c.trigger)}</td><td>${esc(c.detail)}</td></tr>`).join('')
        : '<tr><td class="cell-empty" colspan="6">暂无变更记录</td></tr>'}</tbody>
    </table>
    <p class="field-hint um-small" style="margin-top:12px">只记录上线后的变更，上线前的历史状态不补记录。</p>`;
  openDrawer('chgDrawer');
  refreshIcons();
}

/* ================= 解除关联弹窗（6.4.3） ================= */
let UB = null;
function botScopeOpts() {
  const accs = plAccounts(UM.pl).filter(a => a.ch !== 'vbm');
  const o = [{ v: '__all', l: '全部 Bot', desc: '执行时该产品线下全部 Bot，含之后新增的 Bot', g: '' }];
  UM_CHANNELS.filter(c => c.id !== 'vbm').forEach(c => accs.filter(a => a.ch === c.id).forEach(a => o.push({ v: a.id, l: a.name, tag: accLabel(a), g: c.name })));
  return o;
}
MS['ub-scope'] = {
  ph: '请选择 Bot', opts: botScopeOpts, get: () => UB.scope, set: v => { UB.scope = v; },
  toggle: (sel, v) => {
    if (sel.includes(v)) return sel.filter(x => x !== v);
    if (v === '__all') return ['__all'];
    return sel.filter(x => x !== '__all').concat(v);
  },
  onChange: () => fieldError('ub-err-scope', '')
};
MS['ub-tag'] = {
  ph: '请选择星灵标签', single: true, search: true, searchPh: '搜索星灵标签',
  opts: () => UM_XL_TAGS.filter(t => t.pl === UM.pl).map(t => ({ v: t.v, l: t.l, desc: `当前 ${fmtN(t.n)} 人` })),
  get: () => UB.tag ? [UB.tag] : [], set: v => { UB.tag = v[0] || ''; },
  onChange: () => { fieldError('ub-err-tag', ''); const t = UM_XL_TAGS.find(x => x.v === UB.tag); document.getElementById('ub-tag-count').textContent = t ? `当前 ${fmtN(t.n)} 人` : ''; }
};
function openUnlinkModal() {
  const cur = UM.acc && accById(UM.acc)?.ch !== 'vbm' ? [UM.acc] : [];
  UB = { title: '', method: 'upload', scope: cur, files: [], tag: '', freq: 'once', start: isoD(addDays(UM_TODAY, 1)), end: '' };
  MS_OPEN = null;
  MS_Q['ub-tag'] = '';
  ensureModalHost();
  const wrap = document.createElement('div');
  wrap.className = 'modal-root open';
  wrap.id = 'ub-modal';
  wrap.innerHTML = `<div class="modal-mask"></div><div class="modal-card um-modal" role="dialog" aria-modal="true">
    <h3 class="modal-title">解除关联</h3>
    <div class="um-modal-body" id="ub-body"></div>
    <div class="modal-actions">
      <button class="btn btn-outline" type="button" onclick="closeUnlinkModal()">取消</button>
      <button class="btn btn-primary" type="button" id="ub-ok" onclick="submitUnlink()">确认</button>
    </div></div>`;
  document.getElementById('modal-host').appendChild(wrap);
  renderUnlinkBody();
}
function closeUnlinkModal() { MS_OPEN = null; document.getElementById('ub-modal')?.remove(); }
function ubSet(k, v) { UB[k] = v; }
function ubMethod(m) {
  if (UB.method === m) return;
  UB.method = m;
  // 切换时清空另一方式已填内容
  UB.files = []; UB.tag = ''; UB.freq = 'once'; UB.start = isoD(addDays(UM_TODAY, 1)); UB.end = '';
  renderUnlinkBody();
}
function ubFreq(f) { UB.freq = f; renderUnlinkBody(); }
function ubAccounts() {
  if (!UB.files.length) return 0;
  const sum = UB.files.reduce((s, f) => s + f.count, 0);
  return UB.files.length > 1 ? sum - Math.floor(sum * 0.03) : sum;
}
function renderUnlinkBody() {
  const tag = UM_XL_TAGS.find(x => x.v === UB.tag);
  const isTag = UB.method === 'tag';
  const today = isoD(UM_TODAY);
  const n = ubAccounts();
  document.getElementById('ub-body').innerHTML = `
    <div class="field">
      <label class="field-label">任务标题<span class="req">*</span></label>
      <input class="input" id="ub-title" maxlength="100" placeholder="请输入任务标题" value="${esc(UB.title)}" oninput="ubSet('title', this.value); fieldError('ub-err-title','')" />
      <div class="field-error" id="ub-err-title"></div>
    </div>
    <div class="field">
      <label class="field-label">解除方式<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="ub-method" value="upload" ${!isTag ? 'checked' : ''} onchange="ubMethod('upload')"> 上传名单</label>
        <label><input type="radio" name="ub-method" value="tag" ${isTag ? 'checked' : ''} onchange="ubMethod('tag')"> 星灵标签</label>
      </div>
    </div>
    <div class="field">
      <label class="field-label">Bot 范围<span class="req">*</span></label>
      <div class="um-msel-host" id="ub-scope-host">${msHtml('ub-scope')}</div>
      <div class="field-hint">不含 Viber BM（无关联关系）；选「全部 Bot」时其他选项取消</div>
      <div class="field-error" id="ub-err-scope"></div>
    </div>
    ${!isTag ? `
    <div class="field">
      <label class="field-label">上传文件<span class="req">*</span></label>
      <div class="um-upload">
        <button class="btn btn-outline btn-sm" type="button" onclick="document.getElementById('ub-file').click()"><i data-lucide="upload"></i>选择文件</button>
        <button class="link-btn" type="button" id="ub-tpl" onclick="showToast('已下载模板：一列「账户」')">下载模板</button>
        <input type="file" id="ub-file" accept=".csv,.xlsx,.xls" multiple hidden onchange="onUbFiles(this)" />
      </div>
      <div class="field-hint">文件格式为 .csv、.xlsx、.xls，单个文件不超过 100MB，最多上传 5 个文件</div>
      <div class="um-files" id="ub-files">${UB.files.map((f, i) => `<span class="msel-tag"><i data-lucide="file-spreadsheet"></i><span class="msel-tag-text">${esc(f.name)}</span><button type="button" class="msel-tag-remove" onclick="removeUbFile(${i})">×</button></span>`).join('')}</div>
      ${UB.files.length ? `<div class="um-parse" id="ub-parse">共 ${fmtN(n)} 个账户（已去重）</div>` : ''}
      <div class="field-error" id="ub-err-file"></div>
    </div>` : `
    <div class="field">
      <label class="field-label">星灵标签<span class="req">*</span></label>
      <div class="um-msel-host" id="ub-tag-host">${msHtml('ub-tag')}</div>
      <div class="um-parse" id="ub-tag-count">${tag ? `当前 ${fmtN(tag.n)} 人` : ''}</div>
      <div class="field-hint">每次执行时按当时的标签名单取账户</div>
      <div class="field-error" id="ub-err-tag"></div>
    </div>
    <div class="field">
      <label class="field-label">执行频率<span class="req">*</span></label>
      <div class="radio-group">
        <label><input type="radio" name="ub-freq" value="once" ${UB.freq === 'once' ? 'checked' : ''} onchange="ubFreq('once')"> 单次</label>
        <label><input type="radio" name="ub-freq" value="daily" ${UB.freq === 'daily' ? 'checked' : ''} onchange="ubFreq('daily')"> 每天</label>
      </div>
      <div class="field-hint">${UB.freq === 'once' ? '提交后立即执行一次' : '每天 02:00（UTC+8）执行，固定不可配置；每天任务不可编辑，需修改时停用后新建'}</div>
    </div>
    ${UB.freq === 'daily' ? `
    <div class="field-row-2">
      <div class="field">
        <label class="field-label">开始日期<span class="req">*</span></label>
        <input type="date" class="input" id="ub-start" min="${today}" value="${UB.start}" onchange="ubSet('start', this.value); ubDateHint()" />
        <div class="field-hint" id="ub-start-hint"></div>
        <div class="field-error" id="ub-err-start"></div>
      </div>
      <div class="field">
        <label class="field-label">结束日期</label>
        <input type="date" class="input" id="ub-end" min="${UB.start || today}" value="${UB.end}" placeholder="不填则一直执行" onchange="ubSet('end', this.value); fieldError('ub-err-end','')" />
        <div class="field-hint">不填则一直执行；结束日期当天仍执行</div>
        <div class="field-error" id="ub-err-end"></div>
      </div>
    </div>` : ''}`}`;
  refreshIcons();
  if (isTag && UB.freq === 'daily') ubDateHint();
}
function ubDateHint() {
  const el = document.getElementById('ub-start-hint');
  if (!el) return;
  fieldError('ub-err-start', '');
  const endEl = document.getElementById('ub-end');
  if (endEl) endEl.min = UB.start || isoD(UM_TODAY);
  el.textContent = UB.start ? `首次执行：${fmtD(firstRunDate(UB.start))} 02:00${UB.start === isoD(UM_TODAY) ? '（今天已过 02:00）' : ''}` : '';
}
function firstRunDate(startIso) {
  const s = parseIso(startIso);
  const now = umNow();
  if (isoD(s) === isoD(UM_TODAY) && now.getHours() >= 2) return addDays(s, 1);
  return s;
}
function onUbFiles(input) {
  const picked = [...input.files];
  input.value = '';
  fieldError('ub-err-file', '');
  if (UB.files.length + picked.length > 5) { fieldError('ub-err-file', '最多上传 5 个文件'); return; }
  for (const f of picked) {
    if (!/\.(csv|xlsx|xls)$/i.test(f.name)) { fieldError('ub-err-file', '文件格式为 .csv、.xlsx、.xls'); return; }
    if (f.size > 100 * 1024 * 1024) { fieldError('ub-err-file', '单个文件不超过 100MB'); return; }
  }
  picked.forEach(f => UB.files.push({ name: f.name, size: f.size, count: 200 + hashStr(f.name + f.size) % 3800 }));
  renderUnlinkBody();
}
function removeUbFile(i) { UB.files.splice(i, 1); renderUnlinkBody(); }
function scopeText(scope) {
  if (scope.includes('__all')) return '全部 Bot';
  return scope.map(id => accLabel(accById(id))).join('、');
}
async function submitUnlink() {
  MS_OPEN = null;
  const errs = {};
  if (!UB.title.trim()) errs['ub-err-title'] = '请输入任务标题';
  if (!UB.scope.length) errs['ub-err-scope'] = '请选择 Bot';
  if (UB.method === 'upload' && !UB.files.length) errs['ub-err-file'] = '请上传文件';
  if (UB.method === 'tag') {
    if (!UB.tag) errs['ub-err-tag'] = '请选择星灵标签';
    if (UB.freq === 'daily') {
      if (!UB.start) errs['ub-err-start'] = '请选择开始日期';
      else if (UB.end && UB.end < UB.start) errs['ub-err-end'] = '结束日期不能早于开始日期';
    }
  }
  ['ub-err-title', 'ub-err-scope', 'ub-err-file', 'ub-err-tag', 'ub-err-start', 'ub-err-end'].forEach(k => fieldError(k, errs[k] || ''));
  if (Object.keys(errs).length) return;
  const tag = UM_XL_TAGS.find(x => x.v === UB.tag);
  const who = UB.method === 'upload' ? `${fmtN(ubAccounts())} 个账户` : `标签「${tag.l}」当前 ${fmtN(tag.n)} 人`;
  const ok = await confirmModal({
    title: '确认提交',
    message: `将解除 ${who} 在 ${scopeText(UB.scope)} 的关联，解除后收不到这些 Bot 的推送。确定提交？`,
    confirmText: '确定'
  });
  if (!ok) return;
  createTask();
  closeUnlinkModal();
  showToast('任务已提交，可在任务记录查看');
}
function botCountOf(scope) {
  return scope.includes('__all') ? plAccounts(UM.pl).filter(a => a.ch !== 'vbm').length : scope.length;
}
function createTask() {
  const t = {
    id: umTaskSeq++, title: UB.title.trim(), method: UB.method, tag: UB.tag, scope: UB.scope.slice(), freq: UB.method === 'tag' ? UB.freq : 'once',
    creator: UM_OPERATOR, createTime: fmtDT(umNow()), files: UB.files.length, pl: UM.pl
  };
  if (t.freq === 'daily') {
    Object.assign(t, { start: UB.start, end: UB.end, status: 'active', runs: [], bots: botCountOf(t.scope) });
  } else {
    const n = UB.method === 'upload' ? ubAccounts() : UM_XL_TAGS.find(x => x.v === UB.tag).n;
    Object.assign(t, { status: 'running', total: n * botCountOf(t.scope), processed: 0 });
    if (t.total === 0) Object.assign(t, { status: 'done', ok: 0, skip: 0, fail: 0, finishTime: t.createTime });
    else simulateRun(t);
  }
  UM_TASKS.push(t);
  TK.page = 1;
  if (document.getElementById('taskDrawer').classList.contains('open')) renderTasks();
}
function simulateRun(t) {
  const timer = setInterval(() => {
    t.processed = Math.min(t.total, t.processed + Math.ceil(t.total / 4));
    if (t.processed >= t.total) {
      clearInterval(timer);
      t.ok = Math.round(t.total * 0.58); t.fail = Math.round(t.total * 0.004); t.skip = t.total - t.ok - t.fail;
      t.status = 'done'; t.finishTime = fmtDT(umNow());
    }
    if (document.getElementById('taskDrawer').classList.contains('open')) renderTasks();
  }, 1200);
}

/* ================= 任务记录抽屉（6.4.5） ================= */
const TASK_STATUS = {
  running: ['执行中', 'tag-info'], done: ['已完成', 'tag-success'], failed: ['失败', 'tag-danger'],
  active: ['生效中', 'tag-success'], stopped: ['已停用', 'tag-gray'], ended: ['已结束', 'tag-gray-outline']
};
function openTaskDrawer() { TK.page = 1; renderTasks(); openDrawer('taskDrawer'); }
function taskNextRun(t) {
  if (t.status !== 'active') return '—';
  const first = firstRunDate(t.start);
  let next = first;
  const now = umNow();
  if (next <= UM_TODAY) next = now.getHours() >= 2 ? addDays(UM_TODAY, 1) : UM_TODAY;
  if (t.end && next > parseIso(t.end)) return '—';
  return fmtD(next) + ' 02:00:00';
}
function scopeCell(t) {
  if (t.scope.includes('__all')) return '全部 Bot';
  const names = t.scope.map(id => accLabel(accById(id)));
  if (names.length <= 2) return `<span class="um-ellip um-scope" data-scope-tip="${esc(names.join('、'))}">${esc(names.join('、'))}</span>`;
  return `<span class="um-th-tip" data-scope-tip="${esc(names.join('、'))}">${names.length} 个 Bot</span>`;
}
function filteredTasks() {
  const q = TK.title.trim().toLowerCase();
  return UM_TASKS.filter(t => (!q || t.title.toLowerCase().includes(q)) && (!TK.status || t.status === TK.status))
    .sort((a, b) => mdyToIso(b.createTime).localeCompare(mdyToIso(a.createTime)));
}
function renderTasks() {
  const all = filteredTasks();
  const start = (TK.page - 1) * UM_TASK_PAGE_SIZE;
  const list = all.slice(start, start + UM_TASK_PAGE_SIZE);
  const num = v => (v === undefined || v === null) ? dash() : fmtN(v);
  const rows = list.map(t => {
    const daily = t.freq === 'daily';
    const last = daily ? (t.runs || [])[0] : null;
    const tag = UM_XL_TAGS.find(x => x.v === t.tag);
    const st = TASK_STATUS[t.status];
    const method = t.method === 'upload' ? '上传名单' : `星灵标签<div class="cell-sub">${esc(tag?.l || '-')}</div>`;
    const freq = daily ? `每天<div class="cell-sub">${fmtD(parseIso(t.start))} ~ ${t.end ? fmtD(parseIso(t.end)) : '长期'}</div>` : '单次';
    let total, counts;
    if (t.migrated) { total = fmtN(t.total); counts = `<td class="num">${dash()}</td><td class="num">${dash()}</td><td class="num">${dash()}</td>`; }
    else if (daily) {
      total = last ? fmtN(last.total) : dash();
      counts = last ? `<td class="num">${fmtN(last.ok)}</td><td class="num">${fmtN(last.skip)}</td><td class="num">${fmtN(last.fail)}</td>` : `<td class="num">${dash()}</td><td class="num">${dash()}</td><td class="num">${dash()}</td>`;
    } else if (t.status === 'running') {
      total = fmtN(t.total);
      const pct = Math.floor(t.processed / t.total * 100);
      counts = `<td colspan="3"><div class="um-progress" data-progress="${t.id}"><div class="um-progress-bar"><i style="width:${pct}%"></i></div><span>已处理 ${fmtN(t.processed)} / ${fmtN(t.total)}</span></div></td>`;
    } else {
      total = fmtN(t.total);
      counts = `<td class="num">${num(t.ok)}</td><td class="num">${num(t.skip)}</td><td class="num">${num(t.fail)}</td>`;
    }
    const timeCol = daily ? taskNextRun(t) : (t.finishTime || '—');
    const ops = daily
      ? `<button class="link-btn" type="button" data-op="runs" onclick="toggleRuns(${t.id})">${TK.open[t.id] ? '收起记录' : '执行记录'}</button>
         ${t.status === 'active' ? `<button class="link-btn link-btn-danger" type="button" data-op="stop" onclick="stopTask(${t.id})">停用</button>` : ''}`
      : `<button class="link-btn" type="button" data-op="dl" ${t.status === 'running' ? 'disabled title="执行中，完成后可下载"' : ''} onclick="showToast('已下载明细：任务 ${t.id}')">下载明细</button>`;
    const runsRow = daily && TK.open[t.id] ? `<tr class="um-runs-row"><td colspan="14">${runsHtml(t)}</td></tr>` : '';
    return `<tr data-task="${t.id}">
      <td>${t.id}</td><td><span class="um-ellip" title="${esc(t.title)}">${esc(t.title)}</span>${t.migrated ? '<div class="cell-sub">迁移自「移除绑定用户」</div>' : ''}${t.err ? `<div class="cell-sub um-fail">${esc(t.err)}</div>` : ''}</td>
      <td>${method}</td><td>${scopeCell(t)}</td><td>${freq}</td>
      <td><span class="tag ${st[1]}" data-status>${st[0]}</span></td>
      <td class="num">${total}</td>${counts}
      <td>${esc(t.creator)}</td><td>${esc(t.createTime)}</td><td>${esc(timeCol)}</td>
      <td class="col-ops">${ops}</td>
    </tr>${runsRow}`;
  }).join('');
  document.getElementById('taskDrawerBody').innerHTML = `
    <div class="filter-row um-task-filter">
      <div class="filter-item"><span class="filter-label">任务标题</span><input class="input um-in" id="tk-title" maxlength="100" placeholder="请输入任务标题" value="${esc(TK.title)}" /></div>
      <div class="filter-item"><span class="filter-label">状态</span>
        <select class="select" id="tk-status">${optionHtml('', '全部', TK.status)}${Object.entries(TASK_STATUS).map(([k, v]) => optionHtml(k, v[0], TK.status)).join('')}</select></div>
      <div class="filter-actions"><button class="btn btn-primary" type="button" id="tk-search" onclick="searchTasks()">搜索</button></div>
    </div>
    <div class="um-table-wrap um-task-wrap">
      <table class="table records-table table-nowrap" id="task-table">
        <thead><tr><th>任务 ID</th><th>任务标题</th><th>解除方式</th><th>Bot 范围</th><th>执行频率</th><th>状态</th><th class="num">总数量</th>
          <th class="num">成功解除</th><th class="num">无关联跳过</th><th class="num">失败</th><th>创建人</th><th>创建时间</th><th>完成时间 / 下次执行时间</th><th class="col-ops">操作</th></tr></thead>
        <tbody>${rows || '<tr><td class="cell-empty" colspan="14">暂无数据</td></tr>'}</tbody>
      </table>
    </div>
    ${renderPagination(all.length, TK.page, UM_TASK_PAGE_SIZE, 'tkGotoPage')}
    <p class="field-hint um-small" style="margin-top:8px">计数单位为「账户 × Bot」；每天任务的总数量与结果为最近一次执行；每天任务不可编辑，停用后不能重新启用。</p>`;
  refreshIcons();
}
function runsHtml(t) {
  if (!t.runs.length) return '<div class="cell-muted um-small" style="padding:8px 0">尚未执行，首次执行：' + esc(taskNextRun(t)) + '</div>';
  return `<table class="table um-mini-table um-runs">
    <thead><tr><th>执行时间</th><th class="num">标签人数</th><th class="num">总数量</th><th class="num">成功解除</th><th class="num">无关联跳过</th><th class="num">失败</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${t.runs.map(r => `<tr><td>${esc(r.time)}</td><td class="num">${r.tagCount === '—' ? dash() : fmtN(r.tagCount)}</td><td class="num">${fmtN(r.total)}</td><td class="num">${fmtN(r.ok)}</td><td class="num">${fmtN(r.skip)}</td><td class="num">${fmtN(r.fail)}</td>
      <td><span class="tag ${r.status === '失败' ? 'tag-danger' : 'tag-success'}">${r.status}</span>${r.err ? `<span class="cell-muted um-small"> ${esc(r.err)}</span>` : ''}</td>
      <td><button class="link-btn" type="button" ${r.status === '执行中' ? 'disabled' : ''} onclick="showToast('已下载明细：任务 ${t.id} · ${esc(r.time.slice(0, 10))}')">下载明细</button></td></tr>`).join('')}</tbody>
  </table>`;
}
function searchTasks() {
  TK.title = document.getElementById('tk-title').value;
  TK.status = document.getElementById('tk-status').value;
  TK.page = 1;
  renderTasks();
}
function tkGotoPage(p) { TK.page = p; renderTasks(); }
function toggleRuns(id) { TK.open[id] = !TK.open[id]; renderTasks(); }
async function stopTask(id) {
  const t = UM_TASKS.find(x => x.id === id);
  if (!t || t.status !== 'active') return;
  const ok = await confirmModal({ title: '停用任务', message: '停用后不再执行，且不能重新启用。确定停用？', confirmText: '确定停用' });
  if (!ok) return;
  t.status = 'stopped';
  showToast('已停用');
  renderTasks();
}

/* ================= 启动 ================= */
document.addEventListener('DOMContentLoaded', () => {
  initShell('users');
  bindDrawerClose();
  renderPage();
  doSearch();
});
