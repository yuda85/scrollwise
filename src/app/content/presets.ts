import { Creator, Platform, Topic } from '../domain/types';

/** The channel id is the creator's own YouTube channel, checked by opening it and reading its latest Shorts. */
type Row = [handle: string, name: string, language: 'he' | 'en', topics: Topic[], about: string, channelId?: string];

const LINK: Record<Platform, (handle: string) => string> = {
  youtube: (h) => `https://www.youtube.com/@${h}`,
  instagram: (h) => `https://www.instagram.com/${h}/`,
  facebook: (h) => `https://www.facebook.com/${h}`,
};

export const creatorId = (platform: Platform, handle: string) => `${platform}:${handle.toLowerCase()}`;
export const creatorUrl = (platform: Platform, handle: string) => LINK[platform](handle);

const rows = (platform: Platform, state: Creator['state'], list: Row[]): Creator[] =>
  list.map(([handle, name, language, topics, about, channelId]) => ({
    id: creatorId(platform, handle),
    platform,
    handle,
    name,
    url: creatorUrl(platform, handle),
    language,
    topics,
    about,
    state,
    origin: 'preset',
    ...(channelId ? { channelId } : {}),
  }));

const YOUTUBE: Row[] = [
  ['davidsonweb', 'מכון דוידסון', 'he', ['science'], 'מדע יומיומי וניסויים, בעברית', 'UCP926AKuhsPeSAnqf8avq7w'],
  ['veritasium', 'Veritasium', 'en', ['science', 'engineering'], 'שאלות מפתיעות במדע ובהנדסה', 'UCHnyfMqiRRG1u-2MsSQLbXA'],
  ['kurzgesagt', 'Kurzgesagt', 'en', ['science'], 'הסברי מדע באנימציה', 'UCsXVk37bltHxD1rDPwtNM8Q'],
  ['TEDEd', 'TED-Ed', 'en', ['science', 'philosophy'], 'שיעורים קצרים באנימציה', 'UCsooa4yRKGN_zEE8iknghZA'],
  ['bigthink', 'Big Think', 'en', ['philosophy', 'psychology'], 'מומחים על רעיונות גדולים', 'UCvQECJukTDE2i6aCoMnS-Vg'],
  ['philosophyminis', 'Jonny Thomson', 'en', ['philosophy'], 'רעיון פילוסופי אחד בכל סרטון', 'UCD2eYNCY8wWVpR0ps6O22aA'],
  ['theschooloflifetv', 'The School of Life', 'en', ['psychology', 'philosophy'], 'הבנה עצמית וחיי רגש', 'UC7IcJI8PUf5Z3zKxnZvTBog'],
  ['DrJulie', 'Dr Julie Smith', 'en', ['psychology'], 'כלים מפסיכולוגית קלינית', 'UCl8TEoIOnMq_5ntJOYMq-Zg'],
  ['TherapyinaNutshell', 'Therapy in a Nutshell', 'en', ['psychology', 'habits'], 'כלים לבריאות הנפש ממטפלת מוסמכת', 'UCpuqYFKLkcEryEieomiAv3Q'],
  ['aliabdaal', 'Ali Abdaal', 'en', ['habits', 'books'], 'פרודוקטיביות, למידה וספרים', 'UCoOae5nYA7VqaXzerajD0lg'],
  ['mattdavella', "Matt D'Avella", 'en', ['habits'], 'ניסויים בהרגלים ובחיים פשוטים', 'UCJ24N4O0bP7LGLBDvye7oCA'],
  ['SimonSinek', 'Simon Sinek', 'en', ['leadership'], 'מנהיגות ועבודת צוות', 'UCPmfPl-BsCd3wmE8i45LAoA'],
  ['harvardbusinessreview', 'Harvard Business Review', 'en', ['leadership', 'entrepreneurship'], 'ניהול וקבלת החלטות', 'UCWo4IA01TXzBeGJJKWHOG9g'],
  ['ycombinator', 'Y Combinator', 'en', ['entrepreneurship', 'ai'], 'עצות ליזמים ממאיץ הסטארטאפים', 'UCcefcZRL2oaA_uBNeo5UOWg'],
  ['PracticalEngineeringChannel', 'Practical Engineering', 'en', ['engineering'], 'איך עובדות תשתיות', 'UCMOqf8ab-42UUQIdVoKwjlQ'],
  ['TwoMinutePapers', 'Two Minute Papers', 'en', ['ai'], 'מחקרי AI בהסבר קצר', 'UCbfYPyITQ-7l4upoX8nvctg'],
  ['statquest', 'StatQuest', 'en', ['ai', 'science'], 'סטטיסטיקה ולמידת מכונה מהבסיס', 'UCtYLUTtgS3k1Fg4y5tAhLbw'],
  ['WelchLabs', 'Welch Labs', 'en', ['ai', 'engineering'], 'הסברים חזותיים ל־AI ולמתמטיקה', 'UConVfxXodg78Tzh5nNu85Ew'],
  ['blinkist', 'Blinkist', 'en', ['books', 'habits'], 'רעיונות מספרי עיון; שירות מסחרי', 'UCBdnxbKcilNGg39dISm77oQ'],
  ['BetterThanFoodBookReviews', 'Better Than Food', 'en', ['books'], 'ביקורות ספרות', 'UCrY6MKSkOlKDBISvM2zEgoQ'],
];

