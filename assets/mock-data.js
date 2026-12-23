/* IM Bot 用户分层 v0.4 — 内存 + sessionStorage mock */

const STORE_KEY = 'im-bot-layering-v34-rebind';

const PRODUCT_LINES = [
  { id: 'digiplus', name: 'digiplus' },
  { id: 'BingoPlus', name: 'BingoPlus' }
];

const PLATFORMS = [
  { id: 'viber', name: 'viber' },
  { id: 'telegram', name: 'telegram' },
  { id: 'messenger', name: 'messenger' },
  { id: 'whatsapp', name: 'whatsapp' }
];

const PLATFORM_BOT_KEYS = { viber: 'vb', telegram: 'tg', messenger: 'ms', whatsapp: 'wa' };

/* WhatsApp 渠道能力约束（WA PRD 4.8 / 6.3） */
const WA_LIMITS = {
  textBody: 2700, btnBody: 1024, cards: 10, carouselCardText: 160, carouselNewlines: 2,
  textReplies: 10, singleReplies: 3, carouselReplies: 2, btnTitle: 20, btnDesc: 72,
  menuItems: 10, menuTitle: 24, menuDesc: 72, menuBody: 1024, keywords: 10, keywordLen: 20,
  listBtn: 20, sceneName: 60, askMsg: 200, joinMsg: 200
};
const WA_EVENTS = [
  { value: 'Support', label: '开启客服' },
  { value: 'SharePhone', label: '分享手机号' },
  { value: 'OpenMenu', label: '打开菜单' },
  { value: 'Rebind', label: '账号换绑' }
];
/* 菜单项事件只有开启客服；需要分享入口时，菜单项选「页面」指向绑定页面（12-10） */
const WA_MENU_EVENTS = WA_EVENTS.filter(e => e.value === 'Support' || e.value === 'Rebind');
function waEventLabel(v) { return WA_EVENTS.find(e => e.value === v)?.label || builtinEventLabel(v); }

/* Messenger 渠道能力约束（PRD 4.6） */
const MS_LIMITS = {
  cards: 10, cardTitle: 80, cardSubtitle: 80, cardButtons: 3,
  btnText: 20, quickReplies: 13, menuItems: 20, menuTitle: 30, textMsg: 1999, textWithBtn: 640
};

const PROTOS_TAGS = [
  {
    id: 'user_level',
    name: 'User Level',
    children: [
      { id: 'V1', name: 'V1' }, { id: 'V2', name: 'V2' }, { id: 'V3', name: 'V3' }, { id: 'V4', name: 'V4' },
      { id: 'V5', name: 'V5' }, { id: 'V6', name: 'V6' }, { id: 'V7', name: 'V7' }, { id: 'V8', name: 'V8' }
    ]
  },
  {
    id: 'lifecycle',
    name: 'Lifecycle',
    children: [
      { id: 'rd', name: 'rd' },
      { id: 'fd', name: 'fd' }
    ]
  }
];

const PAGE_TYPES = ['首页', '列表', '状态', '分类菜单', '过渡', '收尾'];

const BUTTON_EVENTS = [
  { value: 'Page', label: '页面' },
  { value: 'Url', label: 'URL' },
  { value: 'Flow', label: '对话流' },
  { value: 'Event', label: '事件' },
  { value: 'Home', label: '切换底部菜单' }
];

const BUILTIN_EVENTS = [
  { value: 'Support', label: '调起客服' },
  { value: 'SharePhone', label: '分享手机号' },
  { value: 'WifiCode', label: 'wifi code' },
  { value: 'Rebind', label: '账号换绑' }
];
/* 账号换绑（换绑 PRD）：Viber / Messenger / WhatsApp 可用，Telegram 不可用 */
const REBIND_PLATFORMS = ['viber', 'messenger', 'whatsapp'];
function builtinEventsFor(platform) { return BUILTIN_EVENTS.filter(e => e.value !== 'Rebind' || REBIND_PLATFORMS.includes(platform)); }
const REBIND_LIMITS = { prompt: 1000, imageMB: 1, otpLen: 4, otpMinutes: 5, resendSec: 60, dailySends: 5, maxErrors: 3, idleMinutes: 10 };
const REBIND_DEFAULT_PROMPT = "Please enter the mobile number of the account you want to bind (e.g. 09171234567). We'll send a 4-digit code to verify it.";

const IMAGE_PRESETS = [
  { value: '', label: '不使用图片' },
  { value: 'https://cdn.example.com/welcome.jpg', label: '欢迎图' },
  { value: 'https://cdn.example.com/offer.jpg', label: '活动图' },
  { value: 'https://cdn.example.com/vip.jpg', label: 'VIP 图' }
];

const BROWSER_TARGETS = [
  { value: 'internal', label: '内部浏览器' },
  { value: 'external', label: '外部浏览器' }
];

const SHARE_AFTER_ACTIONS = [
  { value: 'Page', label: '页面' },
  { value: 'Flow', label: '对话流' }
];

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function nowTs() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function makeBtn(id, text, event, extra = {}) {
  return {
    id,
    text,
    event,
    pageId: extra.pageId || '',
    url: extra.url || '',
    browser: extra.browser || (extra.autoLogin ? 'internal' : (extra.url ? 'external' : '')),
    flowId: extra.flowId || '',
    eventType: extra.eventType || '',
    endImage: extra.endImage || '',
    endText: extra.endText || '',
    endAction: extra.endAction || null,
    shareAfter: extra.shareAfter || '',
    style: extra.style || 'primary',
    image: extra.image || '',
    needBind: !!extra.needBind,
    menuId: extra.menuId || '',
    desc: extra.desc || '',
    sort: extra.sort || 1
  };
}

function makePage(id, name, pageType, extra = {}) {
  return {
    id,
    name,
    pageType,
    image: extra.image || '',
    text: extra.text || '',
    subtitle: extra.subtitle || '',
    msType: extra.msType || 'card',
    waType: extra.waType || 'text',
    btnType: extra.btnType || 'reply',
    cardText: extra.cardText || '',
    urlBtn: extra.urlBtn || { text: '', url: '' },
    moreCards: extra.moreCards || [],
    quickReplies: extra.quickReplies || [],
    cardButtons: extra.cardButtons || [],
    mainMenuOverrideId: extra.mainMenuOverrideId || '',
    autoNextPageId: extra.autoNextPageId || '',
    needBind: !!extra.needBind,
    status: extra.status || 'active',
    order: extra.order || 0
  };
}

