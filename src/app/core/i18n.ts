import { Injectable, computed, inject } from '@angular/core';
import { InvalidReason } from '../domain/links';
import { CardKind, Creator, Feedback, Platform, Prefs, Topic } from '../domain/types';
import { Reason } from '../domain/feed';
import { Store } from './store';

const he = {
  nav: { feed: 'פיד', creators: 'יוצרים', library: 'ספרייה', settings: 'הגדרות' },
  topics: {
    psychology: 'פסיכולוגיה', habits: 'הרגלים וצמיחה אישית', leadership: 'מנהיגות', entrepreneurship: 'יזמות',
    engineering: 'הנדסה', ai: 'בינה מלאכותית', science: 'מדע', philosophy: 'פילוסופיה', books: 'ספרים',
  } satisfies Record<Topic, string>,
  kinds: { idea: 'רעיון', research: 'מחקר', practical: 'תרגיל', book: 'ספר' } satisfies Record<CardKind, string>,
  platforms: { youtube: 'YouTube', instagram: 'אינסטגרם', facebook: 'פייסבוק' } satisfies Record<Platform, string>,
  feedback: {
    learned: 'למדתי משהו', knew: 'כבר ידעתי', useful: 'שימושי', deeper: 'רוצה להעמיק', irrelevant: 'לא רלוונטי', unreliable: 'לא אמין',
  } satisfies Record<Feedback, string>,
  reasons: {
    new: 'עוד לא ראיתם את זה.', 'liked-topic': 'סימנתם דברים דומים כמועילים.', creator: 'זה יוצר שבחרתם.',
    repeat: 'כבר ראיתם את זה. החדשים נגמרו לבינתיים.',
  } satisfies Record<Reason, string>,
  linkErrors: {
    'no-link': 'לא מצאתי כאן קישור. העתיקו את הקישור מכפתור השיתוף של הסרטון.',
    'not-https': 'הקישור חייב להתחיל ב־https.',
    'unsupported-site': 'אפשר להוסיף רק מ־YouTube, מאינסטגרם ומפייסבוק.',
    'unsupported-path': 'זה לא קישור לסרטון או ליוצר. פתחו את הריל עצמו ושתפו משם.',
  } satisfies Record<InvalidReason, string>,
  loading: 'טוען סרטונים…', sound: 'קול', save: 'שמירה', saved: 'נשמר', details: 'רעיון', moreInfo: 'עוד', sameTopic: 'רעיון באותו נושא', saveIdea: 'שמירת הרעיון', feedbackTitle: 'איך זה היה?', close: 'סגירה',
  tryToday: 'נסו היום',
  seenBefore: 'כבר ראיתם', unapproved: 'ממתין לאישורך', why: 'למה זה כאן?', recallQ: 'שאלת חזרה', showAnswer: 'הצגת התשובה', remembered: 'זכרתי', missed: 'לא זכרתי',
  addBook: 'הוספה למדף', onShelf: 'על המדף', pauseCreator: 'השהיית היוצר', openIn: 'פתיחה ב־',
  needsNetwork: 'צריך חיבור לאינטרנט כדי לנגן.',
  addTitle: 'הוספת יוצר', addHint: 'הדביקו קישור לסרטון או לדף של היוצר', check: 'בדיקה', checking: 'בודק את הקישור…',
  foundClip: 'סרטון מ־', foundCreator: 'יוצר ב־', creatorName: 'שם היוצר', handle: 'שם המשתמש של היוצר', handleHint: 'הקישור לא כולל את שם היוצר. הוא מופיע בראש הסרטון שכאן, למשל ryanholiday.', watch: 'לצפייה',
  topicsLabel: 'נושאים', isShort: 'זה סרטון קצר', approve: 'הוספה לפיד', discard: 'ביטול', added: (n: string) => `${n} בפיד שלכם.`,
  duplicate: 'הסרטון הזה כבר אצלכם.', suggestions: 'אולי יעניין אתכם', follow: 'הוספה', dismiss: 'לא מתאים', yours: 'היוצרים שלכם',
  paused: 'בהשהיה', pause: 'השהיה', resume: 'החזרה לפיד', remove: 'הסרה', filter: 'חיפוש יוצר',
  syncOk: (n: number) => `${n} סרטונים קצרים`, syncWait: 'הסרטונים ייטענו עם הפיד', syncNone: 'לא הצלחתי לטעון סרטונים. אנסה שוב בפעם הבאה.',
  syncOffline: 'אין חיבור לאינטרנט', syncVia: (n: number) => `${n} סרטונים קצרים, מערוץ ה־YouTube של היוצר`,
  syncLinks: 'רק סרטונים שתוסיפו בקישור. הרשת לא מאפשרת לטעון את כולם.',
  syncManual: 'רק סרטונים שהוספתם. לטעינה אוטומטית הדביקו קישור ערוץ שמתחיל ב־youtube.com/channel, או הוסיפו מפתח בהגדרות.',
  savedTab: 'שמורים', shelfTab: 'מדף הספרים', reviewTab: 'חזרה יומית', search: 'חיפוש ברעיונות ובסרטונים', noResults: 'לא נמצאו תוצאות.',
  noSaved: 'כשתשמרו רעיון או סרטון הוא יחכה כאן.', noBooks: 'המדף ריק. אפשר להוסיף ספר מתוך רעיון שמבוסס על ספר.',
  noDue: 'אין שאלות להיום. שאלה חדשה תגיע יום אחרי ששומרים רעיון.', bookStates: { want: 'רוצה לקרוא', reading: 'בקריאה', read: 'קראתי' },
  language: 'שפת האפליקציה', videoLang: 'סרטונים', videoLangs: { he: 'רק עברית', all: 'כל השפות' } satisfies Record<Prefs['videoLang'], string>,
  speaks: 'שפת הסרטונים', languages: { he: 'עברית', en: 'שפה אחרת' } satisfies Record<Creator['language'], string>,
  hiddenLanguage: 'כדי לראות את היוצר הזה בפיד, בחרו ״כל השפות״.',
  theme: 'מראה', dark: 'כהה', light: 'בהיר', textOnly: 'טקסט בלבד, בלי סרטונים', topicsTitle: 'כמה מכל נושא',
  weights: { off: 'בלי', less: 'פחות', normal: 'רגיל', more: 'יותר' }, keyTitle: 'מפתח YouTube (לא חובה)',
  keyHelp: 'מאפשר לטעון את כל הסרטונים של ערוץ חדש מתוך קישור לסרטון אחד. נשמר רק במכשיר הזה ולא נכלל בייצוא.',
  keySave: 'שמירת המפתח', keySaved: 'נשמר.', backup: 'גיבוי', exportFile: 'ייצוא לקובץ', importFile: 'ייבוא מקובץ',
  importPreview: (c: number, s: number, b: number, k: number) => `בקובץ: ${c} יוצרים, ${s} פריטים שמורים, ${b} ספרים.${k ? ` ${k} רשומות לא תקינות יידלגו.` : ''}`,
  importConfirm: 'מיזוג עם מה שכאן', importDone: 'המיזוג הושלם.',
  importErrors: { unreadable: 'הקובץ לא קריא.', 'not-scrollwise': 'זה לא קובץ של ScrollWise.', 'newer-version': 'הקובץ נוצר בגרסה חדשה יותר. עדכנו את האפליקציה.' },
  reset: 'איפוס ההתאמה האישית', resetHelp: 'מוחק משוב והיסטוריה. שמורים ויוצרים נשארים.', resetDone: 'אופס.',
  notPersistent: 'הדפדפן חסם שמירה. מה שתסמנו יימחק כשתסגרו את הדף.', install: 'התקינו למסך הבית כדי שהדפדפן לא ימחק את הנתונים. באייפון: שיתוף, ואז ״הוספה למסך הבית״.',
  videoNote: 'כשהפיד נפתח, האפליקציה מבקשת מ־YouTube את רשימות הסרטונים. במצב טקסט בלבד היא לא פונה אליו.',
};
type Dictionary = typeof he;