const INSTAGRAM: Row[] = [
  ['davidson.institute', 'מכון דוידסון', 'he', ['science'], 'מדע יומיומי בעברית', 'UCP926AKuhsPeSAnqf8avq7w'],
  ['lirazmargalit', 'לירז מרגלית', 'he', ['psychology', 'habits'], 'פסיכולוגיה של התנהגות וקבלת החלטות', 'UCjeLALUy_Qv1O-dkeNdKVDA'],
  ['judithkatz.positive', 'יהודית כץ', 'he', ['psychology', 'habits'], 'פסיכולוגיה חיובית, מגישת ״חושבים טוב״', 'UCxqPAF-cgfUZl2K6JW59nfA'],
  ['nli_israel', 'הספרייה הלאומית', 'he', ['books'], 'ספרים, ארכיונים ותרבות'],
  ['advice.books', 'advice.books', 'he', ['books'], 'המלצות ספרים בעברית; חשבון קטן'],
  ['geektimecoil', 'גיקטיים', 'he', ['entrepreneurship', 'ai'], 'חדשות הייטק וסטארטאפים'],
  ['eilon.grouper', 'איילון גרופר', 'he', ['ai'], 'מדריכי AI בעברית פשוטה', 'UCca59HweyXIyxb3gUwA995w'],
  ['five_books', 'Five Books', 'en', ['books'], 'מומחים ממליצים על ספרים בתחומם'],
  ['ryanholiday', 'Ryan Holiday', 'en', ['books', 'philosophy'], 'קריאה וסטואיות', 'UCYmBIKsrzIjdHRuqs2I8nHA'],
  ['jamesclear', 'James Clear', 'en', ['habits'], 'בניית הרגלים'],
  ['talhappier', 'Tal Ben-Shahar', 'en', ['psychology', 'leadership'], 'אושר ומנהיגות'],
  ['managermethod', 'Ashley Herd', 'en', ['leadership'], 'טיפים למנהלים', 'UC61BD2RSgpaO1t-V16wEYdA'],
  ['ycombinator', 'Y Combinator', 'en', ['entrepreneurship'], 'קטעים ממייסדים', 'UCcefcZRL2oaA_uBNeo5UOWg'],
  ['theb1m', 'The B1M', 'en', ['engineering'], 'בנייה ומגה־פרויקטים', 'UC6n8I1UDTKP1IWjQMg6_TwA'],
  ['hankgreen', 'Hank Green', 'en', ['science'], 'הסברי מדע לצד פוסטים אישיים', 'UCOT2iLov0V7Re7ku_3UBtcQ'],
  ['philosophyminis', 'Jonny Thomson', 'en', ['philosophy'], 'רעיונות פילוסופיים בקצרה', 'UCD2eYNCY8wWVpR0ps6O22aA'],
  ['ted', 'TED', 'en', ['science', 'leadership'], 'קטעים קצרים מהרצאות', 'UCAuUUnT6oDeKwE6v1NGQxug'],
  ['therundownai', 'The Rundown AI', 'en', ['ai'], 'חדשות וכלים מעולם ה־AI', 'UC8LUzR34nNX8KH3Edd0un1g'],
  ['googledeepmind', 'Google DeepMind', 'en', ['ai'], 'מחקר AI מתוך המעבדה', 'UCP7jMXSY2xbc3KCAE0MHQ-A'],
  ['nedratawwab', 'Nedra Glover Tawwab', 'en', ['psychology', 'habits'], 'מטפלת, על גבולות ומערכות יחסים'],
];