const SEED = {
  seq: 300,
  bots: [
    {
      id: 'bot_1',
      botName: 'BingoPlus_Official',
      botToken: '7283****:AAH****CmKpq',
      botUsername: '@BingoPlusBot',
      msPageId: '104829376501234',
      msUrl: 'https://m.me/BingoPlusBot',
      vbUri: 'bingoplusofficial',
      waPhone: '',
      productLineId: 'BingoPlus',
      platforms: ['tg', 'wa', 'vb', 'ms'],
      status: 'SUCCESS',
      createTime: '2026-05-12 10:24:18',
      autoLoginPages: [
        { id: 'al_1', autoLoginUrl: 'https://example.com/order', pageType: 'H5', palCode: 'TG_ORDER' },
        { id: 'al_2', autoLoginUrl: 'https://example.com/mini/wallet', pageType: 'Mini App', palCode: 'TG_WALLET' }
      ]
    },
    {
      id: 'bot_2',
      botName: 'Rewards_Support',
      botToken: '6691****:AAG****QwxRt',
      botUsername: '@RewardsSupportBot',
      msPageId: '109283746501987',
      msUrl: '',
      productLineId: 'BingoPlus',
      platforms: ['tg', 'ms'],
      status: 'SUCCESS',
      createTime: '2026-06-03 15:41:02',
      autoLoginPages: [
        { id: 'al_3', autoLoginUrl: 'https://rewards.example.com/claim', pageType: 'H5', palCode: 'RW_CLAIM' }
      ]
    },
    {
      id: 'bot_3',
      botName: 'GameLobby_Bot',
      botToken: '5510****:AAF****LpZyT',
      botUsername: '@GameLobbyBot',
      vbUri: 'gamelobby',
      productLineId: 'digiplus',
      platforms: ['vb'],
      status: 'SUCCESS',
      createTime: '2026-07-01 09:12:45',
      autoLoginPages: []
    },
    {
      id: 'bot_4',
      botName: 'BingoPlus WA',
      botToken: 'EAAG****:WABA****8821',
      botUsername: '',
      waPhone: '+639171234567',
      productLineId: 'BingoPlus',
      platforms: ['wa'],
      status: 'SUCCESS',
      createTime: '2026-11-20 14:02:11',
      autoLoginPages: []
    }
  ],
  menus: [
    {
      id: 'menu_main',
      name: '主菜单',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      status: 'active',
      buttons: [
        makeBtn('mb_1', '首页', 'Page', { pageId: 'page_welcome', sort: 1 }),
        makeBtn('mb_2', '活动', 'Page', { pageId: 'page_offer', sort: 2 }),
        makeBtn('mb_3', '客服', 'Event', { eventType: 'Support', sort: 3 }),
        makeBtn('mb_4', '回首页', 'Home', { sort: 4, menuId: 'menu_main' })
      ]
    },
    {
      id: 'menu_support',
      name: '客服菜单',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      status: 'active',
      buttons: [
        makeBtn('msb_1', '联系客服', 'Event', { eventType: 'Support', sort: 1 }),
        makeBtn('msb_2', '回首页', 'Flow', { flowId: 'flow_vip_home', sort: 2 })
      ]
    },
    {
      id: 'menu_ms_main',
      name: 'Messenger 底部菜单',
      productLineId: 'BingoPlus',
      platform: 'messenger',
      botId: 'bot_1',
      status: 'active',
      buttons: [
        makeBtn('mmb_1', '首页', 'Page', { pageId: 'ms_home', sort: 1 }),
        makeBtn('mmb_2', '活动', 'Page', { pageId: 'ms_offer', sort: 2 }),
        makeBtn('mmb_3', '联系客服', 'Event', { eventType: 'Support', sort: 3 }),
        makeBtn('mmb_4', '分享手机号', 'Event', { eventType: 'SharePhone', shareAfter: 'Page', pageId: 'ms_home', sort: 4 })
      ]
    },
  ],
  flows: [
    {
      id: 'flow_vip_home',
      name: 'VIP大客首页',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      type: 'normal',
      status: 'published',
      mainMenuId: 'menu_main',
      firstPageId: 'page_welcome',
      remark: '',
      updatedAt: '2026-09-16 16:40:00',
      pages: [
        makePage('page_welcome', '欢迎页', '首页', {
          order: 0,
          image: 'https://cdn.example.com/vip.jpg',
          text: '尊贵的 VIP，欢迎回来 {nickname}',
          cardButtons: [
            makeBtn('cb_w1', '查看活动详情', 'Page', { pageId: 'page_offer', style: 'primary', sort: 1 }),
            makeBtn('cb_w2', '去充值', 'Url', { url: 'https://bp.com/deposit?mid={memberId}', browser: 'internal', style: 'secondary', sort: 2 })
          ]
        }),
        makePage('page_offer', '活动详情', '列表', {
          order: 1,
          image: 'https://cdn.example.com/offer.jpg',
          text: '本周精选活动，充值即送',
          cardButtons: [
            makeBtn('cb_o1', '去充值', 'Url', { url: 'https://bp.com/deposit?mid={memberId}', browser: 'internal', sort: 1 })
          ]
        }),
        makePage('page_wifi', 'Wifi', '过渡', {
          order: 2,
          text: '请使用场内 Wifi',
          cardButtons: [
            makeBtn('cb_wf1', '获取 wifi code', 'Event', { eventType: 'WifiCode', sort: 1 })
          ]
        })
      ]
    },
    {
      id: 'flow_member',
      name: '普通会员首页',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      type: 'normal',
      status: 'published',
      mainMenuId: 'menu_main',
      firstPageId: 'page_member_hi',
      remark: '',
      updatedAt: '2026-09-15 11:08:00',
      pages: [
        makePage('page_member_hi', '会员欢迎', '首页', {
          order: 0,
          image: 'https://cdn.example.com/welcome.jpg',
          text: '欢迎回来，今日推荐活动',
          cardButtons: [
            makeBtn('cb_m1', '查看活动', 'Page', { pageId: 'page_member_offer', sort: 1 })
          ]
        }),
        makePage('page_member_offer', '会员活动', '列表', {
          order: 1,
          text: '完成任务可获得奖励',
          cardButtons: [
            makeBtn('cb_m2', '分享手机号', 'Event', { eventType: 'SharePhone', shareAfter: 'Page', pageId: 'page_member_hi', sort: 1 })
          ]
        })
      ]
    },
    {
      id: 'flow_cs',
      name: '客服入口',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      type: 'normal',
      status: 'published',
      mainMenuId: 'menu_support',
      firstPageId: 'page_cs_hi',
      remark: '',
      updatedAt: '2026-09-14 09:12:00',
      pages: [
        makePage('page_cs_hi', '客服欢迎', '首页', {
          order: 0,
          text: '需要帮助吗？点击下方联系客服',
          cardButtons: [
            makeBtn('cb_cs1', '联系客服', 'Event', { eventType: 'Support', sort: 1 })
          ]
        })
      ]
    },
    {
      id: 'flow_promo',
      name: '活动草稿',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      type: 'normal',
      status: 'offline',
      mainMenuId: 'menu_main',
      firstPageId: '',
      remark: '',
      updatedAt: '2026-09-16 09:12:00',
      pages: []
    },
    {
      id: 'sys_default',
      name: '默认欢迎',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      type: 'normal',
      status: 'published',
      purpose: '',
      mainMenuId: 'menu_main',
      firstPageId: 'page_sys_hi',
      remark: '',
      updatedAt: '2026-09-01 00:00:00',
      pages: [
        makePage('page_sys_hi', '默认欢迎', '首页', {
          order: 0,
          text: '欢迎来到 BingoPlus',
          cardButtons: [
            makeBtn('cb_d1', '查看活动', 'Home', { sort: 1, menuId: 'menu_main' })
          ]
        })
      ]
    },
    {
      id: 'sys_offline',
      name: '离线留单',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      type: 'system',
      status: 'published',
      purpose: '客服无坐席时走此流程',
      mainMenuId: 'menu_support',
      firstPageId: 'page_offline',
      updatedAt: '2026-09-01 00:00:00',
      pages: [
        makePage('page_offline', '离线提示', '收尾', {
          order: 0,
          text: '客服暂时离线，请留下您的问题',
          cardButtons: []
        })
      ]
    },
    {
      id: 'sys_finish',
      name: '收尾',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      type: 'system',
      status: 'published',
      purpose: '客服会话结束走此流程',
      mainMenuId: 'menu_support',
      firstPageId: 'page_finish',
      updatedAt: '2026-09-01 00:00:00',
      pages: [
        makePage('page_finish', '会话结束', '收尾', {
          order: 0,
          text: '本次会话已结束，感谢您的咨询',
          cardButtons: [
            makeBtn('cb_f1', '回主菜单', 'Home', { sort: 1, menuId: 'menu_main' })
          ]
        })
      ]
    },
    {
      id: 'flow_ms_vip',
      name: 'Messenger 默认承接',
      productLineId: 'BingoPlus',
      platform: 'messenger',
      botId: 'bot_1',
      type: 'normal',
      status: 'published',
      mainMenuId: 'menu_ms_main',
      firstPageId: 'ms_home',
      remark: 'Messenger 渠道演示对话流',
      updatedAt: '2026-10-27 18:00:00',
      pages: [
        makePage('ms_home', '欢迎页', '首页', {
          order: 0,
          image: 'https://cdn.example.com/vip.jpg',
          text: '尊贵的 VIP，欢迎回来 {nickname}',
          subtitle: '本周专属礼遇已为你准备好',
          cardButtons: [
            makeBtn('mcb_1', '查看活动', 'Page', { pageId: 'ms_offer', sort: 1 }),
            makeBtn('mcb_2', '去充值', 'Url', { url: 'https://bp.com/deposit?mid={memberId}', browser: 'internal', sort: 2 }),
            makeBtn('mcb_3', '联系客服', 'Event', { eventType: 'Support', sort: 3 })
          ],
          quickReplies: [
            makeBtn('mqr_1', '查看活动', 'Page', { pageId: 'ms_offer', sort: 1 }),
            makeBtn('mqr_2', '我要充值', 'Flow', { flowId: 'flow_ms_vip', sort: 2 }),
            makeBtn('mqr_3', '联系客服', 'Event', { eventType: 'Support', sort: 3 })
          ],
          moreCards: [
            { id: 'mc_1', title: '充值送好礼', subtitle: '首充最高送 100%', image: 'https://cdn.example.com/offer.jpg',
              buttons: [makeBtn('mcb_4', '立即参与', 'Url', { url: 'https://bp.com/promo', browser: 'internal', sort: 1 })] },
            { id: 'mc_2', title: '好友邀请', subtitle: '邀请好友各得奖励', image: 'https://cdn.example.com/welcome.jpg',
              buttons: [makeBtn('mcb_5', '查看详情', 'Page', { pageId: 'ms_offer', sort: 1 })] }
          ]
        }),
        makePage('ms_notice', '温馨提示（纯文本）', '过渡', {
          order: 2,
          msType: 'text',
          text: '您好 {nickname}，本周 VIP 专属活动已上线。点击下方按钮查看活动详情，或联系客服了解更多。',
          cardButtons: [
            makeBtn('mtb_1', '查看活动', 'Page', { pageId: 'ms_offer', sort: 1 }),
            makeBtn('mtb_2', '联系客服', 'Event', { eventType: 'Support', sort: 2 })
          ]
        }),
        makePage('ms_offer', '活动详情', '列表', {
          order: 1,
          image: 'https://cdn.example.com/offer.jpg',
          text: '本周精选活动',
          subtitle: '充值即送，限时参与',
          cardButtons: [
            makeBtn('mcb_6', '去充值', 'Url', { url: 'https://bp.com/deposit?mid={memberId}', browser: 'internal', sort: 1 })
          ]
        })
      ]
    },
    {
      id: 'flow_ms_guest',
      name: 'Messenger 未绑定引导',
      productLineId: 'BingoPlus',
      platform: 'messenger',
      botId: 'bot_1',
      type: 'normal',
      status: 'published',
      mainMenuId: 'menu_ms_main',
      firstPageId: 'ms_guest',
      remark: '是否绑定=否 的策略使用；绑定完成后重新匹配策略',
      updatedAt: '2026-10-28 10:00:00',
      pages: [
        makePage('ms_guest', '访客欢迎', '首页', {
          order: 0,
          image: 'https://cdn.example.com/welcome.jpg',
          text: '欢迎！绑定后可查看专属权益',
          subtitle: '分享手机号即可绑定',
          cardButtons: [
            makeBtn('mcb_g1', '分享手机号', 'Event', { eventType: 'SharePhone', shareAfter: 'Page', pageId: 'ms_guest', sort: 1 }),
            makeBtn('mcb_g2', '联系客服', 'Event', { eventType: 'Support', sort: 2 })
          ]
        })
      ]
    },
    {
      id: 'flow_wa_home',
      name: 'WhatsApp 默认承接',
      productLineId: 'BingoPlus',
      platform: 'whatsapp',
      botId: 'bot_4',
      type: 'normal',
      status: 'published',
      mainMenuId: '',
      firstPageId: 'wa_home',
      remark: 'WhatsApp 渠道演示对话流',
      updatedAt: '2026-12-08 18:00:00',
      pages: [
        makePage('wa_home', '欢迎页（纯文本→列表）', '首页', {
          order: 0, waType: 'text', btnType: 'reply',
          text: 'Hi {nickname}, welcome back to *BingoPlus*! Your VIP offers for this week are ready.',
          cardButtons: [
            makeBtn('wab_1', 'View Promotions', 'Page', { pageId: 'wa_carousel', desc: 'This week\'s VIP offers', sort: 1 }),
            makeBtn('wab_2', 'Deposit', 'Page', { pageId: 'wa_deposit', desc: 'Top up your wallet', sort: 2 }),
            makeBtn('wab_3', 'Chat with Agent', 'Event', { eventType: 'Support', sort: 3 }),
            makeBtn('wab_3m', 'Menu', 'Event', { eventType: 'OpenMenu', desc: 'See all options', sort: 4 })
          ]
        }),
        makePage('wa_card', 'VIP 单卡', '列表', {
          order: 1, waType: 'card', btnType: 'reply',
          image: 'https://cdn.example.com/vip.jpg',
          cardText: 'VIP Exclusive Rewards',
          text: 'Claim your weekly cashback before Sunday.',
          cardButtons: [
            makeBtn('wab_4', 'Claim Now', 'Page', { pageId: 'wa_deposit', sort: 1 }),
            makeBtn('wab_5', 'More Offers', 'Page', { pageId: 'wa_carousel', sort: 2 })
          ]
        }),
        makePage('wa_carousel', '活动轮播', '列表', {
          order: 2, waType: 'card', btnType: 'reply',
          text: 'Swipe to see this week\'s promotions 👉',
          image: 'https://cdn.example.com/offer.jpg',
          cardText: 'First deposit bonus up to 100%',
          cardButtons: [
            makeBtn('wab_6', 'Join Deposit Promo', 'Page', { pageId: 'wa_deposit', sort: 1 }),
            makeBtn('wab_7', 'Deposit Rules', 'Page', { pageId: 'wa_card', sort: 2 })
          ],
          moreCards: [
            { id: 'wmc_1', text: 'Invite friends, both get rewards', image: 'https://cdn.example.com/welcome.jpg',
              buttons: [makeBtn('wab_8', 'Invite Friends', 'Page', { pageId: 'wa_card', sort: 1 }), makeBtn('wab_9', 'Invite Rules', 'Page', { pageId: 'wa_card', sort: 2 })],
              urlBtn: { text: '', url: '' } },
            { id: 'wmc_2', text: 'VIP weekly cashback', image: 'https://cdn.example.com/vip.jpg',
              buttons: [makeBtn('wab_10', 'Get Cashback', 'Page', { pageId: 'wa_card', sort: 1 }), makeBtn('wab_11', 'Ask Agent', 'Event', { eventType: 'Support', sort: 2 })],
              urlBtn: { text: '', url: '' } }
          ]
        }),
        makePage('wa_deposit', '充值（URL 页面）', '过渡', {
          order: 3, waType: 'text', btnType: 'url',
          text: 'Tap the button below to top up. Deposits arrive within 1 minute.\nReply "menu" to see the menu.',
          urlBtn: { text: 'Deposit Now', url: 'https://bp.com/deposit?mid={memberId}' }
        })
      ]
    },
    {
      id: 'flow_wa_guest',
      name: 'WhatsApp 未绑定引导',
      productLineId: 'BingoPlus',
      platform: 'whatsapp',
      botId: 'bot_4',
      type: 'normal',
      status: 'published',
      mainMenuId: '',
      firstPageId: 'wa_guest',
      remark: '是否绑定=否 的策略使用；访客页有多个按钮，点「Share Phone」后再发一条分享联系方式消息（点 2 下）',
      updatedAt: '2026-12-08 10:00:00',
      pages: [
        makePage('wa_guest', '访客欢迎', '首页', {
          order: 0, waType: 'text', btnType: 'reply',
          text: 'Welcome to BingoPlus! Share your phone number to unlock your member benefits.',
          cardButtons: [
            makeBtn('wab_g1', 'Share Phone', 'Event', { eventType: 'SharePhone', shareAfter: 'Flow', flowId: 'flow_wa_home', sort: 1 }),
            makeBtn('wab_g2', 'Open Menu', 'Event', { eventType: 'OpenMenu', sort: 2 })
          ]
        })
      ]
    },
    {
      id: 'flow_wa_bind',
      name: 'WhatsApp 绑定流程',
      productLineId: 'BingoPlus',
      platform: 'whatsapp',
      botId: 'bot_4',
      type: 'normal',
      status: 'published',
      mainMenuId: '',
      firstPageId: 'wa_bind',
      remark: '兜底策略使用；绑定页只放 1 个「分享手机号」按钮，整页以分享联系方式消息发送',
      updatedAt: '2026-12-10 10:00:00',
      pages: [
        makePage('wa_bind', '绑定页（分享手机号）', '首页', {
          order: 0, waType: 'text', btnType: 'reply',
          text: 'Share your phone number to unlock your *member benefits*.\nOnly Philippine (+63) numbers are supported. Just tap the button below — no need to type it.',
          cardButtons: [
            makeBtn('wab_b1', 'Share Phone', 'Event', { eventType: 'SharePhone', shareAfter: 'Flow', flowId: 'flow_wa_home', sort: 1 })
          ]
        })
      ]
    },
    {
      id: 'flow_wa_official',
      name: 'Official WA 承接',
      productLineId: 'BingoPlus',
      platform: 'whatsapp',
      botId: 'bot_1',
      type: 'normal',
      status: 'published',
      mainMenuId: '',
      firstPageId: 'wao_home',
      remark: '未配置菜单的 Bot，用于对照（打开菜单不可选）',
      updatedAt: '2026-12-07 10:00:00',
      pages: [
        makePage('wao_home', '欢迎页', '首页', {
          order: 0, waType: 'text', btnType: 'reply',
          text: 'Hello from BingoPlus Official.',
          cardButtons: [makeBtn('wao_b1', 'Chat with Agent', 'Event', { eventType: 'Support', sort: 1 })]
        })
      ]
    }
  ],
  scenes: [
    {
      id: 'scene_vip',
      name: 'VIP大客',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      status: 'active',
      remark: 'deeplink source=scene_vip',
      createdAt: '2026-09-10 10:00:00',
      updatedAt: '2026-09-16 18:00:00'
    },
    {
      id: 'scene_member',
      name: '普通会员',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      status: 'active',
      remark: '',
      createdAt: '2026-09-10 10:05:00',
      updatedAt: '2026-09-15 12:00:00'
    },
    {
      id: 'scene_cs',
      name: '客服',
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      status: 'active',
      remark: '客服入口',
      createdAt: '2026-09-10 10:10:00',
      updatedAt: '2026-09-14 09:00:00'
    },
    { id: 'vip_big', name: 'VIP大客', productLineId: 'BingoPlus', platform: 'messenger', botId: 'bot_1', status: 'active', remark: 'm.me ref=vip_big', createdAt: '2026-10-20 10:00:00', updatedAt: '2026-10-26 18:00:00' },
    { id: 'member', name: '普通会员', productLineId: 'BingoPlus', platform: 'messenger', botId: 'bot_1', status: 'active', remark: '', createdAt: '2026-10-20 10:05:00', updatedAt: '2026-10-25 12:00:00' },
    { id: 'cs', name: '客服', productLineId: 'BingoPlus', platform: 'messenger', botId: 'bot_1', status: 'active', remark: '客服入口', createdAt: '2026-10-20 10:10:00', updatedAt: '2026-10-24 09:00:00' },
    { id: 'wa_vip', name: 'Hi, I want VIP offers', productLineId: 'BingoPlus', platform: 'whatsapp', botId: 'bot_4', status: 'active', remark: 'VIP 短信投放', createdAt: '2026-12-01 10:00:00', updatedAt: '2026-12-08 18:00:00' },
    { id: 'wa_promo', name: "Hi, show me today's promo", productLineId: 'BingoPlus', platform: 'whatsapp', botId: 'bot_4', status: 'active', remark: 'FB 广告落地页按钮', createdAt: '2026-12-01 10:05:00', updatedAt: '2026-12-07 12:00:00' },
    { id: 'wa_cs', name: 'I need help with my account', productLineId: 'BingoPlus', platform: 'whatsapp', botId: 'bot_4', status: 'disabled', remark: '未被引用，可改名', createdAt: '2026-12-01 10:10:00', updatedAt: '2026-12-06 09:00:00' },
    { id: 'wa_official', name: 'Hello BingoPlus', productLineId: 'BingoPlus', platform: 'whatsapp', botId: 'bot_1', status: 'active', remark: '号码获取失败示例', createdAt: '2026-12-02 10:00:00', updatedAt: '2026-12-05 09:00:00' }
  ],
  strategies: [
    {
      id: 'strategy_vip68',
      name: 'VIP6-8 专属',
      sceneIds: ['scene_vip'],
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      protosTagIds: ['user_level'],
      tags: ['V6', 'V7', 'V8'],
      flowId: 'flow_vip_home',
      priority: 10,
      effectiveStart: '2026-09-01 00:00:00',
      effectiveEnd: '2026-12-31 23:59:59',
      status: 'active',
      remark: '',
      createdAt: '2026-09-14 18:10:00'
    },
    {
      id: 'strategy_rd',
      name: 'VIP 回流',
      sceneIds: ['scene_vip'],
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      protosTagIds: ['lifecycle'],
      tags: ['rd'],
      flowId: 'flow_member',
      priority: 20,
      effectiveStart: '',
      effectiveEnd: '',
      status: 'active',
      remark: '',
      createdAt: '2026-09-13 12:00:00'
    },
    {
      id: 'strategy_member_default',
      name: '普通会员默认',
      sceneIds: ['scene_member'],
      productLineId: 'BingoPlus',
      platform: 'viber',
      botId: 'bot_1',
      protosTagIds: ['user_level'],
      tags: ['V1', 'V2', 'V3', 'V4', 'V5'],
      flowId: 'flow_member',
      priority: 30,
      effectiveStart: '',
      effectiveEnd: '',
      status: 'active',
      remark: '',
      createdAt: '2026-09-11 09:30:00'
    },
    {
      id: 'strategy_ms_vip',
      name: 'Messenger VIP6-8 承接',
      sceneIds: ['vip_big'],
      productLineId: 'BingoPlus',
      platform: 'messenger',
      botId: 'bot_1',
      protosTagIds: ['user_level'],
      tags: ['V6', 'V7', 'V8'],
      flowId: 'flow_ms_vip',
      priority: 10,
      effectiveStart: '',
      effectiveEnd: '',
      status: 'active',
      remark: '',
      createdAt: '2026-10-26 12:00:00'
    },
    {
      id: 'strategy_ms_guest',
      name: 'Messenger 未绑定引导',
      sceneIds: ['member'],
      productLineId: 'BingoPlus',
      platform: 'messenger',
      botId: 'bot_1',
      needBind: false,
      protosTagIds: [],
      tags: [],
      flowId: 'flow_ms_guest',
      priority: 40,
      effectiveStart: '',
      effectiveEnd: '',
      status: 'active',
      remark: '未绑定用户承接，获取身份后重新匹配',
      createdAt: '2026-10-28 10:00:00'
    },
    { id: 'strategy_wa_vip', name: 'WA VIP6-8 承接', sceneIds: ['wa_vip'], productLineId: 'BingoPlus', platform: 'whatsapp', botId: 'bot_4', needBind: true,
      protosTagIds: ['user_level'], tags: ['V6', 'V7', 'V8'], flowId: 'flow_wa_home', priority: 10, effectiveStart: '', effectiveEnd: '', status: 'active', remark: '', createdAt: '2026-12-02 12:00:00' },
    { id: 'strategy_wa_guest', name: 'WA 未绑定引导', sceneIds: ['wa_promo'], productLineId: 'BingoPlus', platform: 'whatsapp', botId: 'bot_4', needBind: false,
      protosTagIds: [], tags: [], flowId: 'flow_wa_guest', priority: 20, effectiveStart: '', effectiveEnd: '', status: 'active', remark: '', createdAt: '2026-12-02 12:10:00' },
    { id: 'strategy_wa_fb', name: 'WA 兜底（绑定流程）', type: 'fallback', sceneIds: [], productLineId: 'BingoPlus', platform: 'whatsapp', botId: 'bot_4',
      protosTagIds: [], tags: [], flowId: 'flow_wa_bind', priority: 999, effectiveStart: '', effectiveEnd: '', status: 'active', remark: '', createdAt: '2026-12-02 12:20:00' },
    { id: 'strategy_wa_official', name: 'Official WA 默认', sceneIds: ['wa_official'], productLineId: 'BingoPlus', platform: 'whatsapp', botId: 'bot_1', needBind: true,
      protosTagIds: ['user_level'], tags: ['V1', 'V2', 'V3'], flowId: 'flow_wa_official', priority: 10, effectiveStart: '', effectiveEnd: '', status: 'active', remark: '', createdAt: '2026-12-03 12:00:00' }
  ],
  waCfgsPub: {
    'BingoPlus::bot_4': {
      menuBody: 'What can we help you with?',
      items: [
        { id: 'wmi_1', title: 'Deposit', desc: 'Top up your wallet', action: 'Page', flowId: 'flow_wa_home', pageId: 'wa_deposit', eventType: '', needLogin: true },
        { id: 'wmi_2', title: 'Promotions', desc: "This week's offers", action: 'Flow', flowId: 'flow_wa_home', pageId: '', eventType: '', needLogin: true },
        { id: 'wmi_3', title: 'Chat with Agent', desc: '', action: 'Event', flowId: '', pageId: '', eventType: 'Support', needLogin: true },
        { id: 'wmi_4', title: 'Bind Account', desc: 'Share your phone number', action: 'Page', flowId: 'flow_wa_bind', pageId: 'wa_bind', eventType: '', needLogin: false }
      ],
      menuBtn: 'Menu',
      keywords: ['menu', '0'],
      listBtn: 'Options',
      boundToSupport: false,
      askMsg: 'Do you need help from our support team? Tap the button below.',
      transferBtn: 'Chat with Agent',
      joinMsg: "You're now connected to our support team.",
      endBtn: 'End Chat',
      supportTimeout: 20,
      endFlowId: 'flow_wa_home',
      publishedAt: '2026-12-08 18:30:00'
    }
  },
};

