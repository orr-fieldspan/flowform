// Hats. An agent is a job, not a product: one Claude Code can plan, write and check, and one model can serve six agents. So all
// agents are the same robot, and the hat says what each of them does. What runs it is a small coin on its shoulder.
const { mix, ramp, apart, n1, diamond } = require('./solid.js'), { IC, glyph } = require('./icons.js'), { cue } = require('./tongue.js');

// job: [colour, words that call for it, as the beginnings of words]. A job is named after its icon, which stands on the front
// of a cap. The first five wear what everybody knows them by.
const JOBS = {
  captain: ['#22327d', 'conduct|orchestrat|coordinat|dispatch|manag|direct|supervis|lead(?:er)?$'],
  helmet: ['#ffb81c', 'build|cod(?:e|es|er|ing)\\b|develop|engineer|program|deploy|implement|fix|repair|debug|refactor|construct|assembl'],
  headset: ['#0891b2', 'support|help|reception|answer|call|phone|concierge|hotline|greet|front desk|faq'],
  scholar: ['#ffb81c', 'train|teach|tutor|coach|educat|onboard'],
  beret: ['#b8233a', 'design|illustrat|paint|draw|artist|creative|brand|image|photo|picture|video'],
  check: ['#0b7f86', 'check|review|verif|validat|audit|judg|test(?:s|er|ing)?\\b|qa\\b|quality|proof|approv|complian|inspect|scor|grad(?:e|es|er|ing)\\b|critic|control|confirm|compar|evaluat|assess'],
  pen: ['#db3a8c', 'writ|draft|copy|edit|author|compos|summar|blog|script|report|caption|note|minute|document'],
  search: ['#cc7a00', 'search|research|find|look|scout|discover|investigat|enrich|explor|brows|crawl|scrap|sourc|hunt'],
  calendar: ['#6b8e10', 'plan|schedul|calendar|book(?:s|er|ing)?\\b|appointment|roster|rota\\b|agenda|diary|meeting'],
  globe: ['#8b3fd9', 'translat|locali[sz]|interpret|language|dub'],
  mail: ['#1a7fd6', 'mail|e-?mail|inbox|letter|newsletter|send|post(?:s|er|ing)?\\b'],
  calc: ['#8a4b1f', 'bookkeep|account|invoic|bill|tax|reconcil|calculat|payroll|number|pric|quot|estimat|count(?:s|er|ing)?\\b|budget|financ|expens|ledger|cost'],
  shield: ['#3b4256', 'guard|secur|fraud|moderat|polic|safe|protect|permission|risk|privacy|legal'],
  funnel: ['#8a2f6b', 'sort|triag|rout|classif|categor|priorit|match|assign|filter|pick|select|rank|dedup|label|tag'],
  book: ['#6b8e10', 'read|extract|pars|scan|ocr\\b|transcri|captur|intake|digest|understand|librar|knowledge'],
  chart: ['#8a2f6b', 'analy|forecast|metric|chart|insight|trend|measur|predict|statist|optimi[sz]'],
  eye: ['#3b4256', 'monitor|watch|track|observ|detect|spot|inspect'],
  bell: ['#cc7a00', 'remind|alert|notif|follow|chas|nudg|escalat'],
  chat: ['#0891b2', 'chat|repl(?:y|ies)|messag|convers|whatsapp|sms\\b|talk|interview'],
  mic: ['#db3a8c', 'voice|audio|sound|music|speech|speak|narrat|sing|podcast|mix'],
  table: ['#0891b2', 'data|table|spreadsheet|import|export|sync|enter|entr|fill|updat|record|crm\\b|log(?:s|ger|ging)?\\b|clean'],
  coin: ['#0b7f86', 'pay|refund|collect|charg|money|purchas'],
  cart: ['#8b3fd9', 'order|buy|procur|stock|inventor|shop|sell|sale|lead|outreach|prospect|market'],
  truck: ['#8a4b1f', 'deliver|ship|courier|pack|logistic'],
  tool: ['#3b4256', 'maintain|operat|tidy|fit(?:s|ter|ting)?\\b|adjust|tun(?:e|es|er|ing)\\b|install|configur|migrat|ops\\b|infra|set ?up'],
  user: ['#8a2f6b', 'hr\\b|recruit|hir(?:e|es|ing)\\b|candidate|people|screen'],
};
const CALLS = Object.entries(JOBS).map(([job, [, words]]) => [job, new RegExp(`\\b(?:${words})`, 'gi')]);
// The job that some words speak of. In a name the last word tells ("order checker"), in a task the first one ("check the order").
function jobOf(words, task) {
  const own = cue('hats', words, task); if (own || (own === null && task)) return own; // a map in another language has its own words; a name can be English there too
  let best = null, at = -1;
  for (const [job, re] of CALLS) for (const m of String(words || '').matchAll(re)) if (at < 0 || (task ? m.index < at : m.index > at)) { best = job; at = m.index; }
  return best;
}