const FACEBOOK: Row[] = [
  ['DavidsonOnLine', 'דוידסון און־ליין', 'he', ['science'], 'הסברי מדע קצרים וניסויים', 'UCP926AKuhsPeSAnqf8avq7w'],
  ['MadaGB', 'מדע גדול, בקטנה', 'he', ['science'], 'מדע פופולרי; בעיקר טקסט ותמונות'],
  ['letsai.il', "Let's AI", 'he', ['ai'], 'מדריכים וחדשות AI; מקדם גם קורסים'],
  ['AmOvedBooks', 'עם עובד', 'he', ['books'], 'ספרים חדשים וחידות ספרותיות'],
  ['geektimecoil', 'גיקטיים', 'he', ['entrepreneurship'], 'חדשות הייטק וסטארטאפים'],
  ['MITCSAIL', 'MIT CSAIL', 'en', ['ai', 'engineering'], 'מחקר AI בסרטונים קצרים', 'UCBpxspUNl1Th33XbugiHJzw'],
  ['greatergoodmag', 'Greater Good Science Center', 'en', ['habits', 'psychology'], 'רווחה נפשית מבוססת מחקר, ברקלי', 'UCPfDETmabmiBHjNrPPHlF5A'],
  ['AdamMGrant', 'Adam Grant', 'en', ['psychology', 'leadership'], 'פסיכולוגיה ארגונית'],
  ['HBR', 'Harvard Business Review', 'en', ['leadership', 'entrepreneurship'], 'ניהול ומנהיגות', 'UCWo4IA01TXzBeGJJKWHOG9g'],
  ['StanfordGSB', 'Stanford GSB', 'en', ['entrepreneurship', 'leadership'], 'קטעים ממייסדים ומנכ״לים; חלקם ישנים', 'UCGwuxdEeCf0TIA2RbPOj-8g'],
  ['MarkRoberYouTube', 'Mark Rober', 'en', ['engineering'], 'המצאות ובנייה', 'UCY1kMZp36IQSyNx_9h4mpCg'],
  ['SmarterEveryDay', 'Smarter Every Day', 'en', ['engineering', 'science'], 'חקירות הנדסיות'],
  ['NASA', 'NASA', 'en', ['science', 'engineering'], 'משימות חלל', 'UCLA_DiR1FfKNvjuUpBHmylQ'],
  ['dailystoic', 'Daily Stoic', 'en', ['philosophy', 'habits'], 'רעיון סטואי ליום', 'UCkUaT0T03TJvafYkfATM2Ag'],
  ['BigThinkdotcom', 'Big Think', 'en', ['philosophy', 'psychology'], 'מומחים על רעיונות ותודעה', 'UCvQECJukTDE2i6aCoMnS-Vg'],
  ['goodreads', 'Goodreads', 'en', ['books'], 'המלצות ורשימות ספרים', 'UC8lEcdp8dmvznK3ElZKN91A'],
  ['TEDEducation', 'TED-Ed', 'en', ['science', 'philosophy'], 'שיעורים קצרים באנימציה', 'UCsooa4yRKGN_zEE8iknghZA'],
  ['simonsinek', 'Simon Sinek', 'en', ['leadership'], 'מנהיגות ועבודת צוות', 'UCPmfPl-BsCd3wmE8i45LAoA'],
  ['brenebrown', 'Brené Brown', 'en', ['leadership', 'psychology'], 'אומץ והובלת אנשים'],
  ['jamesclear', 'James Clear', 'en', ['habits'], 'הרגלים קטנים ושיפור מתמיד'],
];