function loadStore() {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (raw) { const s = JSON.parse(raw); return s; }
  } catch (_) { /* ignore */ }
  return clone(SEED);
}

function saveStore() {
  sessionStorage.setItem(STORE_KEY, JSON.stringify(DB));
}

let DB = loadStore();

function nextId(prefix) {
  DB.seq += 1;
  saveStore();
  return `${prefix}_${DB.seq}`;
}

function isIdToken(s, max = 50) {
  return /^[a-z][a-z0-9_]{0,49}$/.test(s) && s.length <= max;
}

function buttonImageLabel(url) {
  return imagePresetLabel(url);
}

function imagePresetLabel(url) {
  return IMAGE_PRESETS.find(i => i.value === url)?.label || (url ? '图片' : '');
}

function eventLabel(v) {
  return BUTTON_EVENTS.find(e => e.value === v)?.label || v || '-';
}

/* Messenger 事件：开启客服 / 关闭客服 / 分享手机号（无 wifi code） */
const MS_EVENTS = [
  { value: 'Support', label: '开启客服' },
  { value: 'SharePhone', label: '分享手机号' },
  { value: 'Rebind', label: '账号换绑' }
];
function msEventLabel(v) { return MS_EVENTS.find(e => e.value === v)?.label || builtinEventLabel(v); }
function newEndAction() { return { type: 'Flow', flowId: '' }; }
function endActionError(ea) {
  if (!ea || !ea.flowId) return '请选择结束后进入的对话流';
  return '';
}
/* 结束会话后只能进入一个对话流；fn：回调前缀，如 "onEnd(-1,"，调用形式 fn 'flowId', value) */
function endActionHtml(ea, fn, flows) {
  ea = ea || newEndAction();
  return `<select class="select" onchange="${fn}'flowId',this.value)"><option value="">选择对话流</option>${flows.map(f => optionHtml(f.id, f.name, ea.flowId)).join('')}</select>`;
}
function setEndField(ea, k, v) { ea[k] = v; }