const en: Dictionary = {
  nav: { feed: 'Feed', creators: 'Creators', library: 'Library', settings: 'Settings' },
  topics: {
    psychology: 'Psychology', habits: 'Habits and growth', leadership: 'Leadership', entrepreneurship: 'Entrepreneurship',
    engineering: 'Engineering', ai: 'AI', science: 'Science', philosophy: 'Philosophy', books: 'Books',
  },
  kinds: { idea: 'Idea', research: 'Research', practical: 'Exercise', book: 'Book' },
  platforms: { youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook' },
  feedback: { learned: 'I learned something', knew: 'I knew this', useful: 'Useful', deeper: 'Want more', irrelevant: 'Not relevant', unreliable: 'Not reliable' },
  reasons: {
    new: 'You have not seen this yet.', 'liked-topic': 'You marked similar items as helpful.', creator: 'You follow this creator.',
    repeat: 'You have seen this. New items have run out for now.',
  },
  linkErrors: {
    'no-link': 'No link found. Copy the link from the video’s share button.', 'not-https': 'The link must start with https.',
    'unsupported-site': 'Only YouTube, Instagram and Facebook links can be added.', 'unsupported-path': 'This is not a video or creator link. Open the reel itself and share from there.',
  },
  loading: 'Loading videos…', sound: 'Sound', save: 'Save', saved: 'Saved', details: 'Idea', moreInfo: 'More', sameTopic: 'An idea on the same topic', saveIdea: 'Save idea', feedbackTitle: 'How was it?', close: 'Close',
  tryToday: 'Try today',
  seenBefore: 'Seen before', unapproved: 'Awaiting your approval', why: 'Why is this here?', recallQ: 'Recall question', showAnswer: 'Show answer', remembered: 'I remembered', missed: 'I missed it',
  addBook: 'Add to shelf', onShelf: 'On your shelf', pauseCreator: 'Pause creator', openIn: 'Open in ',
  needsNetwork: 'Playing needs an internet connection.',
  addTitle: 'Add a creator', addHint: 'Paste a link to one of their videos or their page', check: 'Check', checking: 'Checking the link…',
  foundClip: 'Video from ', foundCreator: 'Creator on ', creatorName: 'Creator name', handle: 'Creator’s username', handleHint: 'The link does not name the creator. The username is at the top of this video, for example ryanholiday.', watch: 'Watch',
  topicsLabel: 'Topics', isShort: 'This is a short video', approve: 'Add to feed', discard: 'Cancel', added: (n) => `${n} is in your feed.`,
  duplicate: 'You already have this video.', suggestions: 'You might like', follow: 'Add', dismiss: 'Not for me', yours: 'Your creators',
  paused: 'Paused', pause: 'Pause', resume: 'Return to feed', remove: 'Remove', filter: 'Find a creator',
  syncOk: (n) => `${n} short videos`, syncWait: 'Videos load with the feed', syncNone: 'Could not load videos. Will try again next time.',
  syncOffline: 'No internet connection', syncVia: (n) => `${n} short videos, from the creator’s YouTube channel`,
  syncLinks: 'Only videos you add by link. The network does not let apps list the rest.',
  syncManual: 'Only videos you added. To load all, paste a youtube.com/channel link or add a key in settings.',
  savedTab: 'Saved', shelfTab: 'Bookshelf', reviewTab: 'Daily review', search: 'Search ideas and videos', noResults: 'Nothing found.',
  noSaved: 'Ideas and videos you save will wait here.', noBooks: 'Your shelf is empty. Add a book from any idea that is based on one.',
  noDue: 'No questions today. A new one arrives the day after you save an idea.', bookStates: { want: 'Want to read', reading: 'Reading', read: 'Read' },
  language: 'App language', videoLang: 'Videos', videoLangs: { he: 'Hebrew only', all: 'All languages' },
  speaks: 'Language of the videos', languages: { he: 'Hebrew', en: 'Other' },
  hiddenLanguage: 'To see this creator in the feed, choose “All languages”.',
  theme: 'Appearance', dark: 'Dark', light: 'Light', textOnly: 'Text only, no videos', topicsTitle: 'How much of each topic',
  weights: { off: 'None', less: 'Less', normal: 'Normal', more: 'More' }, keyTitle: 'YouTube key (optional)',
  keyHelp: 'Lets the app load every video of a new channel from a link to one video. Stays on this device and is never exported.',
  keySave: 'Save key', keySaved: 'Saved.', backup: 'Backup', exportFile: 'Export to file', importFile: 'Import from file',
  importPreview: (c, s, b, k) => `In this file: ${c} creators, ${s} saved items, ${b} books.${k ? ` ${k} invalid entries will be skipped.` : ''}`,
  importConfirm: 'Merge with this device', importDone: 'Merged.',
  importErrors: { unreadable: 'The file cannot be read.', 'not-scrollwise': 'This is not a ScrollWise file.', 'newer-version': 'This file comes from a newer version. Update the app.' },
  reset: 'Reset personalization', resetHelp: 'Clears feedback and history. Saved items and creators stay.', resetDone: 'Reset.',
  notPersistent: 'The browser blocked storage. What you mark will be lost when you close the page.', install: 'Install to your home screen so the browser does not delete your data. On iPhone: Share, then Add to Home Screen.',
  videoNote: 'When the feed opens, the app asks YouTube for video lists. In text-only mode it does not contact YouTube.',
};

@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly store = inject(Store);
  readonly t = computed<Dictionary>(() => (this.store.prefs().lang === 'en' ? en : he));
  readonly dir = computed(() => (this.store.prefs().lang === 'en' ? 'ltr' : 'rtl'));
}