const MORE_YOUTUBE: Row[] = [
  ['WeizmannInstitute', 'מכון ויצמן', 'en', ['science'], 'מחקר ממכון ויצמן', 'UCmch4I_DXyRMH7ypNWYHfUw'],
  ['YuvalNoahHarari', 'Yuval Noah Harari', 'en', ['philosophy', 'ai'], 'היסטוריה, AI ועתיד האנושות', 'UC2m77KGMIKZCD0Kw35-4shQ'],
  ['3blue1brown', '3Blue1Brown', 'en', ['ai', 'science'], 'מתמטיקה חזותית ורשתות נוירונים', 'UCYO_jab_esuFRV4b17AJtAw'],
  ['IBMTechnology', 'IBM Technology', 'en', ['ai', 'engineering'], 'מושגי AI ותוכנה על לוח', 'UCKWaEZ-_VweaEx1j62do_vQ'],
  ['googledeepmind', 'Google DeepMind', 'en', ['ai'], 'מחקר AI מתוך המעבדה', 'UCP7jMXSY2xbc3KCAE0MHQ-A'],
  ['Fireship', 'Fireship', 'en', ['engineering', 'ai'], 'תכנות בקצב מהיר', 'UCsBjURrPoezykLs9EqgamOA'],
  ['RealEngineering', 'Real Engineering', 'en', ['engineering'], 'איך תוכננו מכונות גדולות', 'UCR1IuLEqb6UEA_zQ81kwXfg'],
  ['TheB1M', 'The B1M', 'en', ['engineering'], 'בנייה ומגה־פרויקטים', 'UC6n8I1UDTKP1IWjQMg6_TwA'],
  ['MarkRober', 'Mark Rober', 'en', ['engineering'], 'המצאות ובנייה', 'UCY1kMZp36IQSyNx_9h4mpCg'],
  ['MinutePhysics', 'MinutePhysics', 'en', ['science'], 'פיזיקה בציורים', 'UCUHW94eEFW7hkUMVaZz4eDg'],
  ['StanfordGSB', 'Stanford GSB', 'en', ['entrepreneurship', 'leadership'], 'הרצאות מייסדים ומנהלים', 'UCGwuxdEeCf0TIA2RbPOj-8g'],
  ['sprouts', 'Sprouts', 'en', ['psychology'], 'מושגים מפסיכולוגיה ולמידה באיור', 'UC-RKpEc4eE9PwJaupN91xYQ'],
  ['melrobbins', 'Mel Robbins', 'en', ['habits'], 'מוטיבציה יומית; פחות מבוסס מחקר', 'UCk2U-Oqn7RXf-ydPqfSxG5g'],
];
const MORE_INSTAGRAM: Row[] = [
  ['bigthinkers', 'Big Think', 'en', ['philosophy', 'psychology'], 'קטעים ממומחים', 'UCvQECJukTDE2i6aCoMnS-Vg'],
  ['drjulie', 'Dr Julie Smith', 'en', ['psychology'], 'כלים מפסיכולוגית קלינית', 'UCl8TEoIOnMq_5ntJOYMq-Zg'],
  ['theschooloflifelondon', 'The School of Life', 'en', ['psychology', 'philosophy'], 'הבנה עצמית', 'UC7IcJI8PUf5Z3zKxnZvTBog'],
  ['simonsinek', 'Simon Sinek', 'en', ['leadership'], 'מנהיגות ועבודת צוות', 'UCPmfPl-BsCd3wmE8i45LAoA'],
  ['dailystoic', 'Daily Stoic', 'en', ['philosophy', 'habits'], 'רעיון סטואי ליום', 'UCkUaT0T03TJvafYkfATM2Ag'],
  ['blinkist', 'Blinkist', 'en', ['books'], 'רעיונות מספרי עיון; שירות מסחרי', 'UCBdnxbKcilNGg39dISm77oQ'],
  ['adamgrant', 'Adam Grant', 'en', ['psychology', 'leadership'], 'פסיכולוגיה ארגונית ומחקר על עבודה'],
  ['estherperelofficial', 'Esther Perel', 'en', ['psychology'], 'מטפלת, על זוגיות ומערכות יחסים', 'UC4eN7PS9mi8__4EYxy6VpFw'],
  ['nasa', 'NASA', 'en', ['science'], 'חלל ומדע', 'UCLA_DiR1FfKNvjuUpBHmylQ'],
];
const MORE_FACEBOOK: Row[] = [
  ['kurzgesagt', 'Kurzgesagt', 'en', ['science'], 'הסברי מדע באנימציה', 'UCsXVk37bltHxD1rDPwtNM8Q'],
];

/** 20 per platform to start with, plus a pool the app draws suggestions from. */
export const PRESET_CREATORS: Creator[] = [
  ...rows('youtube', 'active', YOUTUBE),
  ...rows('instagram', 'active', INSTAGRAM),
  ...rows('facebook', 'active', FACEBOOK),
  ...rows('youtube', 'suggested', MORE_YOUTUBE),
  ...rows('instagram', 'suggested', MORE_INSTAGRAM),
  ...rows('facebook', 'suggested', MORE_FACEBOOK),
];