function builtinEventLabel(v) {
  return BUILTIN_EVENTS.find(e => e.value === v)?.label || v || '-';
}

function tagLabel(t) {
  for (const p of PROTOS_TAGS) {
    const child = (p.children || []).find(c => c.id === t);
    if (child) return child.name;
  }
  return t;
}

function formatTags(tags) {
  if (!tags || !tags.length) return '-';
  return tags.map(tagLabel).join(' / ');
}

function protosParentById(id) {
  return PROTOS_TAGS.find(p => p.id === id);
}

function protosChildIds(parentIds) {
  const set = new Set();
  (parentIds || []).forEach(pid => {
    const p = protosParentById(pid);
    (p?.children || []).forEach(c => set.add(c.id));
  });
  return [...set];
}

function strategySceneIds(s) {
  if (!s) return [];
  if (Array.isArray(s.sceneIds) && s.sceneIds.length) return s.sceneIds;
  if (s.sceneId) return [s.sceneId];
  return [];
}

function productLineById(id) {
  return PRODUCT_LINES.find(p => p.id === id);
}

function defaultPlatform() {
  return 'messenger';
}

function platformBotKey(platform) {
  return PLATFORM_BOT_KEYS[platform] || '';
}

function botsByProductLine(pl) {
  return DB.bots.filter(b => !pl || b.productLineId === pl);
}