// ---- how a job is worn: drawn on the head of the robot in pieces.js, a ball of 28 around (0, -45) that looks at you ----
const shine = (k, r, hot = r[4]) => k.radial([[0, mix(hot, '#ffffff', .35)], [.2, r[3]], [.58, r[2]], [.9, r[1]], [1, r[0]]], .5, .5, .64, .32, .2);
const WORN = {
  cap(k, r, job) {
    const crown = 'M-26.5,-58C-27.5,-77 -15.5,-87 0,-87S27.5,-77 26.5,-58C17,-52.8 -17,-52.8 -26.5,-58Z', peak = 'M-19.5,-57C-12,-54.2 12,-54.2 19.5,-57C21.5,-50 10.5,-46.8 0,-46.8S-21.5,-50 -19.5,-57Z';
    return `<path d="M-24,-55C-14,-50 14,-50 24,-55C23,-46 12,-43.6 0,-43.6S-23,-46 -24,-55Z" fill="#070a1c" fill-opacity=".3"/><path d="${crown}" fill="${shine(k, r)}"/><path d="M-1.6,-86.8C-12,-84 -18.4,-72 -18.8,-55.4M1.6,-86.8C12,-84 18.4,-72 18.8,-55.4" fill="none" stroke="${r[0]}" stroke-opacity=".28" stroke-width=".9"/><path d="M-26.5,-58C-17,-52.8 17,-52.8 26.5,-58" fill="none" stroke="${r[0]}" stroke-opacity=".5" stroke-width="1.1"/>` +
      `<path d="${peak}" fill="${k.linear([[0, r[1]], [.42, r[2]], [1, r[1]]], 0, 0, 0, 1)}" stroke="${r[0]}" stroke-opacity=".55" stroke-width=".8"/><path d="M-17,-50.4C-10,-47.9 10,-47.9 17,-50.4" fill="none" stroke="${r[4]}" stroke-opacity=".55" stroke-width=".9"/><ellipse cy="-87" rx="3.2" ry="2" fill="${r[1]}"/>${glyph(job, 0, -69.6, 17.5, '#ffffff', 2.2)}`;
  },
  helmet(k, r) {
    return `<path d="M-26,-54C-14,-49 14,-49 26,-54C24,-45.6 12,-43.4 0,-43.4S-24,-45.6 -26,-54Z" fill="#070a1c" fill-opacity=".3"/><path d="M-24.5,-58C-26,-78 -13.5,-87 0,-87S26,-78 24.5,-58C15,-54 -15,-54 -24.5,-58Z" fill="${shine(k, r, '#ffffff')}"/><path d="M-5,-55V-81.5C-5,-89.6 5,-89.6 5,-81.5V-55Z" fill="${k.linear([[0, r[3]], [.45, r[2]], [1, r[1]]])}" stroke="${r[0]}" stroke-opacity=".32" stroke-width=".7"/><path d="M-13.6,-56.4C-14.6,-68 -12.6,-77 -9.4,-81.8M13.6,-56.4C14.6,-68 12.6,-77 9.4,-81.8" fill="none" stroke="${r[0]}" stroke-opacity=".3" stroke-width="1.3" stroke-linecap="round"/>` +
      `<path d="M-31,-57.5C-31.4,-61.6 -26,-61.2 -23.6,-59.8C-14,-55.4 14,-55.4 23.6,-59.8C26,-61.2 31.4,-61.6 31,-57.5C28.4,-50 12.4,-47.4 0,-47.4S-28.4,-50 -31,-57.5Z" fill="${k.linear([[0, r[3]], [.45, r[2]], [1, r[1]]], 0, 0, 0, 1)}" stroke="${r[0]}" stroke-opacity=".45" stroke-width=".8"/>`;
  },
  headset(k, r) {
    const pad = k.linear([[0, '#6b7182'], [.5, '#33363f'], [1, '#17181d']]), cup = x => `<rect x="${x}" y="-57" width="12.5" height="22.5" rx="6.2" fill="${pad}"/><rect x="${x + 3.2}" y="-52.4" width="6" height="13.2" rx="3" fill="${k.linear([[0, r[3]], [1, r[1]]])}"/>`;
    return `<path d="M-30,-46C-31.5,-69.5 -17,-80 0,-80S31.5,-69.5 30,-46" fill="none" stroke="#1b1d26" stroke-width="5.8"/><path d="M-30.4,-49C-30,-70 -16,-81 0,-81.2C6,-81.2 12,-80 17,-77" fill="none" stroke="#8d93a5" stroke-width="1.5" stroke-linecap="round"/>${cup(-37)}${cup(24.5)}<path d="M-31,-36C-31,-24.5 -20,-20.6 -9.5,-21.6" fill="none" stroke="#1b1d26" stroke-width="2.8" stroke-linecap="round"/><rect x="-12" y="-26" width="13" height="8" rx="4" fill="${pad}"/>`;
  },
  scholar(k, r) {
    const d = ['#08090d', '#171922', '#2b2e3a', '#585d6e', '#aab0c0'];
    return `<path d="M-19,-57V-69H19V-57C13,-52.4 -13,-52.4 -19,-57Z" fill="${k.linear([[0, d[3]], [.4, d[2]], [1, d[0]]])}"/>${k.solid(diamond(37, 3), 0, -68, 3.4, d, { hi: .72, lo: .54 })}<ellipse cy="-71.6" rx="3" ry="1.8" fill="${r[2]}"/><path d="M0,-71.6L25,-67.4V-55" fill="none" stroke="${r[2]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M22.8,-56h4.4l1,8.5h-6.4z" fill="${r[2]}"/>`;
  },
  captain(k, r) {
    return `<path d="M-22,-54C-14,-50 14,-50 22,-54C22,-45.6 12,-43.8 0,-43.8S-22,-45.6 -22,-54Z" fill="#070a1c" fill-opacity=".3"/><path d="M-31,-74.5C-31,-84.5 -15,-89 0,-89S31,-84.5 31,-74.5C29,-67 15,-65 0,-65S-29,-67 -31,-74.5Z" fill="${k.radial([[0, '#ffffff'], [.55, '#f0f2f9'], [1, '#b3bcd3']], .5, .5, .62, .36, .22)}"/><path d="M-24,-68C-15,-63.6 15,-63.6 24,-68V-58.6C16,-54 -16,-54 -24,-58.6Z" fill="${k.linear([[0, r[3]], [.4, r[2]], [1, r[0]]])}"/><path d="M-23.8,-60.8C-16,-56.4 16,-56.4 23.8,-60.8" fill="none" stroke="#ffc53d" stroke-width="1.7"/>` +
      `<path d="M-19.5,-57.5C-12,-54.8 12,-54.8 19.5,-57.5C21.5,-50 10.5,-47 0,-47S-21.5,-50 -19.5,-57.5Z" fill="${k.linear([[0, r[2]], [.5, r[0]], [1, '#0a0f2c']], 0, 0, 0, 1)}"/><path d="M-15.5,-51.8C-9,-49.8 6,-49.6 13,-51" fill="none" stroke="#ffffff" stroke-opacity=".4" stroke-width="1.1" stroke-linecap="round"/><circle cy="-70.4" r="6" fill="${k.radial([[0, '#fff3cc'], [.5, '#ffb81c'], [1, '#c27e05']], .5, .5, .6, .35, .3)}"/>${glyph('star4', 0, -70.4, 8, '#ffffff', 1)}`;
  },
  beret(k, r) {
    return `<path d="M-23,-57C-14,-52 14,-52 23,-57C22,-49.6 12,-47.4 0,-47.4S-22,-49.6 -23,-57Z" fill="#070a1c" fill-opacity=".26"/><path d="M-29,-64C-32,-79 -13,-88 4,-86.5C24,-85 37,-73.5 29.5,-63.5C22,-55.5 -12,-52.8 -22,-55.8C-26,-57.2 -28.3,-60 -29,-64Z" fill="${shine(k, r)}"/><path d="M-22,-55.8C-12,-52.8 22,-55.5 29.5,-63.5" fill="none" stroke="${r[0]}" stroke-opacity=".6" stroke-width="2.2" stroke-linecap="round"/><path d="M5,-86q.6,-4.5 4,-5.6" stroke="${r[1]}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  },
};
// Everybody on a map has a colour of their own, because it tells which step is whose, on the work and in the time row. The first who
// does a job has the colour of that job. Whoever would look like somebody before them gets the first of these that nobody comes near.
// Coral is left to people, and green to what is done or new.
const SPARE = ['#8b3fd9', '#1a7fd6', '#0b7f86', '#db3a8c', '#8a4b1f', '#6b8e10', '#b8233a', '#8a2f6b', '#0891b2', '#3b4256', '#cc7a00'], PEOPLE = '#f3623f', NEAR = .115;
function suit(job, taken) {
  const own = (JOBS[job] || ['#3b4256'])[0], far = c => Math.min(1, ...taken.map(t => apart(c, t))), clear = c => Math.min(far(c), apart(c, PEOPLE)); if (far(own) > NEAR) return own;
  const free = SPARE.find(c => clear(c) > NEAR); if (free) return free;
  const best = SPARE.reduce((a, b) => (clear(b) > clear(a) ? b : a)); return clear(best) > NEAR / 2 ? best : mix(SPARE[taken.length % SPARE.length], '#0a0f2c', .28);
}
const wear = (k, { job, c }) => (WORN[job] || WORN.cap)(k, ramp(c || suit(job, [])), job);
// what `icon:` may say on an agent: a job, or any icon, which then stands on a cap
const isHat = v => Object.hasOwn(JOBS, v || '') || (Object.hasOwn(IC, v || '') && !['spark', 'star4'].includes(v)); // those two only say "AI"
module.exports = { JOBS, WORN, jobOf, isHat, wear, suit };
