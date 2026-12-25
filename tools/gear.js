// What an agent works with, as small signs. A tool that is a product, or that stands on the map, has a mark of its own. Every other
// one is known by a word in its name.
const brands = require('./brands.js'), { cue } = require('./tongue.js');
// [icon, the words that call for it], the first that fits
const SIGNS = [
  ['search', 'search|look ?up'], ['browser', 'browser|web|internet|web ?sites?|web ?pages?|online'], ['mail', 'e-?mails?|mail|inbox|mailbox|outlook'],
  ['picture', 'images?|pictures?|photos?|camera|drawings?|videos?|screenshots?'], ['calendar', 'calendars?|diary|agenda|bookings?|appointments?'], ['chat', 'chats?|messages?|messenger|sms|texts?|slack|teams'],
  ['phone', 'phone|telephone|calls?|voicemail'], ['terminal', 'command|terminal|shell|bash|code|scripts?|sandbox|repo|repository|git'], ['table', 'spreadsheets?|sheets?|tables?|database|sql|crm|records?|lists?|excel'],
  ['mic', 'voice|speech|audio|microphone|sound'], ['calc', 'calculator|calculations?|maths?'], ['coin', 'payments?|bank|banking|refunds?|card|cash'], ['folder', 'files?|folders?|documents?|docs?|drive|disk|pdfs?|sharepoint|onedrive'],
  ['book', 'knowledge|handbook|manual|wiki|guides?|archive|library|help pages?|rules'], ['plug', 'api|apis|mcp|connectors?|webhooks?'], ['user', 'people|person|human|colleagues?'],
].map(([icon, w]) => [icon, new RegExp(`(?<![\\p{L}\\p{N}])(?:${w})(?![\\p{L}\\p{N}])`, 'iu')]);
// what stands on the map and has a name that says nothing
const KINDS = { store: 'table', knowledge: 'book', system: 'browser', external: 'building' };
// { icon } or the mark of a product, { d, c, id }; kind: what it is on the map
function signOf(name, kind) { const b = brands.find(name); if (b) return { d: b.d, c: b.c, id: b.id }; const own = cue('tools', name), r = !own && SIGNS.find(([, w]) => w.test(name)); return { icon: own || (r ? r[0] : KINDS[kind] || 'tool') }; }
module.exports = { signOf };