function botsByScope(pl, platform) {
  const key = platformBotKey(platform);
  return botsByProductLine(pl).filter(b => !key || (b.platforms || []).includes(key));
}

function defaultProductLine() {
  return PRODUCT_LINES[1]?.id || PRODUCT_LINES[0].id;
}

function defaultBot(pl, platform) {
  return botsByScope(pl, platform || defaultPlatform())[0]?.id || '';
}

function normalFlows() {
  return DB.flows.filter(f => f.type !== 'system');
}

function systemFlows() {
  return DB.flows.filter(f => f.type === 'system');
}

function publishedFlows(pl, botId, platform) {
  return DB.flows.filter(f =>
    f.status === 'published' &&
    f.type !== 'system' &&
    (!pl || f.productLineId === pl) &&
    (!botId || f.botId === botId) &&
    (!platform || f.platform === platform || !f.platform)
  );
}

function publishedMatchFlows(pl, botId, platform) {
  return publishedFlows(pl, botId, platform);
}

function flowById(id) {
  return DB.flows.find(f => f.id === id);
}

function menuById(id) {
  return (DB.menus || []).find(m => m.id === id);
}

function menusByScope(pl, botId, platform) {
  return (DB.menus || []).filter(m =>
    (!pl || m.productLineId === pl) &&
    (!botId || m.botId === botId) &&
    (!platform || m.platform === platform || !m.platform)
  );
}

