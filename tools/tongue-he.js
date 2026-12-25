// Hebrew, read from the right: the whole picture is turned around, its words, signs and faces are not (flowform.js). What the slots stand
// for: tongue-es.js. A letter such as ל or ב in front of a slot joins the word in it, with a dash when that is no Hebrew word.
const HEB = /^[\u05d0-\u05ea\u05f4“]/, joined = (short, w) => short + (HEB.test(w) ? '' : '\u05be') + w;
// "of the requests": the ה stands at the second word of a pair such as הצעות מחיר
const of = u => { const [a, b, ...more] = u.split(' '); return b && /(ות|י)$/.test(a) ? [joined('מ', a), joined('ה', b), ...more].join(' ') : joined('מה', u); };
module.exports = {
  code: 'he', name: 'Hebrew', own: 'עברית', rtl: true,
  common: '[א-ת]+',
  point: '.', group: ',', est: 'בהערכה', to: 'עד', range: '-', hourly: 'לשעה', quotes: ['״', '״'], run: ['מקרה', 'מקרים'],
  and: (a, b) => `${a} ${joined('ו', b)}`, also: (a, b) => `${a} ${joined('ו', b)}`, of,
  // one, several, two
  units: { s: ['שנייה', '# שניות'], m: ['דקה', '# דק׳'], h: ['שעה', '# שעות', 'שעתיים'], d: ['יום אחד', '# ימים', 'יומיים'], w: ['שבוע', '# שבועות', 'שבועיים'], mo: ['חודש', '# חודשים', 'חודשיים'], y: ['שנה', '# שנים', 'שנתיים'] },
  days: 'יום\u00a0א׳ יום\u00a0ב׳ יום\u00a0ג׳ יום\u00a0ד׳ יום\u00a0ה׳ יום\u00a0ו׳ שבת', workday: 'יום עבודה',
  step: 'שלב #',
  rates: { about: 'כ[-\u05be]|בערך|סביב|בסביבות', day: 'ביום|ליום|כל יום', week: 'בשבוע|לשבוע|כל שבוע', month: 'בחודש|לחודש|כל חודש', quarter: 'ברבעון|לרבעון|כל רבעון', year: 'בשנה|לשנה|כל שנה' },
  // the beginnings of words that give an agent its hat, a tool its sign and a start its mark; a short word such as ה or ל can stand before them
  hats: { captain: 'מתאמ|מתאם|מנהל|ניהול|מנצח|מרכז|מפקח', helmet: 'בונה|בניי|מפתח|פיתוח|תיקון|מתקן|לתקן|תכנות|מתכנת|הנדס',
    headset: 'שירות|תמיכ|קבלת קהל|קבלת פונ|מענה|לענות|עונה|מוקד|טלפונ', scholar: 'הדרכ|מדריך|מורה|ללמד|אימון|מאמן|הכשר',
    beret: 'עיצוב|מעצב|לעצב|איור|מאייר|תמונ|צילומ|צלם|וידאו|ציור', check: 'בדיק|בודק|לבדוק|מבקר|ביקורת|אימות|מאמת|לאמת|אישור|מאשר|לאשר|הגה|השווא|משווה|להשוות|איכות',
    pen: 'כתיב|כותב|לכתוב|טיוט|ניסוח|מנסח|לנסח|עריכ|עורך|לערוך|סיכומ|סיכום|מסכם|לסכם|דוח|דו״ח|פרוטוקול|תיעוד|מסמכ',
    search: 'חיפוש|מחפש|לחפש|איתור|מאתר|לאתר|מחקר|חוקר|לחקור|בירור', calendar: 'יומן|פגיש|תזמון|מתזמן|לתזמן|תכנון|מתכנן|לתכנן|תורים|תיאום|לתאם|סידור|שיבוץ|משבץ|לשבץ',
    globe: 'תרגום|מתרגמ|מתרגם|לתרגם|דיבוב|שפות', mail: 'מייל|דוא״ל|דואל|מכתב|שליח|שולח|לשלוח|ניוזלטר|דיוור',
    calc: 'חשבו|חישוב|לחשב|תמחור|מתמחר|לתמחר|הצעת מחיר|הצעות מחיר|מחיר|מיסים|שכר|התאמת בנק|עלות|עלויות|אומדן|תקציב',
    shield: 'אבטח|הגנ|הונא|סיכונ|פרטיות|משפט|שומר|בטיחות',
    funnel: 'מיון|ממיין|למיין|סיווג|מסווג|לסווג|תיעדוף|מתעדף|סינון|מסנן|לסנן|ניתוב|מנתב|לנתב|בחיר|בוחר|לבחור|חלוק|מחלק|לחלק|תיוג|שיוך',
    book: 'קורא|קריא|לקרוא|חילוץ|מחלץ|לחלץ|תמלול|מתמלל|לתמלל|סריק|סורק|לסרוק|קליט|קולט|לקלוט|ידע', chart: 'ניתוח|מנתח|לנתח|תחזי|חיזוי|מדיד|מודד|למדוד|סטטיסט|מגמ|ייעול',
    eye: 'ניטור|מנטר|לנטר|מעקב|עוקב|לעקוב|זיהוי|מזהה|לזהות|השגח', bell: 'תזכור|מזכיר|להזכיר|התרא|מתריע|להתריע|נודניק|רודף',
    chat: 'צ׳אט|צ\'אט|הודע|שיח|תשוב|משיב|להשיב|וואטסאפ|ווטסאפ|ראיון', mic: 'אודיו|מוזיק|קריינ|הקלט|פודקאסט|מיקס',
    table: 'נתונ|טבל|גיליון|אקסל|ייבוא|ייצוא|סנכרון|מסנכרן|לסנכרן|הזנ|מזין|להזין|עדכון|מעדכן|לעדכן|רישום|רושם|לרשום|מילוי|ממלא|למלא|crm',
    coin: 'תשלומ|תשלום|גבי|גובה|לגבות|החזר|זיכוי|כסף', cart: 'הזמנ|מזמין|להזמין|רכש|רכיש|לקנות|מלאי|חנות|מכיר|מוכר|למכור|שיווק|לידים',
    truck: 'משלוח|הובל|אספק|חביל|לוגיסט|להוביל', tool: 'תחזוק|התקנ|מתקין|להתקין|הגדר|כיוונ|תפעול', user: 'גיוס|מגייס|לגייס|מועמד|משאבי אנוש' },
  tools: { search: 'חיפוש', browser: 'דפדפן|אינטרנט|אתר|web', mail: 'מייל|דוא״ל|דואל|תיבת דואר|תיבת הדואר', picture: 'תמונ|צילומ|מצלמ|וידאו|שרטוט',
    calendar: 'יומן|לוח|תורים|פגישות', chat: 'צ׳אט|צ\'אט|הודעות|וואטסאפ|ווטסאפ|sms', phone: 'טלפון|שיחות|שיחה|תא קולי', terminal: 'קוד|טרמינל|סקריפט',
    table: 'גיליון|טבל|מסד|נתונים|רשימ|crm|אקסל', mic: 'קול|אודיו|מיקרופון', calc: 'מחשבון|חישוב', coin: 'תשלום|תשלומים|בנק|אשראי|קופה',
    folder: 'קבצ|קובץ|תיקי|מסמכ|מסמך|ארכיון|דרייב|pdf', book: 'ידע|מדריך|נוהל|נהלים|כללים|ויקי', plug: 'api|ממשק|חיבור', user: 'אנשים|עמית|אדם' },
  starts: { mail: 'מייל|דוא״ל|דואל|מכתב|דואר', phone: 'טלפון|מתקשר|שיחת|שיחה|מצלצל', chat: 'צ׳אט|צ\'אט|הודע|וואטסאפ|ווטסאפ|sms',
    clock: 'כל (?:יום|שבוע|חודש|בוקר|ערב|שנה|רבעון)|יומי|שבועי|חודשי|סוף (?:ה)?(?:יום|שבוע|חודש|שנה)|מועד|בשעה', form: 'טופס|אתר|אינטרנט|אונליין|פורטל|אפליקציה|חנות' },
  // how a comment on the map begins that asks the client something, or that the client should read: "# ask: ..." and "# note: ..."
  marks: { ask: 'שאלה|שאלות|לשאול|לברר', note: 'הערה|הערות' },
  // what a client says, or the author asks already, that changes what the kit asks for
  says: {
    call: 'שיח[הת]|פגיש[הת]|ראיון|ביקור|טלפון', uncounted: '(?:אף אחד|אף פעם|לא).{0,20}(?:יודע|סופר|ספר|רושמ|רשמ|רשום)', atonce: 'מיד|מייד|בו במקום|אותה (?:שיחה|פגישה|שעה)|אותו (?:יום|רגע)|תוך כדי',
    settings: 'הנחיות|הוראות|פרומפט|הגדרות|(?:לפתוח|גישה|להשתמש).{0,40}(?:אינטרנט|מייל|קבצים|נתונים)', many: 'כמה (?!זמן|עבודה)|איזה (?:חלק|אחוז)|מתוך|מכל', lies: 'כמה זמן|מתי', long: 'כמה (?:זמן|עבודה)',
    secret: 'בינינו(?= *(?:[,.:;!]|$))|(?:שיישאר|יישאר|נשאר|שזה) בינינו|בסוד|סודי|לא לפרסום|לא לציטוט|אל ת(?:גיד|גידי|גידו|ספר|ספרי|ספרו|כתוב|כתבי|כתבו|רשום|רשמי|רשמו|זכיר|זכירי|זכירו)(?![\\p{L}])|שלא ייצא מכאן',
  },
  words: {
    // who and what is on a map
    'Person': 'אדם', 'Role': 'תפקיד', 'AI agent': 'סוכן AI', 'AI model': 'מודל AI', 'AI supervisor': 'מפקח AI', 'Software': 'תוכנה', 'Outside software': 'תוכנה חיצונית', 'Data store': 'נתונים',
    'Knowledge': 'ידע', 'Outside party': 'גורם חיצוני', 'Work item': 'פריט עבודה', 'Limited capacity': 'קיבולת מוגבלת', 'Queue': 'תור', 'Pool': 'מאגר', 'Step': 'שלב', 'Decision': 'החלטה', 'End': 'סיום',
    'Starts here': 'מתחיל כאן', 'Done': 'הושלם', 'Dropped': 'הולך לאיבוד', 'Not finished here': 'לא מסתיים כאן', 'Automatic check': 'בדיקה אוטומטית', 'Checked by AI': 'נבדק ע״י AI', 'Human sign-off': 'אישור אנושי',
    'By hand, no API': 'ידני, בלי API', 'Fixed rules, no AI': 'כללים קבועים, בלי AI', 'Also involved': 'משתתפים גם', 'New': 'חדש', 'Changed': 'השתנה', 'Gone': 'ירד', 'Risk': 'סיכון',
    // what is written on them
    'step {no}': 'שלב {no}', 'steps {nos}': 'שלבים {nos}', '{n} steps': '{n} שלבים', 'runs step {no}': 'מנהל את שלב {no}', 'runs steps {nos}': 'מנהל את שלבים {nos}', 'runs {n} steps': 'מנהל {n} שלבים', 'runs the steps on this stage': 'מנהל את השלבים שעל הבמה',
    'goes to steps {nos} at the same time': 'ממשיך במקביל לשלבים {nos}', 'goes to {n} steps at the same time': 'ממשיך במקביל ל{n} שלבים', 'waits for steps {nos}': 'מחכה לשלבים {nos}', 'waits for {n} steps': 'מחכה ל{n} שלבים', 'waits for {s}': 'מחכה ל{s}',
    '{who}, by {w}': '{who}, ב{w}', '{n} people': '{n} אנשים', '{n} of {n2} in use': '{n} מתוך {n2} בשימוש', 'Goal: {w}': 'מטרה: {w}', 'decided by {w}': 'מי מחליט: {w}', 'was {x}': 'קודם {x}', 'was “{w}”': 'קודם “{w}”', 'was "{w}"': 'קודם “{w}”',
    '{t} work': 'עבודה {t}', 'work time unknown': 'זמן עבודה לא ידוע', '{n} × work time unknown': '{n} × זמן עבודה לא ידוע', '{n} × {t} work': 'עבודה {n} × {t}', '{n} times {t}': '{n} פעמים {t}', '{n} times': '{n} פעמים', '{n} at once': '{n} במקביל', 'all at once': 'הכול בבת אחת', 'for {n} together': 'ל{n} יחד',
    'costs {m}': 'עלות {m}', 'costs {m} each time': 'עלות {m} בכל פעם', '{m} each time': '{m} בכל פעם', 'cost unknown': 'עלות לא ידועה', 'unknown': 'לא ידוע', 'waits {t}': 'המתנה {t}', 'waits until {days}': 'המתנה עד {days}', 'wait unknown': 'המתנה לא ידועה',
    'no longer waits {t}': 'אין עוד המתנה של {t}', 'no longer waits until {days}': 'אין עוד המתנה עד {days}', 'no longer waits': 'אין עוד המתנה', 'until {days}': 'עד {days}', 'login of {w}': 'בהרשאה של {w}', 'human sign-off is gone': 'האישור האנושי ירד', 'limit gone: “{w}”': 'הגבלה שירדה: “{w}”', 'uses the login of {w}': 'משתמש בהרשאה של {w}',
    // the same of several steps
    'use the login of {w}': 'משתמשים בהרשאה של {w}', 'no longer use the login of {w}': 'כבר לא משתמשים בהרשאה של {w}', 'wait {t}': 'המתנה {t}', 'wait until {days}': 'המתנה עד {days}', 'no longer wait {t}': 'אין עוד המתנה של {t}',
    'no longer wait until {days}': 'אין עוד המתנה עד {days}', 'cost {m}': 'עלות {m}', 'cost {m} each time': 'עלות {m} בכל פעם',
    // on the road and beside the lines
    'one {one}': '{one}', 'by {w}': 'ב{w}', 'by {who}': 'ע״י {who}', 'both at the same time': 'שניהם במקביל', 'all {n} at the same time': 'כל ה{n} במקביל', 'waits for both': 'מחכה לשניהם', 'waits for all {n}': 'מחכה לכל ה{n}', 'share unknown': 'חלק לא ידוע', 'how often is unknown': 'לא ידוע באיזו תדירות',
    '{p} redone': '{p} נעשה שוב', 'done again': 'נעשה שוב', 'each round': 'כל סבב', 'at most once': 'פעם אחת לכל היותר', 'at most twice': 'פעמיים לכל היותר', 'at most {n} times': '{n} פעמים לכל היותר', 'led to {s}': 'הוביל ל{s}', 'led to {w}': 'הוביל ל{w}', 'led to {s} before': 'הוביל קודם ל{s}', 'led to {w} before': 'הוביל קודם ל{w}',
    'the way of the work': 'הדרך של העבודה', 'sent back, done again': 'חוזר ונעשה שוב', 'asks for help or uses a tool': 'מבקש עזרה או משתמש בכלי', 'reads': 'קורא מתוך', 'writes down': 'רושם', 'writes': 'רושם', 'checks': 'בודק',
    'read by': 'נקרא ע״י', 'writes to': 'רושם בתוך', 'written by': 'נרשם ע״י', 'uses': 'מפעיל את', 'used by': 'מופעל ע״י', 'asks': 'שואל את', 'asked by': 'נשאל ע״י', 'checked by': 'נבדק ע״י', 'pays': 'מעביר תשלום אל', 'paid by': 'משולם ע״י', 'runs': 'מנהל את', 'run by': 'מנוהל ע״י', 'assigns': 'מקצה עבודה אל', 'assigned by': 'מקבל עבודה מאת',
    'escalates to': 'מעלה את הטיפול אל', 'steps in for': 'נכנס במקום', 'starts': 'מתחיל את', 'started by': 'מתחיל בעקבות', 'hands to': 'מעביר אל', 'gets it from': 'מקבל מאת', 'back to': 'חוזר אל', 'on to': 'ממשיך אל', 'sends back to': 'מחזיר אל',
    // what became of it in a change
    'new number': 'מספר חדש', 'new {k}': 'חדש: {k}', 'no more {k}': 'ירד: {k}', 'other {k}': 'השתנה: {k}', 'was {p} redone': 'קודם {p} נעשה שוב', 'waited {t}': 'קודם המתנה {t}', 'waited until {days}': 'קודם המתנה עד {days}', 'wait was unknown': 'קודם המתנה לא ידועה', 'no wait before': 'קודם בלי המתנה', 'no cost before': 'קודם בלי עלות', 'was: {x}': 'קודם: {x}',
    '{x} is gone': 'ירד: {x}', '{x} is new': 'חדש: {x}', 'now {x}, was {x2}': 'עכשיו {x}, קודם {x2}', 'now on {w}': 'עכשיו על {w}', 'now on {w}, was {w2}': 'עכשיו על {w}, קודם על {w2}', 'no longer on {w}': 'כבר לא על {w}', 'now with {w}': 'עכשיו עם {w}', 'now with {w}, was {w2}': 'עכשיו עם {w}, קודם עם {w2}',
    'no longer with {w}': 'כבר לא עם {w}', 'now in {w}': 'עכשיו ב{w}', 'now in {w}, was {w2}': 'עכשיו ב{w}, קודם ב{w2}', 'no longer in {w}': 'כבר לא ב{w}', 'no longer uses the login of {w}': 'כבר לא משתמש בהרשאה של {w}', 'now “{w}”': 'עכשיו “{w}”', 'no longer “{w}”': 'כבר לא “{w}”',
    'new goal “{w}”': 'מטרה חדשה “{w}”', 'no goal any more': 'כבר בלי מטרה', 'a map inside is new': 'חדש: מפה בפנים', 'no map inside any more': 'אין יותר מפה בפנים', 'another map inside': 'מפה אחרת בפנים', 'no {k} any more': 'ירד: {k}', '{x} now {x2}': '{x}: עכשיו {x2}', '{x} now {x2}, was {x3}': '{x}: עכשיו {x2}, קודם {x3}',
    'and {n} more changes': 'ועוד {n} שינויים', 'without a time': 'בלי זמן', 'done once': 'פעם אחת', 'one person': 'אדם אחד', 'one at a time': 'אחד בכל פעם', 'none': 'כלום', 'nobody': 'אף אחד',
    'work': 'עבודה', 'waiting': 'המתנה', 'share': 'חלק', 'note': 'הערה', 'people': 'אנשים', 'map inside': 'מפה בפנים', 'login': 'הרשאה', 'API': 'API', 'way of deciding': 'דרך ההחלטה', 'kind of step': 'סוג השלב', 'ending': 'סיום', 'in use': 'בשימוש', 'conductor': 'מי מנהל', 'goes through': 'עובר דרך', 'milestone': 'אבן דרך',
    'goal': 'מטרה', 'instructions': 'הנחיות', 'way of working': 'דרך העבודה', 'tools': 'כלים', 'sent back': 'חוזר אחורה', 'done by': 'מי מבצע', 'runs in': 'היכן פועל', 'times': 'מספר פעמים', 'at once': 'במקביל', 'people together': 'אנשים יחד', 'done together': 'כמה יחד', 'most rounds': 'מספר סבבים מרבי', 'limit': 'הגבלה', 'cost': 'עלות', 'income': 'הכנסה', 'source': 'מקור', 'data': 'נתונים', 'region': 'אזור', 'review': 'בדיקה', 'channel': 'ערוץ', 'kind': 'סוג', 'form': 'צורה', 'capacity': 'קיבולת',
    'deterministic': 'לפי כללים קבועים', 'reasoning': 'בשיקול דעת', 'human': 'אדם', 'live': 'בשימוש', 'partial': 'חלקי', 'experiment': 'בניסוי', 'absent': 'לא נעשה', 'done': 'הושלם', 'dropped': 'הולך לאיבוד', 'aside': 'בצד', 'true': 'כן', 'system': 'תוכנה',
    'personal': 'נתונים אישיים', 'health': 'מידע רפואי', 'payment': 'פרטי תשלום', 'secret': 'סודי',
    'read only': 'קריאה בלבד', 'read and write': 'קריאה וכתיבה', 'drafts only': 'טיוטות בלבד',
    'can use {list}': 'יכול להשתמש ב{list}', 'can now use {list}': 'יכול עכשיו להשתמש ב{list}', 'can no longer use {list}': 'כבר לא יכול להשתמש ב{list}', 'what it can use is not said any more': 'כבר לא כתוב במה הוא משתמש', 'works only with what it gets': 'עובד רק עם מה שהוא מקבל', 'nobody knows what it can use': 'אף אחד לא יודע במה הוא משתמש', '{w}: {x} → {x2}': '{w}: {x} ← {x2}', 'everything': 'הכול',
    'how it is done is not said any more': 'כבר לא כתוב איך זה נעשה', 'asks: {w}': 'שואל: {w}', 'asks: {w} and {n} more': 'שואל: {w} ועוד {n}', 'goes through: {w}': 'עובר על: {w}', 'goes through: {w} and {n} more': 'עובר על: {w} ועוד {n}', 'now also: {w}': 'עכשיו גם: {w}', 'now also asks: {w}': 'עכשיו שואל גם: {w}', 'no longer: {w}': 'כבר לא: {w}', 'no longer asks: {w}': 'כבר לא שואל: {w}', 'goes through it in another order': 'עובר על זה בסדר אחר',
    'follows {x}': 'פועל לפי {x}', 'no longer follows {x}': 'כבר לא פועל לפי {x}', 'follows {x}, not {x2}': 'פועל לפי {x}, לא לפי {x2}', 'the skill {list}': 'הסקיל {list}', 'the skills {list}': 'הסקילים {list}', 'the instructions {list}': 'ההנחיות {list}',
    // the numbers on top
    'What changes': 'מה משתנה', 'As it works today': 'כך זה עובד היום', 'Proposed': 'ההצעה', 'Process map': 'מפת תהליך', 'for {p} of {units}': 'ב{p} {of}', '{p} of {units}': '{p} {of}', 'from start to finish': 'מההתחלה ועד הסוף', 'one step has no time yet': 'שלב אחד עדיין בלי זמן', '{n} steps have no time yet': '{n} שלבים עדיין בלי זמן', 'one wait is unknown': 'המתנה אחת לא ידועה', '{n} waits are unknown': '{n} המתנות לא ידועות', 'estimated': 'הערכה', 'until {w}': 'עד {w}',
    'on average, waiting included': 'בממוצע, כולל המתנה', 'of work in all, some of it side by side': 'עבודה בסך הכול, חלקה במקביל', 'of that is work': 'מתוכם עבודה', "of that is people's work": 'מתוכם עבודה של אנשים', "of your people's work a month": 'עבודה של הצוות בחודש', 'cost per {one}': 'עלות ל{one}', 'average cost per {one}': 'עלות ממוצעת ל{one}', 'income per {one}': 'הכנסה ל{one}', 'average income per {one}': 'הכנסה ממוצעת ל{one}', 'end as “{w}”': 'מסתיימים ב“{w}”', 'dropped, never finished': 'הולכים לאיבוד בלי להסתיים',
    'under {p}': 'פחות מ{p}', 'over {p}': 'יותר מ{p}', 'up to {p}': 'עד {p}', 'about {p}': 'בערך {p}',
    // the list of what a change does
    'by {who}, a new agent': 'ע״י {who}, סוכן חדש', 'now by {who}, was {x}': 'עכשיו ע״י {who}, קודם {x}', 'now by {who}, a new agent, was {x}': 'עכשיו ע״י {who}, סוכן חדש, קודם {x}', '{x}, was {x2}': '{x}, קודם {x2}', 'limits now “{w}”': 'הגבלות עכשיו: “{w}”', 'limits now “{w}”, were “{w2}”': 'הגבלות עכשיו: “{w}”, קודם “{w2}”',
    'the way from {s} to {s2}': 'הדרך מ{s} ל{s2}', 'the way back from {s} to {s2}': 'הדרך חזרה מ{s} ל{s2}', 'a way from {s} to {s2}': 'דרך מ{s} ל{s2}', 'a way back from {s} to {s2}': 'דרך חזרה מ{s} ל{s2}', 'the way from {s}': 'הדרך מ{s}', 'the second round of {s}': 'הסבב השני של {s}', 'a second round of {s}': 'סבב שני של {s}', '“{w}” to “{w2}”': '“{w}” אל “{w2}”', 'now leads to {s}, before to {s2}': 'מוביל עכשיו ל{s}, קודם ל{s2}',
    '“{w}” now leads to {s}': '“{w}” מוביל עכשיו ל{s}', '“{w}” now leads back to {s}': '“{w}” מחזיר עכשיו ל{s}', '“{w}” no longer leads to {s}': '“{w}” כבר לא מוביל ל{s}', '“{w}” no longer leads back to {s}': '“{w}” כבר לא מחזיר ל{s}', '{s} now reads {s2}': '{s} קורא עכשיו את {s2}', '{s} now writes to {s2}': '{s} רושם עכשיו ב{s2}', '{s} no longer reads {s2}': '{s} כבר לא קורא את {s2}', '{s} no longer writes to {s2}': '{s} כבר לא רושם ב{s2}',
    'a question': 'שאלה', 'an end': 'סיום', 'a start': 'התחלה', 'and {n} more': 'ועוד {n}', 'and {n} more, marked on the map': 'ועוד {n}, מסומנים במפה',
    // how to read the picture
    'the work: each step fills in a line': 'העבודה: כל שלב ממלא שורה', 'green when it is new': 'ירוקה כשהיא חדשה', 'blue when it changed': 'כחולה כשהיא השתנתה', 'work that waits: more cards, a longer wait': 'עבודה שמחכה: יותר דפים, המתנה ארוכה יותר', 'a share that nobody knows yet': 'חלק שעדיין לא ידוע לאף אחד', 'a split without a question: all at the same time': 'פיצול בלי שאלה: הכול במקביל', 'the wider the road, the more {units}': 'ככל שהדרך רחבה יותר, יש יותר {units}', "an agent's hat shows its job": 'הכובע של סוכן מראה מה תפקידו',
    '{w} does this job': '{w} עושה את העבודה הזו', '{w} does this job in {n} steps': '{w} עושה את העבודה הזו ב{n} שלבים', '{w} does {n} jobs': '{w} ממלא {n} תפקידים', '{w} does {n} jobs in {n2} steps': '{w} ממלא {n} תפקידים ב{n2} שלבים', '{w} is the model of this agent': '{w} הוא המודל של הסוכן הזה', '{w} is the model of {n} agents': '{w} הוא המודל של {n} סוכנים', 'what it can use': 'במה הוא יכול להשתמש', 'written instructions that it follows': 'הנחיות כתובות שלפיהן הוא פועל', 'runs on: {w}': 'רץ על: {w}', 'all of it runs on: {w}': 'הכול רץ על: {w}', 'has a map inside': 'יש מפה בפנים',
    // how each agent does its job; the short words stand in a narrow column
    'How each agent does its job': 'איך כל סוכן עושה את עבודתו', 'How each one does the job': 'איך כל אחד עושה את העבודה', 'What changes in how the job is done': 'מה משתנה בדרך שבה העבודה נעשית', 'Can use': 'משתמש', 'How': 'איך', 'Skill': 'סקיל', 'Skills': 'סקילים', 'Follows': 'לפי', 'Limits': 'הגבלות', 'no tools, only what comes in': 'בלי כלים, רק מה שנכנס', 'nobody knows yet': 'אף אחד לא יודע עדיין',
    // the time rows
    'Time for one {one}': 'הזמן לכל {one}', '{x}: no times yet': '{x}: עדיין בלי זמנים', 'Includes estimates to confirm': 'כולל הערכות לאישור', 'The change does not touch the times': 'השינוי לא נוגע בזמנים', 'from “{w}” to “{w2}”': 'מ“{w}” עד “{w2}”', 'after {t}': 'אחרי {t}', 'all of it waiting': 'כולו המתנה', '{t} of work': 'עבודה {t}', '{t} of work in all': 'עבודה {t} בסך הכול', '{t} of it work': 'מתוכם עבודה {t}', 'no time': 'בלי זמן', 'no times yet': 'עדיין בלי זמנים', 'in {p}': 'ב{p}',
    'share unknown, at most {p}': 'חלק לא ידוע, לכל היותר {p}', '{x} before, none now': 'קודם {x}, עכשיו כלום', '{x}, new': '{x}, חדש', 'Runs to the end': 'מגיע עד הסוף', 'other': 'אחר', 'Same': 'זהה', 'Before': 'לפני', 'After': 'אחרי', 'did not exist': 'לא היה קיים', 'does not happen any more': 'כבר לא קורה', '{w} after {t}': '{w} אחרי {t}', 'The most common way is shown': 'מוצגת הדרך הנפוצה ביותר', 'Another one takes {t}': 'דרך אחרת לוקחת {t}', '{n} others take {t}': '{n} אחרות לוקחות {t}',
    'hatched is waiting': 'מקווקו הוא המתנה', 'until {days} is {t} on average': 'עד {days} זה {t} בממוצע', '{n} more endings, {p} together: {w}': 'עוד {n} סיומים, יחד {p}: {w}', '{n} more ways, {p} together: {w}': 'עוד {n} דרכים, יחד {p}: {w}', 'the round arrow is what is done again, on average': 'החץ העגול הוא מה שנעשה שוב, בממוצע', 'the round arrow is what is done again, on average: {x}': 'החץ העגול הוא מה שנעשה שוב, בממוצע: {x}', '{p} go back to {s}': '{p} חוזרים ל{s}', '{p} and {p2} go back to {s}': '{p} ו{p2} חוזרים ל{s}', 'some go back to {s}': 'חלק חוזרים ל{s}', 'unknown go back to {s}': 'לא ידוע כמה חוזרים ל{s}', '{p} to {s}': '{p} ל{s}', '{p} and {p2} to {s}': '{p} ו{p2} ל{s}', 'some to {s}': 'חלק ל{s}', 'as often as it takes': 'כמה פעמים שצריך',
    'what stands below the road is done at the same time': 'מה שמתחת לדרך נעשה במקביל', 'all rows have one scale': 'לכל השורות אותו קנה מידה', 'only very short pieces are drawn wider': 'רק קטעים קצרים מאוד מצוירים רחבים יותר', 'very short pieces are drawn wider than they are': 'קטעים קצרים מאוד מצוירים רחבים משהם', 'no time yet for {list}': 'עדיין בלי זמן: {list}', 'nobody knows how long the work waits before {list}': 'אף אחד לא יודע כמה העבודה מחכה לפני {list}', 'agents without a time are left out': 'סוכנים בלי זמן לא נספרים', 'programs without a time are left out': 'תוכנות בלי זמן לא נספרות', 'agents and programs without a time are left out': 'סוכנים ותוכנות בלי זמן לא נספרים',
    'On average {t} before, {t2} after': 'בממוצע {t} לפני, {t2} אחרי', 'The main reason: {x}': 'הסיבה העיקרית: {x}', 'The main reasons: {x}': 'הסיבות העיקריות: {x}', '“{w}” is new and takes {t}': '“{w}” חדש ולוקח {t}', '“{w}” is gone, which took {t}': '“{w}” ירד, והוא לקח {t}', '{p} of {units} come to “{w}”, was {p2}': '{p} {of} ב“{w}”, קודם {p2}',
    '“{w}” no longer waits {t}': 'ב“{w}” אין עוד המתנה של {t}', '“{w}” no longer takes {t}': '“{w}” כבר לא לוקח {t}', '“{w}” now waits {t}': 'ב“{w}” יש עכשיו המתנה של {t}', '“{w}” now takes {t}': '“{w}” לוקח עכשיו {t}', '“{w}” waits {t}, was {t2}': 'ב“{w}” המתנה של {t}, קודם {t2}', '“{w}” takes {t}, was {t2}': '“{w}” לוקח {t}, קודם {t2}',
    'nothing is done again, which took {t}': 'שום דבר לא נעשה שוב, וזה לקח {t}', 'what is done again takes {t}': 'מה שנעשה שוב לוקח {t}', 'what is done again takes {t}, was {t2}': 'מה שנעשה שוב לוקח {t}, קודם {t2}', 'Source: {w}': 'מקור: {w}',
    // the picture in words, for people who hear it
    'How the work goes': 'איך העבודה מתקדמת', 'How it ends': 'איך זה נגמר', 'Besides that': 'מלבד זאת', 'Who and what takes part': 'מי ומה משתתף', 'if {w}': 'אם “{w}”', 'if so': 'אם כן', 'if not': 'אם לא', 'in {p} of cases': 'ב{p} מהמקרים', 'it goes to {w}': 'ממשיך אל {w}', 'it goes to {w} as "{w2}"': 'ממשיך אל {w} בתור “{w2}”', 'it goes back to {w}': 'חוזר אל {w}', 'once {list} are done': 'כשמסתיימים {list}', 'all at the same time': 'הכול במקביל', '{w} runs {list}': '{w} מנהל את {list}',
    '{t} of which {t2} is waiting': '{t}, מתוכם {t2} המתנה', 'run by {w}': 'רץ על {w}', 'model: {w}': 'מודל: {w}', 'can use: {x}': 'יכול להשתמש: {x}', 'nobody knows yet what else': 'עוד לא ידוע מה עוד', 'nothing': 'כלום', 'how: {w}': 'איך: {w}', 'limits: {w}': 'הגבלות: {w}',
  },
  page: {
    // around the pictures
    'Today': 'היום', 'Proposed': 'ההצעה', 'What changes': 'מה משתנה', 'Inside “{}”': 'בתוך ״{}״', 'Process map': 'מפת תהליך', 'Where this map is': 'איפה המפה הזאת נמצאת', 'Close': 'סגירה', 'Play': 'הפעלה', 'Pause': 'השהיה',
    'Open the map inside': 'לפתוח את המפה שבפנים',
    'These are still pictures. In a browser every step can be tapped, to see what it does and what it gets.': 'אלה תמונות קבועות. בדפדפן אפשר ללחוץ על כל שלב ולראות מה קורה בו ומה הוא מקבל.',
    'An interactive process map: {}. Tap anything to read what it does, what it gets and how long it takes.': 'מפת תהליך אינטראקטיבית: {}. לחצו על כל פריט כדי לקרוא מה הוא עושה, מה הוא מקבל וכמה זמן זה לוקח.',
    'Steps with a magnifier open the map inside them.': 'שלבים עם זכוכית מגדלת פותחים את המפה שבתוכם.', 'Switch between how it works today, the proposal, and what changes.': 'אפשר לעבור בין המצב היום, ההצעה ומה שמשתנה.',
    // what a tap shows
    'Done by {}': 'מי עושה: {}', 'Outside software': 'תוכנה חיצונית', 'on {}': 'על {}', 'in {}': 'בתוך {}', '{}, from {}': '{}, מ{}', '{}, which also runs {}': '{}, גם עבור {}', '{}, which also serves {}': '{}, גם עבור {}',
    '{} people': '{} אנשים', 'by hand, there is no API': 'ידנית, אין API', 'logs in as {}': 'כניסה בשם {}', 'Goal': 'מטרה', 'How it is done': 'איך זה נעשה', 'Can use': 'משתמש', 'Skill': 'סקיל',
    'Instructions': 'הנחיות', 'Limits': 'הגבלות', 'How often': 'כמה פעמים', 'Reached after': 'מגיעים אחרי', 'Comes in': 'נכנס', 'Ways out': 'לאן ממשיכים', 'Goes out': 'יוצא', 'Runs on': 'רץ על', 'Model': 'מודל',
    'Good to know': 'טוב לדעת', 'Written down': 'כתוב', 'In someone\'s head': 'בראש של מישהו', 'Lost': 'אבד', 'Outside the company': 'מחוץ לעסק', 'Learns from every case': 'לומד מכל מקרה', 'Learns sometimes': 'לומד לפעמים',
    'Does not learn': 'לא לומד', 'What it takes to know': 'מה צריך לדעת', 'Where that knowledge lives': 'איפה הידע הזה נמצא', 'How it learns': 'איך לומדים מזה', 'Where the know-how lives': 'איפה הידע נמצא',
    'step that does not learn': 'שלב שלא לומד', 'steps that do not learn': 'שלבים שלא לומדים',
    // below the pictures, and the sheet with the numbers
    'Not on the picture': 'מה שלא רואים בתמונה', 'Our estimates. Are they right?': 'ההערכות שלנו. הן נכונות?', 'What we still need to know': 'מה עוד אנחנו צריכים לדעת', 'What it should bring': 'מה זה אמור לתת',
    'est. = rests on an estimate. New numbers are targets until somebody has measured them.': 'בהערכה = מבוסס על הערכה. המספרים החדשים הם יעד עד שמישהו ימדוד אותם.',
    'The usual way is the time at the top of the picture; the average counts the slow ways too.': 'הדרך הרגילה היא הזמן שמופיע בראש התמונה; הממוצע כולל גם את הדרכים האיטיות.', 'A month = {}.': 'חודש = {}.',
    '+ = there is more to it: nobody has timed {} yet.': '+ = יש עוד זמן שלא נספר: אף אחד עוד לא מדד את {}.', 'unknown': 'לא ידוע', 'not known': 'לא ידוע', 'nobody knows': 'אף אחד לא יודע', 'under {}': 'פחות מ{}',
    '{} to {}': '{} עד {}', 'up to {}': 'עד {}', 'a month': 'בחודש', 'one {}, on average': 'ל{}, בממוצע', 'Where {} end': 'מה יוצא {of}', 'dropped': 'הולך לאיבוד', 'set aside': 'נשאר בצד',
    'Time from the start until': 'הזמן מההתחלה עד', '{}, the usual way': '{}, בדרך הרגילה', '{}, on average': '{}, בממוצע', 'Work of your own people': 'העבודה של הצוות', 'Work of others': 'העבודה של אחרים',
    'What it brings in': 'מה זה מכניס', 'What the map says it costs': 'כמה זה עולה לפי המפה',
    // what is asked, and what we guessed
    '"{}"': '״{}״', 'about {}': 'בערך {}', 'maybe {}': 'אולי {}', '{} of {}': '{} מתוך {}', 'nobody knows how long': 'אף אחד לא יודע כמה זמן', 'How many {} do you get in a normal month?': 'כמה {} יש לכם בחודש רגיל?',
    'Out of {}, how many go each way: {}?': 'מתוך {}, כמה לכל כיוון: {}?', '10 {} that get this far': '10 {} שהגיעו עד לכאן', 'how many {}': 'כמה {}',
    'Nobody counts these yet. Could someone keep a tally for two weeks?': 'את זה אף אחד עוד לא סופר. מישהו יכול לרשום את זה במשך שבועיים?',
    'Nobody counts this yet. Could someone keep a tally for two weeks: {}?': 'את זה אף אחד עוד לא סופר. מישהו יכול לרשום במשך שבועיים: {}?',
    'What can {} open by itself, such as the web, your mail or your files?': 'לאילו דברים יש ל{} גישה, למשל לאינטרנט, למייל או לקבצים שלכם?',
    'What can {} open by themselves, such as the web, your mail or your files?': 'לאילו דברים יש ל{} גישה, למשל לאינטרנט, למייל או לקבצים שלכם?', 'And may I see the instructions?': 'ואפשר לראות את ההנחיות?',
    'And may I see the instructions of {}?': 'ואפשר לראות את ההנחיות של {}?', 'What does {} look at before it is done?': 'מה {} אמור לבדוק לפני שזה מוכן?',
    'What do {} look at before they are done?': 'מה {} אמורים לבדוק לפני שזה מוכן?', 'May I see the instructions?': 'אפשר לראות את ההנחיות?', '{} (for {})': '{} (עבור {})',
    'how long does it usually take until this comes back?': 'כמה זמן עובר בדרך כלל עד שזה חוזר?', 'How long does it usually take until each of these comes back: {}?': 'כמה זמן עובר בדרך כלל עד שכל אחד מאלה חוזר: {}?',
    'how long does {} usually lie there before this starts?': 'כמה זמן זה מחכה בדרך כלל לפני שמתחילים?',
    'How long does {2} usually lie there before each of these starts: {1}?': 'כמה זמן זה מחכה בדרך כלל לפני כל אחד מהשלבים האלה: {1}?', 'how much hands-on work is this for a normal {}?': 'כמה זמן עבודה זה דורש בדרך כלל?',
    'How much hands-on work is each of these for a normal {2}: {1}?': 'כמה זמן עבודה דורש בדרך כלל כל אחד מהשלבים האלה: {1}?', ', out of {}': ', מתוך {}', ', out of {} that get this far': ', מתוך {} שהגיעו עד לכאן',
    'it lies there {} first': 'לפני זה המתנה של {}', '{} of work': '{} של עבודה', 'From {} to {}: {} go back': 'מ{} אל {}: {} חוזרים', 'From {} to {}: it lies there {}': 'מ{} אל {}: המתנה של {}',
    // the message to the client and the reply
    'Hi [name],': 'היי [שם],', 'This is how I understood "{}". The picture is attached.': 'כך הבנתי את ״{}״. התמונה מצורפת.', 'By these numbers, {}.': 'לפי המספרים האלה, {}.', '{} end as "{}"': 'עבור {} הסוף הוא ״{}״',
    '{} as "{}"': 'עבור {} ״{}״', 'What I could not tell from our call': 'מה שלא היה לי ברור מהשיחה שלנו', 'One thing I could not tell from our call': 'דבר אחד שלא היה לי ברור מהשיחה שלנו',
    'What I could not tell from what you sent me': 'מה שלא היה לי ברור ממה ששלחתם', 'One thing I could not tell from what you sent me': 'דבר אחד שלא היה לי ברור ממה ששלחתם',
    'My own guesses. Correct any that are off': 'ההערכות שלי. תקנו אותי אם משהו לא נכון', 'If anything else looks wrong, just tell me.': 'אם עוד משהו נראה לא נכון, פשוט תגידו לי.', '[your name]': '[השם שלך]',
    'Thank you.': 'תודה רבה.', 'The time stays as it was: {} from the start until "{}".': 'הזמן לא השתנה: {} מההתחלה עד ״{}״.',
    'From the start until "{}" it usually takes {} now. On the last picture it was {}.': 'מההתחלה עד ״{}״ זה לוקח עכשיו בדרך כלל {}. בתמונה הקודמת זה היה {}.', 'What I still do not know': 'מה שעוד לא ברור לי',
    'One thing I still do not know': 'דבר אחד שעוד לא ברור לי',
  },
};