function sceneById(id) {
  return DB.scenes.find(s => s.id === id);
}

function scenesByScope(pl, botId, platform) {
  return DB.scenes.filter(s =>
    (!pl || s.productLineId === pl) &&
    (!botId || s.botId === botId) &&
    (!platform || s.platform === platform || !s.platform)
  );
}

function strategyById(id) {
  return DB.strategies.find(s => s.id === id);
}

function pageById(flow, pageId) {
  return (flow?.pages || []).find(p => p.id === pageId);
}

function sceneRefCount(sceneId) {
  return DB.strategies.filter(s => strategySceneIds(s).includes(sceneId)).length;
}

function flowRefCount(flowId) {
  return DB.strategies.filter(s => s.flowId === flowId).length;
}

function menuButtonCount(menuId) {
  return (menuById(menuId)?.buttons || []).length;
}

function productLineOptions(selected) {
  return PRODUCT_LINES.map(p => optionHtml(p.id, p.name, selected)).join('');
}

/* 产品线 → 平台 → Bot 联动：平台只列出该产品线下有 Bot 的平台 */
function platformsByPl(pl) {
  return PLATFORMS.filter(p => !pl || botsByScope(pl, p.id).length);
}
function pickPlatform(pl, cur, allowEmpty) {
  const ids = platformsByPl(pl).map(p => p.id);
  return ids.includes(cur) ? cur : (allowEmpty ? '' : (ids[0] || ''));
}
function platformOptions(selected, pl) {
  return platformsByPl(pl).map(p => optionHtml(p.id, p.name, selected)).join('');
}

function botOptions(pl, selected, platform) {
  return botsByScope(pl, platform || defaultPlatform()).map(b => optionHtml(b.id, b.botName, selected)).join('');
}

function sceneOptions(pl, botId, selected, platform) {
  return scenesByScope(pl, botId, platform).map(s => optionHtml(s.id, `${s.name} (${s.id})`, selected)).join('');
}

function sceneCodeOptions(pl, botId, selected, platform) {
  return scenesByScope(pl, botId, platform).map(s => optionHtml(s.id, s.id, selected)).join('');
}

function sceneNameOptions(pl, botId, selected, platform) {
  return scenesByScope(pl, botId, platform).map(s => optionHtml(s.id, s.name, selected)).join('');
}

function flowIdOptions(pl, botId, selected, platform) {
  return normalFlows()
    .filter(f => (!pl || f.productLineId === pl) && (!botId || f.botId === botId) && (!platform || f.platform === platform || !f.platform))
    .map(f => optionHtml(f.id, f.id, selected)).join('');
}

function flowNameOptions(pl, botId, selected, platform) {
  return normalFlows()
    .filter(f => (!pl || f.productLineId === pl) && (!botId || f.botId === botId) && (!platform || f.platform === platform || !f.platform))
    .map(f => optionHtml(f.id, f.name, selected)).join('');
}

function publishedFlowOptions(pl, botId, selected, platform) {
  return publishedFlows(pl, botId, platform).map(f => optionHtml(f.id, `${f.name} (${f.id})`, selected)).join('');
}

function publishedMatchFlowOptions(pl, botId, selected, platform) {
  return publishedMatchFlows(pl, botId, platform).map(f => optionHtml(f.id, `${f.name} (${f.id})`, selected)).join('');
}

function menuOptions(pl, botId, selected, platform) {
  return menusByScope(pl, botId, platform).map(m => optionHtml(m.id, `${m.name} (${m.id})`, selected)).join('');
}

/* Messenger Bot 配置（PRD 6.3）：底部菜单 + 键盘与文字处理，按 产品线+Bot；无草稿，已发布配置存 DB.msCfgsPub */
function msCfgKey(pl, botId) { return `${pl}::${botId}`; }
function defaultMsCfg() {
  return {
    composerShown: true,
    boundToSupport: false,
    promptText: '您好，需要为您转接人工客服吗？点击下方按钮即可转接。',
    qrTitle: '转人工客服',
    endText: '结束会话',
    supportTimeout: 20,
    endAction: { type: 'Flow', flowId: 'flow_ms_vip' },
    rebindPrompt: REBIND_DEFAULT_PROMPT,
    rebindImage: '',
    items: [
      { id: 'mi_1', title: '首页', action: 'Page', flowId: 'flow_ms_vip', pageId: 'ms_home', eventType: '', url: '', endAction: null },
      { id: 'mi_2', title: '联系客服', action: 'Event', flowId: '', pageId: '', eventType: 'Support', url: '', endAction: null },
      { id: 'mi_3', title: '我的账户', action: 'Url', flowId: '', pageId: '', eventType: '', url: 'https://bp.com/account', endAction: null }
    ]
  };
}
/* 无草稿：编辑内容只在页面内存中，发布后才生效；对话流预览等读取已发布配置，未发布过则用默认 */
function getMsCfg(pl, botId) {
  const pub = getMsCfgPub(pl, botId);
  if (pub) { const c = Object.assign(defaultMsCfg(), clone(pub)); delete c.publishedAt; return c; }
  return defaultMsCfg();
}
function getMsCfgPub(pl, botId) {
  return (DB.msCfgsPub || {})[msCfgKey(pl, botId)] || null;
}
function publishMsCfg(pl, botId, cfg) {
  if (!DB.msCfgsPub) DB.msCfgsPub = {};
  DB.msCfgsPub[msCfgKey(pl, botId)] = Object.assign(clone(cfg), { publishedAt: nowTs() });
  saveStore();
}


/* IM Bot 配置 · WhatsApp（WA PRD 6.4）：菜单 / 关键词 / 文案 / 客服 / 分享手机号；无草稿，已发布配置存 DB.waCfgsPub，发布后立即生效 */
function defaultWaCfg() {
  return {
    menuBody: 'Please choose an option:',
    items: [],
    menuBtn: 'Menu',
    keywords: ['menu'],
    listBtn: 'Options',
    boundToSupport: false,
    askMsg: 'Do you need help from our support team? Tap the button below.',
    transferBtn: 'Chat with Agent',
    joinMsg: "You're now connected to our support team.",
    endBtn: 'End Chat',
    supportTimeout: 20,
    endFlowId: '',
    rebindPrompt: REBIND_DEFAULT_PROMPT,
    rebindImage: ''
  };
}
function getWaCfgPub(pl, botId) { return (DB.waCfgsPub || {})[msCfgKey(pl, botId)] || null; }
function getWaCfg(pl, botId) {
  const pub = getWaCfgPub(pl, botId);
  const c = Object.assign(defaultWaCfg(), pub ? clone(pub) : {});
  delete c.publishedAt;
  return c;
}
function publishWaCfg(pl, botId, cfg) {
  if (!DB.waCfgsPub) DB.waCfgsPub = {};
  DB.waCfgsPub[msCfgKey(pl, botId)] = Object.assign(clone(cfg), { publishedAt: nowTs() });
  saveStore();
}
function waNorm(s) { return String(s || '').trim().toLowerCase(); }
/* 关键词命中集合：关键词本身 + 「/关键词」 */
function waKeywordSet(cfg) {
  const set = new Set();
  ((cfg && cfg.items && cfg.items.length) ? (cfg.keywords || []) : []).forEach(k => { set.add(waNorm(k)); set.add('/' + waNorm(k)); });
  return set;
}
function botById(id) { return (DB.bots || []).find(b => b.id === id); }
function botNameOf(id) { return botById(id)?.botName || id || '-'; }
function platformName(id) { return PLATFORMS.find(p => p.id === id)?.name || id || '-'; }
/* 来源链接（WA PRD 6.1.3） */
function waPhoneDigits(botId) { return String(botById(botId)?.waPhone || '').replace(/[^0-9]/g, ''); }
function sceneLink(platform, botId, code, name) {
  const bot = botById(botId);
  if (platform === 'messenger') {
    const base = (bot?.msUrl || '').replace(/\/+$/, '') || (bot?.msPageId ? `https://m.me/${bot.msPageId}` : 'https://m.me/{Page ID}');
    return { url: `${base}?ref=${code || '{来源code}'}`, ok: true };
  }
  if (platform === 'viber') {
    return { url: `viber://pa?chatURI=${bot?.vbUri || '{URI}'}&context=${code || '{来源code}'}`, ok: true };
  }
  if (platform === 'whatsapp') {
    const phone = waPhoneDigits(botId);
    if (!phone) return { url: '', ok: false, err: '号码获取失败，请稍后重试' };
    return { url: `https://wa.me/${phone}?text=${encodeURIComponent(name || '')}`, ok: true };
  }
  return { url: '', ok: false, err: '-' };
}
/* 列表「Bot=全部」时按 Bot 名称排序 */
function cmpBotName(a, b) { return botNameOf(a.botId).localeCompare(botNameOf(b.botId)); }

/* 列表页筛选（WA PRD 6.1.2 / 6.2.2）：平台默认空；Bot 选平台后可用，默认「全部」 */
function listPlatformOptions(selected, pl) {
  return `<option value=""${selected ? '' : ' selected'}>请选择平台</option>` + platformOptions(selected, pl);
}
function listBotOptions(pl, platform, selected) {
  if (!platform) return '<option value="">全部</option>';
  return `<option value="">全部</option>` + botsByScope(pl, platform).map(b => optionHtml(b.id, b.botName, selected)).join('');
}
function listEmptyRow(colspan, platform) {
  return `<tr><td colspan="${colspan}"><div class="table-empty">${platform ? '暂无数据' : '请先选择平台'}</div></td></tr>`;
}

/* IM Bot 配置 · Viber（换绑 PRD 6.2 / 6.3）：账号换绑 + 键盘与文字处理；无草稿，已发布配置存 DB.vbCfgsPub，发布后立即生效 */
function defaultVbCfg() {
  return {
    composerShown: false,
    boundToSupport: false,
    promptText: 'Do you need help from our support team? Tap the button below.',
    qrTitle: 'Chat with Agent',
    rebindPrompt: REBIND_DEFAULT_PROMPT,
    rebindImage: ''
  };
}
function getVbCfgPub(pl, botId) { return (DB.vbCfgsPub || {})[msCfgKey(pl, botId)] || null; }
function getVbCfg(pl, botId) {
  const pub = getVbCfgPub(pl, botId);
  const c = Object.assign(defaultVbCfg(), pub ? clone(pub) : {});
  delete c.publishedAt;
  return c;
}
function publishVbCfg(pl, botId, cfg) {
  if (!DB.vbCfgsPub) DB.vbCfgsPub = {};
  DB.vbCfgsPub[msCfgKey(pl, botId)] = Object.assign(clone(cfg), { publishedAt: nowTs() });
  saveStore();
}
/* 按平台取该 Bot 的换绑配置（对话流预览用，读已发布 / 默认） */
function rebindCfgOf(platform, pl, botId) {
  const c = platform === 'viber' ? getVbCfg(pl, botId) : platform === 'whatsapp' ? getWaCfg(pl, botId) : getMsCfg(pl, botId);
  return { prompt: c.rebindPrompt || '', image: c.rebindImage || '', platform };
}
