// Optional, compositional Hebrew for declarations without an authored
// sentence. The predicate and its arguments are data. A frame must account
// for every argument, including literals, before it can be printed.
import {quantityName} from './fields.js';
import {attribute} from './attributes.js';
import {relationship} from './relationships.js';
const set=words=>new Set(words.trim().split(/\s+/u));
const people=set(`אדם איש עובד שופט עוסק מנהל מפקח מפקד חייל שוטר מבוטח בעלים קטין נציג חבר מועמד מבקש משיב תובע נתבע
  חייב זכאי נותן מקבל מעסיק לקוח צרכן מנהיג אזרח רופא מציע עובד_מדינה בעל_רישיון`);
const actors=set(`גורם צד גוף תאגיד מוסד בנק עסק מבטח ספק שר רשם ועד בעל_תפקיד ארגון עמותה מעביד שותף נושה ועדה רשות
  מועצה חברה ממשלה עירייה קופה לשכה מפעיל שותפות בית_משפט בית_דין מפעל מנהלה מדינה`);
const contexts=set(`העסקה התקשרות משמרת הגשה בחינה ביטוח הסדר פרויקט הפרה ביקורת אירוע בקשה הליך תיק מפגש ישיבה מקרה
  עסקה דיון בחירות עניין נסיבות מסגרת תכנית פרשה בדיקה מצב שלב מערכת תחרות תקופה ישוב מקום אזור עיסוק
  עבודה מסלול שוק הקשר מצב_דברים ערעור ארוע שירות חקירה פגישה התכנסות הזמנה כהונה
  הלוואה שכירות מכירה דרישה בחירה הגרלה הפקעה הכרעה כינוס חלוקה נסיעה`);
const documents=set(`טופס בקשה תביעה מסמך הצעה החלטה אישור צו דוח הודעה הסכם נתון פנייה ערר ערעור הצהרה מסמכים רישיון
  היתר תקנה דרישה תעודה רישום תלונה תצהיר חשבון תכנית שטר דו״ח חוות_דעת ערובה הכרזה`);
const feminine=set(`חנות מתנה ריבית הכרזה תרופה תרומה עדות דירה ישות תכנית כהונה הרשאה חובה רשימה הודעה פנייה שומה שנה לשכה מועמדת קופה החלטה עבירה הפרה הוראה
  בדיקה פעולה שאלה תוצאה תוספת דרישה חברה ועדה ממשלה עירייה ישיבה רשות מדינה הסכמה תקנה תקופה
  הצהרה תעודה בקשה תביעה הצעה הטבה שותפות תגובה הגבלה תלונה עסקה עילה ראיה בעלות אחריות זכות
  סמכות עבודה כמות הצבעה הרשעה שעה פקודה המלצה משרה סיבה ערובה תובענה מכירה בחינה מועצה הכנסה פגיעה
  תבנית לשון חקירה הנחה התראה התכנסות בחירה שכירות הזמנה נסיעה הגרלה הפקעה פגישה הכרעה חלוקה הלוואה
  פוליסה חיה דרגה חקיקה רשומה דחייה ערבות הסמכה עבירת_משמעת קצבה התייעצות אגרה פקיעה השקעה`);
const plural=set('אנשים טובין מקרקעין נתונים פרטים מספרים שירותים כספים נכסים ימים חודשים תנאים עובדים חברים מסמכים חומרים שקלים');
const pluralF=set('תקנות בחירות שנים שעות נסיבות זכויות הוראות הוצאות ראיות');
const numbering=set(`מספר מספרי מניין מספרים ערך כמות סכום שיעור גיל מחיר אחוז אחוזים שקלים משקל כסף חודש חודשים שנים
  ימים שעות דקות עמוד שורה פרט`);
const explicitActor=set(`הנאמן הממונה הלקוח השר שר הממשלה הוועדה הרשות המנהל המדינה המועצה הכנסת המפקח בית נשיא הרשם המוסד
  הוועד הוועדה מנהל מנכל מפקד המפקד מפקח הרופא הנציב נציב הרמטכל רמטכל הנשיא המעסיק רופא רשות ועדת
  המשפטים החקלאות האוצר הבריאות הפנים התחבורה החינוך הביטחון הבטחון היועץ מזכיר המזכיר השופט
  בעל רשם המעסיק הזכאי הזוכה תובע כל מי אדם הספק המבקש התובע הנאשם העובד המעביד השופט יושב התאגיד הגוף
  החברה הורים צד ביתו הארגון הצרכן חבר הורה ביתֿהמשפט`);
const multiple=/(^| )(או|וגם|וכן|אם|אלא|למעט|ובלבד|למרות|אף על פי|ככל ש)( |$)/u;
const classifiers=set(`מנהל בעל נציג חבר עובד מעסיק שוטר מבטח נאמן הורה יורש קרוב אחראי מפקח נושא יושב שופט מורה פקיד משרת
  עורך שותף מנוי מתווך רשם שר נשיא ראש תושב אזרח תאגיד קצין חייל רופא רוקח חתום משכיר רשות ספק סגן
  לקוח סוכן עוסק מפעיל סוחר בעלים מועמד מבקש שומר קבלן יבואן משווק יצרן מוכר נהג רוכש נישום משקיע
  מקצוע מפקד סוהר מוטב מעביד נושה לווה מלווה קטין בגיר נכה מטפל קונה שוכר`);
const states=set(`כשיר פסול זכאי פטור חייב רשאי מוסמך מנוע רשום מורשה תושב קטין פעיל מוכר מוגן מועסק מבוטח נדרש שותף
  אחראי כפוף עובד מתגורר מקבל מועמד מחזיק נתון משלם משתתף נחשב עוסק נמצא חבר נהנה יושב מייצג מכהן עובר
  עונה עומד נושא מחויב מבקש זקוק מתאים זכאית רשאית חייבת מוסמכת נדרשת אחראית מחזיקה פטורה רשומים
  חייבים רשאים פטורים`);
const property=set(`טעונה טעון הנדרש נדרשה בתוקף אפשרי אפשרית אסור אסורה מוקדם מאוחר מותר מותרים אסורים מוכר זכאי מותנית
  מיידי בטל בטלה ראשי מנהלי משמעתי פלילי ציבורי ציבורית חיוני חיונית חדש חדשה זר זרה רשמי רשמית שיפוטי
  מורשה משותפת משותף תקף תקפה תקפים תקפות חוקי חוקית כדין תקין תקינה מותרת קיים קיימת קיימים קיימות
  פתוח פתוחה סגור סגורה פעיל פעילה מיוחד מיוחדת זמני זמנית נדרש נדרשת זמין זמינה פסול פסולה פגום פגומה
  חסר חסרה פרטי פרטית ממשלתי ממשלתית מקומי מקומית מוסמך מוסמכת מחייב מחייבת מותנה מתאים מתאימה מספיק
  מספיקה מוכרת רשום רשומה מוגן מוגנת נוגע נוגעת משכר כלול כלולה חל חלה חלים חלות חלוט חלוטה טעונים
  טעונות נכלל נכללת נחשב נחשבת עומד עומדת בכתב לפנֵי לפני לאחר ללא בדרך בידי בעניין לפי בהתאם בניגוד
  בתנאים בסמכות בתחום במסגרת במקום בתוך תחת על לשם לצורך לגבי עקב בעת בשל במועד`);
const passive=set(`נחתם נחתמה נחתמו הוגש הוגשה הוגשו ניתן ניתנה ניתנו בוטל בוטלה בוטלו הוצא הוצאה הוצאו נמסר נמסרה
  נמסרו נקבע נקבעה נקבעו נערך נערכה נערכו פורסם פורסמה פורסמו אושר אושרה אושרו הוחלט הוקם הוקמה נשלח
  נשלחה נשלחו הופקד הופקדה נדחה נדחתה התקיים התקיימה התקיימו הסתיים הסתיימה הסתיימו נרשם נרשמה נרשמו
  נעשה נעשתה נעשו הושלם הושלמה בוצע בוצעה בוצעו נתקבל נתקבלה התקבל התקבלה הופר הופרה שולם שולמה הותר
  הותרה התחיל התחילה הועבר הועברה הוצג הוצגה הונפק הונפקה פקע פקעה הוגבל הוגבלה נפתח נפתחה הוטל הוטלה
  נסגר נסגרה נדון נדונה הופסק הופסקה הומצא הומצאה הוסכם הוגדר הוגדרה הוחזר הוחזרה
  הותלה הותלתה הוצפן הוצפנה הופעל הופעלה נפסל נפסלה הושעה הושעתה נדרש נדרשה הוחלף הוחלפה
  נבדק נבדקה הוכר הוכרה הוענק הוענקה נמשך נמשכה נכלל נכללה הוסר הוסרה
  תם תמה הושלמו נפרע נפרעה נדחו התקבלו בוצעו שולמו הועברו הוחזרו נרשמו`);
const eventSubjects=set(`צו אישור רישיון היתר מסמך הליך עיצום קנס מס סכום חוב ערר ערעור ערבות מינוי תשלום דוח
  הסכם מועד מכתב הלוואה פסק דין רישום תיק פרסום תקציב תיקון תוקף כתב כתב־אישום דיון עונש חיוב היטל
  הסדר חוזה שירות עיכוב תפקיד מענק פטור זימון תאריך מאסר גילוי מידע מענה עיקול שיעבוד משכון שעבוד מנוי
  בקשה הודעה החלטה דרישה הוראה הצעה תביעה הצהרה תלונה פנייה תעודה הגבלה חקירה כהונה תקופה
  זכות סמכות רשות ערובה הזדמנות התראה הסכמה הארכה תגובה המלצה אזהרה ועדה ריבית שומה הטבה קצבה הרשאה תכנית`);
const constructs=set('הודעת החלטת דרישת הצעת תעודת בקשת תקופת הוראת רשימת הגבלת זכות סמכות');
const active=set(`הגיש ביקש דרש שילם ביצע עשה חתם אישר הצהיר שלח נתן מסר קיבל הודיע הסכים קבע רכש הוכיח הורה בחר הועסק
  פעל הפקיד העביר פנה ויתר סירב חדל עבד פוטר הועבר נפטר מת נולד פרש התפטר הורשע הודה הוזמן התייצב נכח
  השתתף מונה נבחר כיהן יצא נכנס פתח סיים עבר החזיק שירת הביע התנגד מילא קיים קרא רשם גילה החליט מינה
  יזם חזר הציע הפר שימש חויב הוסמך נפגע איבד התחייב הוזהר זכה הסמיך גבה התיר הודח התמנה
  זומן השלים הוציא צירף הסיר ייצג פיקח הביא דיווח נרשם דחה התייעץ ניהל השתמש אשרר בדק`);
const present=set(`חייב רשאי זכאי פטור כשיר פסול מוסמך נדרש מורשה מחזיק משתתף משלם מבצע עושה נותן מנהל מגיש מבקש עובד
  נוהג נושא מכהן רשאית חייבת זכאית פטורה מוסמכת`);
// A label for a document may classify that document. It does not
// classify an unrelated location, official or decision in the same book.
const kinds={
  פעולה:set('עסקת שימוש רכישה מכירה העברה התקשרות פעולה הגשת פרסום מסירת תשלום בחירה קבלת ביצוע מתן'),
  מעשה:set('עבירה עבירת הפרת שימוש רכישה מכירה העברה פרסום ביצוע מסירת קבלת פעולה'),
  מסמך:set('תעודה הסכם חוזה צו היתר אישור רישיון רשיון הודעה הצהרה טופס תצהיר בקשה'),
  פורום:set('בית ועדה ערכאה'),גוף:set('בית מוסד תאגיד מועצה ועדה רשות משרד חברה חברת בנק עמותה אגודה עירייה ארגון'),
  צד:set('אדם גוף תאגיד מוסד חברה רשות בנק'),גורם:set('אדם גוף מוסד רשות תאגיד חברה'),
  רשות:set('בית מוסד מועצה ועדה משרד עירייה'),
  מוסד:set('בית גוף רשות חברה תאגיד'),חיקוק:set('חוק פקודה תקנה תקנות צו'),
  הליך:set('דיון ערעור עתירה תביעה ערר בקשה'),נכס:set('מקרקעין מיטלטלין קרקע דירה רכב מבנה'),
  פריט:set('מוצר חומר ציוד מכשיר'),מקום:set('אתר מבנה שטח שטח_ציבורי אזור בית')
};
const following=set(`על לפי לפני לאחר לאחריה בידי בתוך בלי ללא עד רק כבר מכוח בהתאם באמצעות במסגרת ביום כאשר תוך עקב בעת
  לצורך בשל לשם אצל כדין שלא מעל מתחת יותר פחות כל בין ביחס בהסכמת בקשר בניגוד`);
const otherNoun=set('בית בעל בעלי בקשה ביטול בחירה בדיקה ביקורת ביצוע בקשת בקשות בכלי');
const suffix=word=>!word||following.has(word)||/^ב[א-ת]{2,}$/u.test(word)&&!otherNoun.has(word);
// Past-tense endings differ from noun and participle endings. In
// particular הסתיים is singular and הוגשו has no gender distinction.
function agrees(field,word){
  if(passive.has(word)){
    if(word.endsWith('ו'))return field.g==='mp'||field.g==='fp';
    const feminine=word.endsWith('ה')&&!['נדחה','נעשה','הותלה'].includes(word);
    return field.g===(feminine?'f':'m');
  }
  if(word==='כדין'||word==='בכתב'||word==='בתוקף'||word==='לפי')return true;
  if(word.endsWith('ות'))return field.g==='fp';
  if(word==='קיים'||word==='קיימים')return field.g===(word==='קיים'?'m':'mp');
  if(word.endsWith('ים'))return field.g==='mp';
  if(word==='משרת'||word==='נחת'||word==='מת')return field.g==='m';
  return field.g===(/[הת]$/u.test(word)?'f':'m');
}
const places=set('בפני לפני לפי לאחר בהתאם בעקבות מחוץ בניגוד בתוך בעת בידי בתחום בכפוף לקראת באישור במקום במסגרת מכוח');
const neutral=set('החוק הדין הפרק ההסכם ההיתר ההוראה ההחלטה הפטור התיקון התנאי האיסור הכלל הפקודה הסעיף תקנות ההליך');
const modals=set('חובה איסור פטור זכות סמכות אפשרות רשות היתר זכאות חובת איסורו חבות חזקת תקופת תוקף מועד יום סכום שיעור תנאי');
// In these nominal expressions the register names an event, a test
// or a legal effect. Keep the whole complement together. In particular,
// an approval is not recast as a duty to obtain approval.
const exist=set(`אישור היתר רישיון רשיון הסכם הסכמה הסכמת סמכות זכות זכאות חבות חובה פטור בקשה בקשת זיקה ראיה עילה
  עילת ערר ערעור דרישה דרישת הצהרה הצהרת הודעה הודעת החלטה החלטת מינוי הוראה הוראת צו טענה שאלה הליך
  הצעה הצעת תלונה התחייבות המלצה המלצת חשש יסוד צורך עניין מניעה עיכוב חריג הצדקה ייצוג ביטוח תכנית
  הסדר מנגנון תיעוד ערובה חוות הסמכה כתב תעודה תעודת תביעה תביעת קשר ניגוד רוב תמיכה`);
const duties=set('חובת איסור חבות חיוב אחריות חזקת פטור חובה הגבלת תחולת');
const occurrences=set(`הפרה הפרת הפסקת ביטול דיווח פרסום העברה התייעצות תשלום מסירה שינוי רכישה מכירה דיון הצבעה פנייה
  פקיעת הגשה מסירת הגשת משלוח קבלת קיום שימוש חתימה חתימת הפעלת הארכה הארכת`);
const participle=set(`חל חלה יש אין נדרש נדרשת דרוש דרושה הותר הותרה מותר אסור נקבע התקיים התקיימה הוגשה התקבלה הופסק ניתן
  נשלחה נמסרה נשלח הוגש הוחלט פורסם פורסמה`);
const copula={m:'הוא',f:'היא',mp:'הם',fp:'הן'};
const negative={m:'אינו',f:'אינה',mp:'אינם',fp:'אינן'};
const temporal=set('מועד תאריך רגע זמן יום עת');
const ordinary=set(`חנות בית ספר מתקן מתנדב כלי תעודה מוצר סניף עסק משלוח מבנה בעלות מוסד תוצאה רישום נזק ריבית מתנה עבודה אמצעי הודעה חוב חברה משקה פורום רישיון מסמך כלל ענף מיתקן שירות זיכיון מפגש חומר שכר קנס קרקע ספינה שטר
  מכתב בן קרוב נכס עניין הוראה חוק דין שדה שטח חלק עובד משרד מסלול חפץ מטען שופט
  חיקוק מקור שינוי פרט תיקון מערכה מרכז מען מקום זכות פרסום פסק_דין מעבר בדיקה סעיף רכב תשלום
  מינוי מעשה פעולה אירוע עבירה הפרה החלטה תנאי צו כסף מס תפקיד משרה מקרה חבר תחום
  קבוצה חוזה מידע הסדר תוקף מוסך מעמד סעד כינוס קרן משאב חשבון תוכן
  מנהג הסכם רכוש עדכון עונש מקצוע מאסר שער משפט רישוי ערעור נושא כתב עיזבון
  היתר תקנון עיכוב מכשיר כלי_רכב כלי_שיט`);
const roleNames=set(`עובד מעסיק מנהל מבקש מוכר קונה משכיר שוכר זכאי חייב נושה נותן מקבל משלם תובע נתבע שולח משיב נמען
  מציע מוסר נציג הורה ילד נפגע נהג מפקח פונה לקוח ספק עוסק עמית משקיע מטפל מעביד שוטר קצין נשיא מפעיל
  שופט שר בעלים רופא מבוטח בנק ועדה שלוח לווה מלווה מועמד רשם סוכן קבלן עד ממונה צרכן`);

// The grammatical head is the displayed role. An authority (f.) may
// be identified as the sender (m.) or as the committee (f.).
const titles=new Map(),roleForms=new Map();
function addRole(title,definite,afterPrefix,agreement){
  const entry={title,definite,afterPrefix,agreement};
  roleForms.set(title,entry);
  titles.set(definite,entry);
}
for(const title of roleNames){
  const afterPrefix=title==='ועדה'?'וועדה':title;
  addRole(title,'ה'+afterPrefix,afterPrefix,feminine.has(title)?'f':'m');
}

// A construct chain takes its article on the complement, even after
// a preposition. Do not strip ה from a word of unknown morphology.
const complements=set(`הודעה בקשה הסכמה אישור מסמך רישיון היתר תפקיד משרה זוג שם דיווח צו`);
for(const head of set('בן בעל נושא מגיש מוסר מקבל נותן חותם מחזיק')){
  for(const tail of complements){
    const title=head+' '+tail,definite=head+' ה'+tail;
    addRole(title,definite,definite,'m');
    roleForms.set(definite,roleForms.get(title));
  }
}
// Never drop the qualification from a prospective or possible role.
for(const head of set('הורה מבקש נמען מגיש מקבל מנפיק מבצע בוחן דורש נציג שולח נותן')){
  for(const modifier of set('אפשרי מוצע מיועד נבדק')){
    const afterPrefix=head+' ה'+modifier;
    addRole(head+' '+modifier,'ה'+afterPrefix,afterPrefix,'m');
  }
}

export function roleDescription(type,variable){
  if(!people.has(type)&&!actors.has(type))return null;
  const entry=roleForms.get(variable.replaceAll('_',' '));
  return entry&&entry.title!==type?entry:null;
}
export function roleLabel(type,variable){
  return roleDescription(type,variable)?.title??null;
}
export function roleNoun(type,text){
  const entry=titles.get(text);
  return entry?roleDescription(type,entry.title):null;
}

export function participant(lex,sort,label,constant=false){
  const type=lex.sort(sort),key=type.replaceAll(' ','_');
  const typed=label===type;
  const proper=constant||!typed;
  const noun=lex.noun(sort,type,false);
  const role=constant?null:roleNoun(type,label);
  const g=role?.agreement??noun?.agreement??(feminine.has(key)?'f':plural.has(key)?'mp':pluralF.has(key)?'fp':'m');
  const person=people.has(key),actor=person||actors.has(key);
  const time=temporal.has(type)&&lex.temporal(sort);
  const known=actor||time||contexts.has(key)||documents.has(key)||ordinary.has(key)||numbering.has(key)||
    feminine.has(key)||plural.has(key)||pluralF.has(key)||noun;
  const base=type==='ועדה'?'וועדה':type;
  const definite=proper?label:noun?.definite??(type.includes(' ')?type:'ה'+base);
  const prep=p=>{
    if(p==='')return definite;
    if(p==='ב'||p==='ל'||p==='כ'){
      if(constant)return p+label;
      if(typed)return p+(noun?.afterPrefix??base);
      if(role)return p+role.afterPrefix;
      return p+label;
    }
    return p+(p==='מ'?'':' ')+definite;
  };
  return {sort,type,key,actor,person,constant,known:!!known,typed,g,time,definite,prep,
    calendar:time&&lex.calendar?.(sort)===true,lookup:lex.lookup,
    numeric:numbering.has(key),context:contexts.has(key),document:documents.has(key)};
}

// Explicit valencies. A lone person is not always an agent. In particular
// a second person, an unnamed recipient or an unexpected object prevents
// a direct transitive reading.
const transitive={
  הגיש:['את','בקשה תביעה מסמך הצעה דוח ערעור הודעה ערר תלונה טופס השגה תצהיר פנייה דרישה'],
  מסר:['את','הודעה מסמך מידע הצהרה דוח אישור נכס פריט נתונים תשובה'],
  קיבל:['את','בקשה מסמך רישיון היתר הודעה הסכמה תשלום אישור נכס מידע סכום צו פיצוי החלטה'],
  שילם:['את','חוב תשלום קנס סכום אגרה מס תמורה שכר מחיר'],
  ביצע:['את','פעולה מעשה עבירה הפרה עבודה עסקה בדיקה שירות'],
  עשה:['את','פעולה מעשה עסקה שימוש'],
  אישר:['את','מסמך מינוי החלטה בקשה פעולה עסקה הצעה הסכם תקנה צו תכנית'],
  הפר:['את','הוראה התחייבות חובה הסכם חוזה צו תנאי'],
  נתן:['את','הסכמה אישור הודעה צו הוראה רישיון היתר שירות החלטה'],
  חתם:['על','מסמך בקשה הצהרה דוח חוזה הסכם תעודה שטר צו'],
  השתתף:['ב','ישיבה הצבעה הליך דיון בחירות מפגש תחרות'],
  נכח:['ב','ישיבה דיון מפגש הצבעה'],
  הסכים:['ל','הצעה החלטה מינוי פעולה הסכם הסדר'],
  מחזיק:['ב','נכס רכב מסמך פריט רישיון היתר מקרקעין טובין מניה מניות'],
  בעלים:['של','נכס רכב מקרקעין מקום מוצר חשבון עסק'],
  חבר:['ב','גוף מועצה ועדה מוסד תאגיד חברה'],
  בדק:['את','מסמך אישור רישיון תביעה הצעה בקשה חשבון מידע'],
  רכש:['את','מוצר נכס דירה רכב זכות מניה מניות טובין'],
  קרא:['את','מסמך הודעה דרישה החלטה'],
  השתמש:['ב','מוצר חומר חפץ רכב מסמך נכס מתקן מכשיר מידע טובין'],
  דיווח:['על','עסקה רכישה פעולה הפרה עבירה אירוע שינוי'],
  ויתר:['על','תביעה בקשה עמלה פיצוי תשלום חוב זכות'],
  אשרר:['את','מסמך אמנה הסכם'],
  השלים:['את','הליך עסקה פעולה שירות עבודה'],
  מנהל:['את','עסק מפעל מוסד חברה חשבון הליך'],
  עובד:['ב','עסק מפעל מוסד חברה תאגיד גוף משרד'],
  זכאי:['ל','קצבה גמלה הטבה פיצוי תשלום פטור זכות'],
  חייב:['ב','תשלום חוב מס אגרה פיצוי פיצויים']
};
for(const row of Object.values(transitive))row[1]=set(row[1]);

function token(p,text){return {position:p.position,text};}
function words(parts,kind='grammar'){
  return {parts,separator:'',kind};
}

function enumerate(fields,prep){
  return fields.flatMap((p,i)=>[i===0?'':i===fields.length-1?' ו':', ',token(p,p.prep(prep))]);
}

function adverb(time){
  if(!time)return [];
  return [' ',token(time,time.typed?(time.g==='f'?'באותה ':'באותו ')+time.type:time.prep('ב'))];
}

// A single typed complement can make a role unambiguous, for example
// the holder of an account. Never presume which of two people is which.
const holders={
  בעל:set('נכס רכב חשבון זכות דירה היתר רישיון רשיון מקום עסק בית מניה מניות תעודה קרקע'),
  נמען:set('הודעה מכתב מסמך דרישה צו'),
  מבקש:set('רישיון היתר אישור דחייה פטור'),
  מגיש:set('בקשה תביעה הצעה ערר ערעור מסמך'),
  עורך:set('מסמך בדיקה חקירה הסכם'),
  יושב_ראש:set('מועצה ועדה ישיבה')
};
const classified=set(`מסמך רישיון רשיון דירה מקום אישור פריט עניין נכס הליך תיק תחום היתר בקשה תעודה החלטה
  רכב זכות מעשה עבירה רשומה פוליסה חברה רשות חנות מוצר אדם שירות מוסד גוף תאגיד תקנה זהות`);
const actorRole=set('מנהל מבקש נמען בעל מעסיק עובד מפקח אחראי נהג מציע חייב זכאי תובע נושה נאמן צד נציג יזם');
// A verb followed by an office can name the appointing authority.
// Even a sole person argument may be the appointee. Require an explicit
// authority and an unambiguous recipient, or leave the term unassigned.
const appointment=set('מינה הסמיך');
const authority=set('השר המנהל הנשיא המפקח הרשם הנציב המזכיר הממונה היועץ המפקד הרופא השופט');
// A portfolio is a construct complement. Only the complete noun phrase
// names an office. A following verb makes the minister its subject.
const portfolio=/(^| )שר (בטחון לאומי|ביטחון לאומי|הגנה על הסביבה|ביטחון|בטחון|משפטים|אוצר|תחבורה|תיירות|חקלאות|חינוך|כלכלה|פנים|חוץ|משטרה|בריאות|רווחה|עבודה|תקשורת|דתות|שיכון|מסחר|תעשייה|תעשיה|אנרגיה|מדע|תרבות|ספורט)(?= |$)/u;
const offices=new Set(['ראש הממשלה','נשיא המדינה','יושב ראש הכנסת','מבקר המדינה','היועץ המשפטי לממשלה']);
const officeBearer=set('אדם איש גוף גורם צד רשות שר בעל_תפקיד');
function office(term){
  if(offices.has(term))return term;
  for(const label of [term,term.replace(/^שר ה/u,'שר ')]){
    const match=label.match(portfolio);
    if(match?.[0]===label)return 'שר ה'+match[2];
  }
}

// In a unary definition the declared post and a named office can
// identify the same participant. No office is inferred from a duty.
export function officeDefinition(term,holder,field){
  if(!officeBearer.has(field.key))return;
  const name=office(holder);
  if(!name)return;
  const title=authority.has(term)?term:authority.has('ה'+term)?'ה'+term:
    /^ה?ממונה על ה?ביצוע$/u.test(term)?'הממונה על הביצוע':null;
  if(title&&title!==name)return {title,name};
}

// A classifying noun needs a copula. An adjective after the name of
// its own subject is already a predicate. Keep prepositional complements
// and tense-bearing verbs out of both classes.
const personalClasses=new Set(['אישה','אשה','גבר','זכר','נקבה','רואה חשבון','עורך דין','אסיר','אזרח','תושב']);
const attributes=set(`מפוקח מפוקחת ביטחוני ביטחונית בטחוני בטחונית טבעי טבעית חוזר חוזרת חמור חמורה
  ישראלי ישראלית קטן קטנה גדול גדולה מאושר מאושרת מוסדר מוסדרת בנקאי בנקאית מקצועי מקצועית
  ציבורי ציבורית רגיל רגילה מיועד מיועדת אחראי אחראית עצמאי עצמאית מתמשך מתמשכת`);
const subjectPrepositions=set('על לגבי בעניין בנושא בדבר');
const concerning=set('החלטה צו הודעה בקשה מסמך הוראה דיון הליך ערר פנייה הצעה תלונה אישור תביעה דרישה דוח');
// A complete assertion needs no "condition named ..." wrapper. When
// there is evidence of tense, a modal or a negation, leave it intact.
export function nominalLabel(term){
  return !term.split(' ').some(w=>active.has(w)||passive.has(w)||titleVerb.has(w)||
    ['יש','אין','לא','אינו','אינה','הוא','היא','ממונה','חל','חלה','הושלם','הושלמה'].includes(w));
}
function institutionalClass(type,term){
  const [first,second,...tail]=term.split(' ');
  if(!Object.hasOwn(kinds,type)||!kinds[type].has(first)||type===first||multiple.test(term))return false;
  if(!second)return !['בית','חברת'].includes(first);
  return !tail.length&&nominalLabel(second)&&!states.has(second)&&
    !following.has(second)&&!['של','את'].includes(second);
}
const titleVerb=set('רשאי חייב מוסמך זכאי רשאית חייבת מוסמכת זכאית נדרש נדרשת');
const parentKind=set('יחיד עצמאי מאמץ ביולוגי טבעי שכול אומן');
const generalParty=set('אדם גורם צד גוף');
const modality={
  רשאי:['מותר','אין רשות'],רשאית:['מותר','אין רשות'],
  מותר:['מותר','אין רשות'],אסור:['אסור','אין איסור'],
  מוסמך:['יש סמכות','אין סמכות'],מוסמכת:['יש סמכות','אין סמכות'],
  זכאי:['יש זכאות','אין זכאות'],זכאית:['יש זכאות','אין זכאות'],
  חובה:['חובה','אין חובה'],חייב:['חובה','אין חובה'],חייבת:['חובה','אין חובה']
};

// The named topic of an enactment need not be an event. In particular
// "the provision on X applies" says nothing about whether X happened.
const enactment=new Map([
  ['הוראה','חלה'],['תקנה','חלה'],['הסדר','חל'],['נוסח','חל'],['תיקון','חל'],['חוק','חל']
]);
const matters=set('הלכה תחום נושא עניין');
function applicability(term,value,deny){
  if(!value.constant||value.time||value.actor||value.numeric)return;
  const pair=term.split(' ');
  if(pair.length!==2)return;
  const [subject,verb]=['חל','חלה'].includes(pair[0])?pair.reverse():pair;
  const noun=enactment.has(subject)?subject:subject.replace(/^ה/u,'');
  if(enactment.get(noun)!==verb)return;
  const head=value.type.split(' ')[0];
  if(head!==noun&&!matters.has(head))return;
  const neg=verb==='חלה'?' אינה ':' אינו ';
  return ['ה'+noun,head===noun?' ':' בעניין ',token(value,value.definite),deny?neg:' ',verb];
}

// A period can start or end. A title such as "start of the order"
// leaves open what changed, and does not establish entry into force.
const periodsOfTime=set('שירות תקופה כהונה חכירה שכירות דיון ישיבה מאסר שנה עסקה');
const expiring=set('חכירה כהונה היתר רישיון רשיון תעודה צו');
const endpointVerbs={
  תחילת:['החל','החלה'],סיום:['הסתיים','הסתיימה'],סוף:['הסתיים','הסתיימה'],
  תום:['תם','תמה'],פקיעת:['פקע','פקעה']
};
const eventAgreement=new Map([['חכירה','f'],['דבר','m'],['העתק','m'],['נקודה','f'],['סדרה','f']]);
function explicitEvent(subject,head,noun,timed){
  const g=subject.known?subject.g:eventAgreement.get(subject.type);
  if(!g||subject.constant||subject.time||subject.numeric)return;
  const matches=word=>word===subject.type||subject.typed&&word===subject.definite;
  if(passive.has(noun)&&!property.has(noun)&&matches(head)&&agrees({g},noun))return noun;
  if(!timed||!matches(noun)||!Object.hasOwn(endpointVerbs,head)||!['m','f'].includes(g))return;
  const types=head==='פקיעת'?expiring:periodsOfTime;
  if(types.has(subject.type))return endpointVerbs[head][g==='f'?1:0];
}

// A dangling "on the day" can be supplied by a single calendar
// argument. Require a complete assertion with the same participants
// after removal. "On time" can be a substantive condition.
function datedAssertion(term,args,fields,time,deny,declaration){
  if(!time.calendar||!['תאריך','יום'].includes(time.type)||!fields.length||
     fields.some(p=>!p.known||p.constant||p.numeric)||new Set(fields.map(p=>p.type)).size!==fields.length)return;
  const stem=term.slice(0,term.lastIndexOf(' '));
  const key=stem.replaceAll(' ','_');
  if(time.lookup?.(key)||term.endsWith(' בתאריך')&&time.lookup?.(key+'_ביום')||multiple.test(stem)||
     /(^| )(ביום|בתאריך|במועד|לא|אינו|אינה|אין|טרם)( |$)/u.test(stem))return;
  const one=fields.length===1&&fields[0];
  if(one&&(stem===one.type||stem===one.definite)&&datedActivities.has(one.type)){
    const parts=[token(one,one.definite),deny?' לא ':' ',datedActivities.get(one.type),...adverb(time)];
    return {...words(parts),timeAdverb:time.position,event:true};
  }
  // A second date marker was excluded above, so the grammar is
  // consulted only once for the shorter form.
  const claim=prose(stem,args,deny,declaration);
  if(claim?.timeAdverb===time.position)return claim;
}

// Build from the resolved reading of a symbol, never the source citation.
// Syntax that could make an embedded "or" a connective remains a named
// test. No inferred reading overrides a supplied vocabulary entry.
export function prose(term,arguments_,deny=false,declaration){
  if(!arguments_.length||!term||/[{}()"״׳]|\d{3,}/u.test(term))return null;
  const all=arguments_.map((a,position)=>({...a,position}));
  const times=all.filter(p=>p.time);
  const time=times.length===1&&!times[0].constant?times[0]:null;
  const fields=all.filter(p=>p!==time);
  const one=fields.length===1?fields[0]:null;
  const day=time&&/ (ביום|בתאריך)$/u.test(term);
  const dated=day&&datedAssertion(term,arguments_,fields,time,deny,declaration);
  if(day&&!dated)return null;
  if(dated?.event)return dated;
  // Restore common construct-state articles without splitting opaque
  // identifiers into guessed words.
  term=term.replace(portfolio,'$1שר ה$2');
  const [first,second,...rest]=term.split(' ');
  const verb=(actor,t,past=false)=>[token(actor,actor.definite),' ',
    deny?(past?'לא ':negative[actor.g]+' '):'',t];
  const finish=parts=>{
    if(dated){
      const original=parts.filter(p=>typeof p!=='string');
      const revised=dated.parts.filter(p=>typeof p!=='string'&&p.position!==time.position);
      return original.length===revised.length&&original.every((p,i)=>
        p.position===revised[i].position&&p.text===revised[i].text)?dated:null;
    }
    return {...words([...parts,...adverb(time)]),timeAdverb:time?.position};
  };
  if(!day&&one&&second&&!rest.length){
    const event=explicitEvent(one,first,second,time);
    if(event){
      // Do not collapse distinct declarations with and without the article.
      const bare=event===second?one.type+' '+event:first+' '+one.type;
      if(term!==bare&&one.lookup?.(bare.replaceAll(' ','_')))return null;
      return {...finish(verb(one,event,true)),event:true};
    }
  }
  const positive=parts=>deny?null:finish(parts);
  const actors=fields.filter(p=>p.actor);
  const actor=actors.length===1?actors[0]:null;
  const context=fields.filter(p=>p!==actor);
  if(time&&one){
    const applicable=applicability(term,one,deny);
    if(applicable)return finish(applicable);
  }
  if(declaration&&fields.length===2&&!multiple.test(term)&&fields.every(p=>!p.constant)){
    const relation=relationship(term,fields,deny,declaration);
    if(relation)return finish(relation);
  }
  if(one&&!one.constant&&officeBearer.has(one.key)&&one.definite!==term&&office(term))
    return finish([token(one,one.definite),' ',deny?negative[one.g]:copula[one.g],' ',term]);
  if(one&&!one.constant&&officeBearer.has(one.key)&&first==='ממונה'&&second==='על'&&
     rest.length&&!multiple.test(term)&&one.definite!=='הממונה'&&nominalLabel(rest.join(' ')))
    return finish(verb(one,term.replace(/ על ביצוע$/u,' על הביצוע')));
  if(one&&!one.constant&&one.actor&&one.type!==term&&
     (one.type==='אדם'&&personalClasses.has(term)||institutionalClass(one.type,term)))
    return finish([token(one,one.definite),' ',deny?negative[one.g]:copula[one.g],' ',term]);
  if(one?.known&&!one.constant&&!one.numeric&&!one.time&&
     (first===one.type||first===one.definite)&&second&&!rest.length&&
     (attributes.has(second)||property.has(second)&&!following.has(second))&&agrees(one,second)){
    if(second==='טבעי'&&first==='אדם')
      return finish([token(one,one.definite),deny?' אינו ':' הוא ',term]);
    return finish(verb(one,second));
  }
  // The head names one field and the trailing preposition opens a
  // place for the other. Neither declaration order nor gender assigns
  // the direction of a relationship between two similar participants.
  if(fields.length===2&&!rest.length&&subjectPrepositions.has(second)&&
     fields[0].type!==fields[1].type&&fields.every(p=>!p.constant&&!p.time&&!p.numeric)){
    const subject=fields.find(p=>concerning.has(p.type)&&(p.type===first||p.definite===first));
    const object=fields.find(p=>p!==subject);
    if(subject&&object.known&&!object.type.includes(' ')){
      const about=subject.g==='f'?'נוגעת':'נוגע';
      return finish([...verb(subject,about),' ',token(object,object.prep('ל'))]);
    }
  }
  // A generic person may be the licensee in "may grant a licence".
  // In the absence of an identified office state the modality and the
  // scope separately. Negating a duty never creates a prohibition.
  if(Object.hasOwn(modality,first)&&second?.startsWith('ל')&&!multiple.test(term)&&
     !['לא','לו','לה','להם','לפי','ללא','לעניין','לגבי'].includes(second)&&
     !fields.some(p=>p.constant||p.time||p.numeric)&&fields.length<=3&&
     (!actor||generalParty.has(actor.type)&&!roleNames.has(actor.definite.slice(1)))){
    // A post can be the complement of relinquishing office. Other
    // actions concerning the same post can be performed by a third party.
    if(one&&['כהונה','משרה','תפקיד'].includes(one.type)&&
       ['להתפטר','לפרוש'].includes(second)&&(!rest.length||rest.length===1&&rest[0]==='בכתב'))
      return finish([modality[first][Number(deny)],' ',second,' מן ',token(one,one.definite),...rest.map(t=>' '+t)]);
    const scope=fields.length?[' לעניין ',...enumerate(fields,'')]:[];
    return finish([modality[first][Number(deny)],' ',[second,...rest].join(' '),...scope]);
  }
  if(actor&&generalParty.has(actor.type)&&titleVerb.has(first)&&
     !roleNames.has(actor.definite.slice(1))&&second)return null;
  if(appointment.has(first)){
    if(one?.person&&!one.constant&&authority.has(second)&&one.definite!==second&&!rest.length)
      return finish([second,deny?' לא ':' ',first,' ',token(one,one.prep('את'))]);
    return null;
  }
  // A parent and an order use the same unvocalised form. Likewise
  // "permanent service" and "decided" can begin with the same word.
  if(first==='הורה'&&one?.person&&!one.constant&&(!second||parentKind.has(second)&&!rest.length))
    return finish([token(one,one.definite),deny?' אינו ':' הוא ',term]);
  if(first==='הורה'&&!['על','לו','לה','להם','להן','בכתב'].includes(second)||
     first==='קבע'&&(!second||['עד','מעל','מתחת'].includes(second)))return null;
  if(actor&&actor.g==='m'&&actor.person&&!actor.constant&&classifiers.has(first)&&
     titleVerb.has(second)&&agrees(actor,second)&&rest[0]?.startsWith('ל')&&
     fields.length===1&&!multiple.test(term)){
    const role='ה'+first;
    if(actor.definite!==role)return null;
    return finish(verb(actor,[second,...rest].join(' ')));
  }
  if(classifiers.has(first)&&titleVerb.has(second))return null;
  // "עד" may introduce an upper bound rather than describe a witness.
  // Likewise, in "חדל תנאי" it is the condition that has ceased.
  if(first==='עד'&&second||first==='חדל'&&second&&!/^[למ]/u.test(second))return null;
  if(first==='עד'&&!second&&one?.person&&!one.constant&&one.type!==first)
    return finish([token(one,one.definite),' ',deny?negative[one.g]:copula[one.g],' עד']);
  if(!multiple.test(term)&&fields.length===2){
    const value=fields.find(p=>p.constant);
    const property=value&&attribute(term,fields,deny);
    if(property)return finish(property);
    // A possessive suffix alone is insufficient. The second field must
    // actually name the attribute, e.g. a type or a type of document.
    if(value&&!second){
      const owner=fields.find(p=>!p.constant&&p.known&&!p.numeric&&!p.time);
      const type=first==='סוגו'||first==='סוגה'||first==='מסוג'?'סוג':
        first==='מינו'||first==='מינה'?'מין':null;
      if(owner&&type&&(value.type===type||value.type===type+' '+owner.type))
        return finish([type,' ',token(owner,owner.definite),deny?' אינו ':' הוא ',token(value,value.definite)]);
    }
    // The label itself can identify the possessor without an inferred
    // actor. Neither the position of the field nor its gender suffices.
    if(first&&second==='של'&&!rest.length&&!value){
      const main=fields.filter(p=>p.type===first&&!p.actor);
      const other=fields.find(p=>p!==main[0]);
      if(main.length===1&&other.known)
        return finish([token(main[0],main[0].definite),deny?' '+negative[main[0].g]+' ':' ',
          token(other,other.prep('של'))]);
    }
    if(actor&&actor.g==='m'&&!actor.constant&&!context[0].constant){
      const obj=context[0], key=term==='יושב ראש'?'יושב_ראש':first;
      if(Object.hasOwn(holders,key)&&holders[key].has(obj.key)&&
          (!second||term==='יושב ראש'||!rest.length&&(second===obj.type||second===obj.definite))){
        return finish([token(actor,actor.definite),deny?' אינו ':' הוא ',key.replace('_',' '),' ',token(obj,obj.definite)]);
      }
      if(second==='של'&&!rest.length&&actorRole.has(first)&&obj.known&&first!==actor.type)
        return finish([token(actor,actor.definite),deny?' אינו ':' הוא ','ה'+first+' של ',token(obj,obj.definite)]);
    }
  }
  if(!first||/(^| )(בעניין|לעניין|לפני|לפי|אחרי|עד|מאת|בעקבות|לשם|טרם|מעל|ללא|בפני|במסגרת|בשל|בידי|הוא|של|את|בנוגע|לתקופת)$/u.test(term)||term.length>90||fields.some(p=>p.constant)&&first!=='סוג')return null;
  // When the role itself is named by the predicate it supplies the
  // subject or complement. Keep the original order of all other words.
  if(!deny&&fields.length===2&&!multiple.test(term)){
    if(first==='סוג'&&second&&!rest.length){
      const subject=fields.find(p=>!p.constant&&(p.type===second||p.definite===second));
      const value=fields.find(p=>p!==subject);
      if(subject&&value.type.startsWith('סוג '))return finish(['סוג ',token(subject,subject.definite),' הוא ',token(value,value.definite)]);
    }
    const [a,b]=fields;
    for(const [main,other] of [[a,b],[b,a]]){
      if(!main.known||!other.known||main.type===other.type||main.constant||other.constant)continue;
      if(first===main.type&&!rest.length&&(second==='ב'+other.type||second==='ל'+other.type))
        return finish([token(main,main.definite),' ',token(other,other.prep(second[0]))]);
      if(first===main.type&&second==='של'&&rest.length===1&&rest[0]===other.type)
        return finish([token(main,main.definite),' ',token(other,other.prep('של'))]);
    }
  }
  if(one?.person&&!one.constant&&first.startsWith('ה')&&classifiers.has(first.slice(1))&&!second&&one.definite!==first)
    return finish([token(one,one.definite),' ',deny?negative[one.g]:copula[one.g],' ',term]);
  if(one&&!one.constant&&one.known&&!one.numeric&&!one.actor&&!one.time){
    // A noun repeated in its own description is a classification,
    // not a pair of references to two things of the same type.
    if(first===one.type&&second&&!rest.length&&!suffix(second)&&!passive.has(second)&&!active.has(second)&&
        !property.has(second)&&!states.has(second)&&!modals.has(second)&&
        (classified.has(one.type)||['עסק','אזור','צו','נייר','חשבון'].includes(one.type)))
      return finish([token(one,one.definite),' ',deny?negative[one.g]:copula[one.g],' ',term]);
    if(neutral.has(first)&&['חל','חלה','חלים','חלות'].includes(second)&&!rest.length)
      return finish([first,' ',deny?'לא ':'',second,' ',token(one,one.prep('על'))]);
    if(first===one.type&&second&&suffix(second)&&!multiple.test(term))
      return positive([token(one,one.definite),' ',[second,...rest].join(' ')]);
    if(places.has(first)&&second&&['פעולה','מעשה','עסקה','מינוי','הצבעה','רכישה','שימוש'].includes(one.type)&&!multiple.test(term))
      return finish([...verb(one,one.g==='f'?'נעשתה':'נעשה',true),' ',term]);
    if(Object.hasOwn(kinds,one.type)&&kinds[one.type].has(first)&&one.type!==first&&(!second||!property.has(second)&&!passive.has(second)&&!states.has(second))&&!multiple.test(term)){
      return finish([token(one,one.definite),' ',deny?negative[one.g]:copula[one.g],' ',term]);
    }
  }
  if(multiple.test(term))return null;

  // Keep an explicit subject from the name. The one matching field
  // may follow the predicate in the source (e.g. "the inquiry ended").
  if(passive.has(first)&&second&&!multiple.test(term)&&
     fields.every(p=>!p.constant&&!p.numeric&&!p.time&&p.known)&&
     new Set(fields.map(p=>p.type)).size===fields.length){
    const subject=fields.find(p=>second===p.definite||second===p.type);
    const others=fields.filter(p=>p!==subject);
    const scope=others.length?[' בנוגע ',...enumerate(others,'ל')]:[];
    if(subject&&agrees(subject,first)&&others.length<=2&&(!rest.length||suffix(rest[0])&&
       rest[0]!=='של'&&!others.some(p=>term.includes(p.type))))
      return finish([...verb(subject,first,true),...(rest.length?[' '+rest.join(' ')]:[]),...scope]);
    // The noun in the predicate itself can be the grammatical subject
    // (e.g. a penalty paid in a proceeding). Don't promote the context
    // to that subject, even if it would agree with the verb.
    const noun=eventSubjects.has(second)?second:second.replace(/^ה/u,'');
    const construct=constructs.has(second)&&rest.length;
    const gender=feminine.has(noun)||construct||['הזדמנות','אזהרה','הארכה','שומה','ערובה','ריבית','קצבה'].includes(noun)?'f':'m';
    if(!subject&&others.length<=2&&(eventSubjects.has(noun)||construct)&&
       !others.some(p=>p.type===noun||term.includes(p.definite))&&agrees({g:gender},first)&&
       !rest.some(w=>active.has(w)||passive.has(w)||['לא','אינו','אינה','טרם'].includes(w)))
      return finish([deny?'לא ':'',term,...scope]);
  }
  // If a person is named only as a participant, an explicit office
  // keeps its subject position, including under negation.
  if(authority.has(first)&&active.has(second)&&!multiple.test(term)&&
     !['הורה','קבע','מונה','התמנה','הוזמן','נבחר'].includes(second)&&fields.length<=2&&
     fields.every(p=>!p.constant&&p.known&&!p.time&&!p.numeric&&
       first!==p.type&&first!==p.definite&&!term.includes(p.definite))&&
     new Set(fields.map(p=>p.type)).size===fields.length){
    const scope=fields.length?[' בנוגע ',...enumerate(fields,'ל')]:[];
    return finish([first,deny?' לא ':' ',[second,...rest].join(' '),...scope]);
  }
  if(time&&one?.actor&&!one.constant&&(actorRole.has(first)||first==='חבר')&&one.type!==first&&
     (second==='במועד'||second==='בתאריך')&&!rest.length)
    return finish([token(one,one.definite),' ',deny?negative[one.g]:copula[one.g],' ',first]);

  if(one?.person&&!one.constant&&one.g==='m'&&term==='חדל לכהן')
    return finish(verb(one,term,true));
  if(actor?.person&&!actor.constant&&actor.g==='m'&&context.length===1&&!context[0].constant){
    const item=context[0];
    if(term==='חדל לכהן'&&['משרה','תפקיד'].includes(item.type))
      return finish([...verb(actor,term,true),' ',token(item,item.prep('ב'))]);
    if(term==='הורשע'&&item.type==='עבירה')
      return finish([...verb(actor,term,true),' ',token(item,item.prep('ב'))]);
    if(first==='הודיע'&&second==='על'&&rest.length&&item.known&&
       !item.actor&&!item.numeric&&!item.time&&!term.includes(item.definite))
      return finish([...verb(actor,term,true),' בנוגע ',token(item,item.prep('ל'))]);
  }

  // A date or a measurement is an argument, not punctuation at the end
  // of a condition. The term must name the matching kind of quantity.
  const unit=first==='שכר'||first==='שטח'||first==='אורך'||first==='גיל'||first==='מספר'||first==='מניין'||first==='סכום'||first==='שיעור'||
    first==='עלות'||first==='גובה'||first==='שווי'||first==='כמות'||first==='משך';
  if(unit&&fields.filter(p=>p.numeric).length===1&&fields.length<=2){
    const amount=fields.find(p=>p.numeric),other=fields.find(p=>p!==amount);
    if(!other||!other.numeric&&other.known){
      if(!other&&(fields[0].type===term||fields[0].definite===term))return null;
      const same=other&&!rest.length&&(second===other.type||second===other.definite);
      const label=same?first:term===first&&other?'ה'+first:term;
      const vp=first==='כמות'||first==='עלות'?'היא':'הוא';
      const spec=other?[same?' ':' של ',token(other,other.definite)]:[];
      return finish([label,...spec,' ',deny?(vp==='היא'?'אינה':'אינו'):vp,' ',token(amount,amount.definite)]);
    }
  }
  if(time&&['מועד','יום','תאריך'].includes(first)&&second&&fields.length<=1&&!deny&&
     !['בתוך','לפני','אחרי','חל','עד','קובע','אחר','תחילה','ראשון','אחרון','קודם'].includes(second)){
    const qualifier=one?(second===one.type||second==='ה'+one.type?
      [first+' ',token(one,one.definite),rest.length?' '+rest.join(' '):'']:
      [term+' של ',token(one,one.definite)]):[term];
    return words([...qualifier,' הוא ',token(time,time.definite)]);
  }
  if(time&&!fields.length){
    if(passive.has(first)||active.has(first)||first==='חל'||first==='חלה'||first==='יש'||first==='אין'||
       first==='נדרש'||first==='נדרשת'||first==='ניתן'||property.has(second))
      return positive([term]);
    if(first==='לפני'||first==='לאחר'||first==='אחרי'||first==='בתוך'||first==='עד')
      return deny?null:words([token(time,time.definite),' חל '+term]);
  }
  if(one&&!one.constant&&one.known&&!one.time){
    if(first===one.type||first===one.definite){
      if(second&&(property.has(second)&&agrees(one,second)||one.actor&&(states.has(second)||active.has(second))||passive.has(second)&&agrees(one,second)||second==='הוא'||second==='היא'))
        return positive([token(one,one.definite),' ',[second,...rest].join(' ')]);
    }
    if(passive.has(first)&&!one.actor&&!one.numeric&&first!=='הוחלט'&&agrees(one,first)&&suffix(second))
      return finish(verb(one,term,true));
    if((property.has(first)&&suffix(second)||one.actor&&states.has(first)&&first!==one.type)&&!one.numeric&&!one.time&&
       agrees(one,first)&&first!=='במועד'&&
       (!second||!explicitActor.has(second))&&
       !(second&&modals.has(first)&&!second.startsWith('ל'))&&
       !['לפי','לפני','לאחר','בתוך','על','בעת','לשם','עקב','לגבי','בשל','ללא'].includes(first)){
      return finish(verb(one,term));
    }
    if(one.actor&&one.g==='m'&&active.has(first)&&(!second||!explicitActor.has(second)))
      return finish(verb(one,term,true));
    if((one.person||['גורם','צד'].includes(one.type))&&!states.has(first)&&classifiers.has(first)&&first!==one.type&&
       !(first==='שר'&&second&&!['ממונה','אחראי','מוסמך'].includes(second)&&!office(term))&&
       (!second||!['לא','או','לפי','אינו','לאחר','את'].includes(second))){
      return finish([token(one,one.definite),' ',deny?negative[one.g]:copula[one.g],' ',term]);
    }
  }

  if(actor&&!actor.constant&&actor.g==='m'&&context.length===1&&!second&&Object.hasOwn(transitive,first)){
    const [prep,objects]=transitive[first],item=context[0];
    if(objects.has(item.key))return finish([...verb(actor,term,active.has(first)),' ',token(item,item.prep(prep))]);
  }
  if(actor&&!actor.constant&&actor.g==='m'&&context.length===1&&context[0].known&&second&&
     !rest.length&&(second===context[0].type||second===context[0].definite)&&Object.hasOwn(transitive,first)){
    const [prep,objects]=transitive[first],item=context[0];
    if(objects.has(item.key))return finish([...verb(actor,first,active.has(first)),' ',token(item,item.prep(prep))]);
  }
  if(actor&&!actor.constant&&actor.g==='m'&&context.length===1&&context[0].type==='ישיבה'&&second==='בישיבה'&&!rest.length){
    if(first==='חבר'||first==='משתתף'||first==='נכח')
      return finish([...verb(actor,first,active.has(first)),' ',token(context[0],context[0].prep('ב'))]);
  }
  if(actor&&!actor.constant&&(!second||!explicitActor.has(second))&&context.length<=2&&
     context.every(p=>!p.constant&&p.known&&!p.time&&!p.numeric)&&!deny){
    const scope=context.length?[' בנוגע ',...enumerate(context,'ל')]:[];
    if(['רשאי','חייב','זכאי','מוסמך','פטור','רשאית','חייבת','זכאית','מוסמכת','פטורה'].includes(first)&&
       second&&/^[למב]/u.test(second)&&agrees(actor,first))
      return finish([...verb(actor,term),...scope]);
    if((first==='חובה'||first==='אסור'||first==='מותר')&&second?.startsWith('ל'))
      return finish([first,' ',token(actor,actor.prep(first==='חובה'?'על':'ל')),' ',[second,...rest].join(' '),...scope]);
    if((active.has(first)||present.has(first))&&actor.g==='m'&&second&&context.length===1&&context[0].context)
      return finish([...verb(actor,term,active.has(first)),' ',token(context[0],context[0].prep('ב')+(context[0].type==='עניין'?' הנדון':''))]);
  }

  if(actor&&actor.person&&context.length===1&&context[0].context&&classifiers.has(first)&&!second&&first!==actor.type)
    return finish([token(actor,actor.definite),' ',deny?negative[actor.g]:copula[actor.g],' ',term,' ',token(context[0],context[0].prep('ב'))]);

  // Independent nominal facts may also be scoped by a subject matter
  // and an instant. Do not assign any one participant an unstated duty.
  const scoped=fields.length<=3&&fields.every(p=>!p.constant&&!p.numeric&&!p.time&&p.known)&&
    new Set(fields.map(p=>p.type)).size===fields.length;
  if(scoped){
    const topic=!fields.length?[]:one?.type==='עניין'?[' ',token(one,one.prep('ב')+' הנדון')]:
      one?.context?[' ',token(one,one.prep('ב'))]:[' בנוגע ',...enumerate(fields,'ל')];
    // Keep the subject before the verb, including an adjective that
    // belongs to the subject. A separate topic is never its object.
    if(one&&['חל','חלה'].includes(first)&&neutral.has(second)&&
       !term.includes(one.definite)&&(!rest.length||rest[0]==='על'||rest.length===1&&rest[0].startsWith('ה'))){
      const split=rest[0]==='על';
      const subject=split?second:[second,...rest].join(' ');
      return finish([subject,deny?' לא ':' ',first,...(split?[' '+rest.join(' ')]:[]),...topic]);
    }
    if(second&&duties.has(first)&&!property.has(second)&&!passive.has(second)&&!active.has(second)&&
       !['תחולת','חזקת'].includes(first)){
      const f=['חובת','חובה','אחריות','חבות','הגבלת'].includes(first);
      return finish([deny?(f?'לא חלה ':'לא חל '):(f?'חלה ':'חל '),term,...topic]);
    }
    if(second&&exist.has(first)&&!states.has(second)&&!passive.has(second)&&!active.has(second)&&
       !['או','עם','לא','של','אין','את','הוא','היא','יש'].includes(second)&&
       !['הסכמה','אישור','היתר','צו','הסכם','בקשה','הודעה','החלטה','זכות','הוראה','תשלום','הליך','מינוי','מקום','תביעה','תכנית'].includes(one?.type)&&
       !fields.some(p=>term.includes(p.type)))return finish([deny?'אין ':'יש ',term,...topic]);
    if(occurrences.has(first)&&second&&!property.has(second)&&!active.has(second)&&!passive.has(second)&&
       !fields.some(p=>term.includes(p.type))&&!['הפרה','קיום'].includes(first)){
      const participle=first==='פרסום'||first==='דיווח'||first==='תשלום'||first==='שינוי'||first==='ביטול'?'בוצע ':
        first==='דיון'?'נערך ':first==='התייעצות'||first==='הצבעה'?'התקיימה ':'בוצעה ';
      return finish([deny?'לא ':'',participle,term,...topic]);
    }
    if(second&&!deny&&(participle.has(first)&&!suffix(second)||
       (explicitActor.has(first)||neutral.has(first))&&(states.has(second)||active.has(second)||property.has(second)))&&
       !fields.some(p=>first===p.type||first===p.definite||second===p.type||second===p.definite))
      return finish([term,...topic]);
  }
  // A context is not a grammatical agent. Keep an independent sentence
  // intact, e.g. "the minister approved …", and say where it applies.
  if(!deny&&fields.length&&fields.length<=2&&fields.every(p=>p.context)&&
     (explicitActor.has(first)&&second&&(active.has(second)||present.has(second)||states.has(second))||
     ['יש','אין','ניתן','נדרשת','חל','חלה','אסור','מותר'].includes(first)&&second))
    return finish([...enumerate(fields,'ב'),' ',term]);
  return null;
}

const datedActivities=new Map([
  ['דיון','נערך'],['ישיבה','התקיימה'],['פעולה','נעשתה'],['מעשה','נעשה'],
  ['אירוע','התרחש'],['בחירות','נערכו'],['הצבעה','נערכה'],['עסקה','נעשתה']
]);

// The linked predicate supplies a complete assertion. Only its one
// designated time adverb can be expressed by the surrounding bounds.
// A date used as the value of a measurement is not an adverb.
export function eventWords(term,args,position,deny,range=false){
  const field=args[position];
  if(!field?.time||field.constant||args.filter(p=>p.time).length!==1)return null;
  // "Date of the hearing" names the hearing, and the time variable
  // supplies its date. Require an exact match with the other argument.
  if(!range&&args.length===2){
    const item=args[1-position];
    const [head,noun,...extra]=term.split(' ');
    const event=datedActivities.get(item.type);
    if(event&&!item.constant&&!extra.length&&['מועד','יום','זמן','תאריך'].includes(head)&&
       (!noun||noun===item.type||noun===item.definite)){
      const parts=[{position:1-position,text:item.definite},deny?' לא ':' ',event,{position,text:''}];
      return {parts,separator:'',implicit:position};
    }
  }
  if(!range&&!active.has(term)&&!passive.has(term))return null;
  const phrase=prose(term,args,deny);
  if(phrase?.timeAdverb===position&&phrase.parts.at(-1)?.position===position&&phrase.parts.at(-2)===' '&&
     (!deny||phrase.parts.some(x=>typeof x==='string'&&/(^| )(לא|אין)( |$)/u.test(x)))){
    const parts=phrase.parts.slice(0,-2);
    // A state can hold at some instant without holding continuously
    // until the cutoff. Make that existential choice explicit.
    const head=term.split(' ')[0];
    if(!deny&&range&&!phrase.event&&!passive.has(head)&&!active.has(head)&&!occurrences.has(head))
      parts.push(field.g==='f'?' בעת כלשהי':' במועד כלשהו');
    parts.push({position,text:''});
    return {...phrase,implicit:position,parts};
  }
  if(!range||args.length!==2)return null;
  const other=args[1-position];
  if(other.constant||!other.known||other.numeric)return null;
  const [first,second,...rest]=term.split(' ');
  if(!['יום','מועד','תאריך'].includes(first)||rest.length||
     second!==other.type&&second!==other.definite)return null;
  const parts=[first+' ',{position:1-position,text:other.definite},deny?' לא חל':' חל',{position,text:''}];
  return {parts,separator:'',implicit:position};
}

// An explicit field label names a slot of this test. It should not
// assert a person's capacity, particularly inside a negative condition.
// Keep these extra terms out of the lexicon of grammatical subjects.
const positionNames=set(`מאשר מעביר נעבר מסמיך ממנה מתמנה מסלקה תאגיד מבטח מטופל מיוצג מודיע
  שולט נשלט שליח סוחר פקיד מוביל חוכר מחזיק סניגור מורשה חוקר חשוד נאשם דורש נבדק`);
function labelledPositions(args,roles){
  if(!roles||roles.length!==args.length)return;
  const index=new Map();
  for(const p of args){
    if(!p.actor)continue;
    if(!index.has(p.sort))index.set(p.sort,[]);
    index.get(p.sort).push(p);
  }
  const labels=new Map();
  for(const group of index.values()){
    if(group.length<2||group.some(p=>p.constant||roles[p.position][1]!==p.sort))continue;
    if(!group.some(p=>/ [א-ת]׳$/u.test(p.definite)))continue;
    const names=group.map(p=>roles[p.position][0]);
    if(new Set(names).size!==group.length||
      names.some(n=>!roleNames.has(n)&&!positionNames.has(n)))continue;
    for(const [i,p] of group.entries()){
      const field=names[i];
      if(p.definite==='ה'+field||p.definite===p.type+' '+field)continue;
      labels.set(p.position,field);
    }
  }
  return labels;
}

// If there is no valency for this relation, preserve its name as a named
// test, with its participants in declaration order. In particular never
// promote the first of two people to the agent of a verb here.
export function namedTest(term,arguments_,deny,standalone,roles){
  const args=arguments_.map((a,position)=>({...a,position}));
  const name='״'+term+'״';
  // Unknown labels are still references. Where all fields are explicit
  // topics and a single time comes last, attach them to the named test,
  // leaving the time in its adverbial form. A constant, a repeated type
  // or a pair of actors could instead express a directed relationship.
  const time=args.at(-1)?.time?args.at(-1):null;
  const topics=time?args.slice(0,-1):args;
  const simple=topics.length<=2&&args.every(p=>!p.constant&&p.known)&&
    !topics.some(p=>p.time||p.numeric)&&topics.filter(p=>p.actor).length<=1&&
    new Set(topics.map(p=>p.type)).size===topics.length;
  const timed=time&&simple&&
    !/(^| )(לפי|של|בין|ביום|ביום זה|מועד|בתאריך|מיום|מ|עד|לפני|לאחר|תאריך|זמן|אחרי|במועד)$/u.test(term);
  const label=deny?'התנאי '+name+' אינו מתקיים':standalone?'מתקיים התנאי '+name:multiple.test(term)?name:term;
  // Inside an enumerated list the lead already says that these are
  // conditions. In an "if" or a relative clause supply the verb as well.
  // The preposition identifies the topic, never the actor of the label.
  if(simple&&topics.length&&(!time||timed))
    return {...words([deny||standalone?label:name,' לגבי ',...enumerate(topics,''),...adverb(time)],'identifier'),
      timeAdverb:time?.position};
  const parts=timed?[label,...adverb(time)]:[label];
  const details=timed?topics:args;
  if(!details.length)return words(parts,'identifier');
  const labels=labelledPositions(details,roles);
  const list=enumerate(details,'').flatMap(p=>{
    const label=labels?.get(p.position);
    return label?[label+' – ',p]:[p];
  });
  return {...words([...parts,' · ',...list],'identifier'),detailFrom:parts.length};
}

// Use a reference date consistently across the heading and its subordinate
// tests. A local day is not necessarily different from the reference day.
const events=set(`לידה פרישה תשלום מינוי רישום התחלה תחילה סיום בדיקה הגשה מסירה הוצאה אישור פתיחה ביטול פרסום פקיעה
  חתימה העברה הודעה החלטה אירוע מעשה פנייה שינוי פעולה קבלה עסקה`);
const referenceTimes=set('יום תאריך מועד רגע עת זמן בעת ביום נכון_ליום מתי');
// A nominal alternative names an occurrence, not an instruction to
// assign the first person in its signature as the agent. Keep an "or"
// inside a noun phrase inside that one linked label.
export function nominalFact(term){
  const [head,second,...tail]=term.split(' ');
  const stem=constructs.has(head)&&head.endsWith('ת')?head.slice(0,-1)+'ה':head;
  if(!documents.has(stem)&&!occurrences.has(head)&&!events.has(head))return;
  if(!second&&stem!==head||[second,...tail].some(w=>active.has(w)||passive.has(w))||
     states.has(second)||following.has(tail.at(-1)??second)||
     /[()״]|(^| )(אם|אלא|לא|אינו|אינה|וכן|וגם|למעט|ובלבד)( |$)/u.test(term))return;
  const topic=stem!==head&&['החלטה','הודעה','דרישה','בקשה'].includes(stem)&&/(ים|ות)$/u.test(second)&&
    !second.startsWith('ה')&&!explicitActor.has(second)&&!people.has(second);
  const label=topic?[stem,'בעניין',second,...tail].join(' '):term;
  return {label,stem,document:documents.has(stem),event:events.has(stem)};
}

// A repeated "this day" can pick up a more recent date instead. Look
// within the local's own scope, ignoring a mention before "there is a
// day". Use the original nodes, not variable spellings in other scopes.
function interveningDate(body,head,local){
  if(!head.uses?.length||!local.uses?.length)return false;
  let competing=false;
  function visit(node,inside){
    if(!Array.isArray(node))return false;
    if(!inside&&node[0]==='some'&&node[1]===local.variable)inside=true;
    if(inside&&node[0]==='role'){
      if(head.uses.includes(node))competing=true;
      return competing&&local.uses.includes(node);
    }
    return node.some(child=>visit(child,inside));
  }
  return visit(body,local.scope==='witness');
}

export function timeNames(types,bindings,body){
  const refs=new Map(),introductions=new Map();
  for(const type of new Set(types.filter(t=>temporal.has(t)))){
    const group=bindings.filter(b=>types[b.slot]===type);
    const heads=group.filter(b=>b.scope==='head');
    if(heads.length!==1||group.length<2)continue;
    const day=type==='תאריך'||type==='יום';
    if(day&&types.some(t=>t!==type&&(t==='יום'||t==='תאריך')))continue;
    const noun=day?'יום':type==='עת'?'עת':type==='רגע'?'רגע':'מועד';
    const title=b=>events.has(b.variable)?noun+' ה'+b.variable:null;
    const head=heads[0];
    // Keep a descriptive parameter such as "new day". It can be an
    // output of a calculation rather than the day of a query.
    const v=head.variable;
    const generic=!/^[א-ת][א-ת_]+$/u.test(v)||referenceTimes.has(v);
    const label=v.startsWith(type+'_')?v:type+' '+v;
    refs.set(head.slot,title(head)??(generic?noun+' הייחוס':label.replaceAll('_',' ')));
    for(const b of group){
      if(b===head)continue;
      const named=title(b);
      if(named&&named!==refs.get(head.slot)&&group.filter(e=>title(e)===named).length===1){
        refs.set(b.slot,named);
        introductions.set(b.slot,noun+' '+b.variable);
      }else if(group.length===2&&['some','witness'].includes(b.scope)){
        // A variable called "day" cannot distinguish a "date day".
        if(!referenceTimes.has(b.variable)&&interveningDate(body,head,b))continue;
        refs.set(b.slot,noun+(type==='עת'?' זו':' זה'));
        introductions.set(b.slot,noun+(type==='עת'?' מסוימת':' מסוים'));
      }
    }
  }
  return {refs,introductions};
}

const periods={שנות:'שנים',חודשי:'חודשים',ימי:'ימים',שעות:'שעות',דקות:'דקות'};
const plurals={אדם:'האנשים',צד:'הצדדים',מקרה:'המקרים',גורם:'הגורמים',גוף:'הגופים',
  הליך:'ההליכים',מקום:'המקומות',עובד:'העובדים',חבר:'החברים',מעשה:'המעשים',
  בקשה:'הבקשות',פעולה:'הפעולות',הפרה:'ההפרות',מסמך:'המסמכים',עסקה:'העסקאות',
  אירוע:'האירועים',תאריך:'התאריכים',מועד:'המועדים',רגע:'הרגעים',שנה:'השנים',
  יום:'הימים',חודש:'החודשים',נכס:'הנכסים',פריט:'הפריטים',החלטה:'ההחלטות',
  הצבעה:'ההצבעות',רשות:'הרשויות',קול:'הקולות',עבירה:'העבירות',תיק:'התיקים'};
export const pluralNoun=type=>Object.hasOwn(plurals,type)&&plurals[type];

// The lexical part names what is measured. Only the source supplies
// the signs and the numbers. Every participant except the value remains
// in the same order, including a constant or a repeated field.
export function measure(term,fields){
  if(multiple.test(term)||/[()״]/u.test(term))return;
  const args=fields.slice(0,-1).map((p,position)=>({...p,position}));
  const last=fields.at(-1);
  if(!args.length||args.some(p=>p.constant))return;
  const [first,...words]=term.split(' ');
  let unit=null,label=term;
  if(last.numeric&&words.length&&Object.hasOwn(periods,first)){
    label=words.join(' ').replace(/^וותק/u,'ותק');
    unit=periods[first];
  }else if(!last.time&&(!last.numeric||!['מספר','סכום','גובה','שיעור','כמות','מחיר','שווי','משך','מניין'].includes(first)))return;
  else if(last.time&&!['תאריך','יום','מועד','תחילת','תום'].includes(first))return;
  const parts=[{position:args.length,text:''},...enumerate(args,'ל'),' ',label];
  return {unit,phrase:{parts,implicit:args.length,separator:''}};
}

// Give a generic numeric field a descriptive name from a single positive
// measurement in this ground. A comparison alone cannot tell us its unit.
// Do not borrow a description from inside a choice, negation or quantifier.
const numericFields=set('מספרי מספר מספרים מניין כמות ערך');
const units={חודשי:'חודשי',ימי:'ימי',שנות:'שנות',דקות:'דקות',שעות:'שעות'};
const quantityHeads=set('גיל מספר גובה סכום שיעור שכר כמות עלות מחיר משקל אורך רוחב שטח שווי מניין משך מחזור ממוצע אחוז נפח היקף הון מדד הכנסה');
const spans=set('ימים חודשים שנים שעות דקות');
const boundaries=set('תחילת סוף תום');

// Name the value only after the planner establishes dependence. A
// recognisable noun can supply a construct ("date of …", "number of …").
// Otherwise keep the label intact, separate from its typed arguments.
export function valuePhrase(term,fields,position,{inHeading,adverb,allowOpaque}){
  const field=fields[position];
  const keys=fields.map((p,i)=>({...p,position:i})).filter(p=>p.position!==position);
  if(keys.length>2||new Set(keys.map(p=>p.type)).size!==keys.length)return;
  const [first,second,...rest]=term.split(' ');
  const single=keys.length===1&&keys[0];
  const result=(parts,agreement)=>({
    words:{...words([...parts,{position,text:''}]),implicit:position},agreement
  });
  const lead=text=>adverb?'ב'+text.replace(/^ה/u,''):text;
  let label,agreement=field.g,qualifier='';
  if(field.time){
    if(field.g!=='m')return;
    const unit=['יום','תאריך'].includes(field.type)?'יום':'מועד';
    const date=['יום','מועד','תאריך'].includes(first);
    if((date||first==='ביום'&&single?.time)&&single&&!rest.length&&(!second||second===single.type||second===single.definite||
       single.time&&temporal.has(second.replace(/^ה/u,'')))){
      if(single.time)return result([lead('התאריך המתאים '),token(single,single.prep('ל'))],'m');
      return result([lead(first+' '),token(single,single.definite)],'m');
    }
    if((date||boundaries.has(first))&&second&&!multiple.test(term)&&!active.has(second)&&!passive.has(second)){
      if(second.startsWith('ה')||rest.length)label=term;
      else if(events.has(second)||occurrences.has(second)||/^[א-ת]{2}י[א-ת]ה$/u.test(second))
        label=first+' ה'+second;
      if(label&&boundaries.has(first))label=unit+' '+label;
    }
    // Productive action-noun patterns such as ktiva and hafkada.
    else if(!second&&!active.has(first)&&!passive.has(first)&&
        (events.has(first)||occurrences.has(first)||/^(?:[א-ת]{2}י[א-ת]ה|ה[א-ת]{3}ה)$/u.test(first))){
      label=unit+' ה'+first;
      if(single&&!inHeading&&!single.actor&&!single.document)
        return result([lead(label)+' לעניין ',token(single,single.definite)],agreement);
    }else if(!second&&['נולד','נולדה'].includes(first))label=unit+' הלידה';
  }else if(field.numeric){
    agreement=['כמות','עלות','הכנסה'].includes(first)?'f':'m';
    if(!multiple.test(term)){
      if(!second&&quantityHeads.has(first))label='ה'+first;
      else if(spans.has(first)&&(!Object.hasOwn(units,first)||suffix(second)||
         second.startsWith('מ')&&events.has(second.slice(1)))){
        label='מספר ה'+first;
        if(second)qualifier=' '+[second,...rest].join(' ');
      }else if(quantityHeads.has(first)&&second){
        if(first==='גיל'||suffix(second)||second.startsWith('ב')){
          label='ה'+first;
          qualifier=' '+(first==='גיל'&&spans.has(second)?'ב':'')+[second,...rest].join(' ');
        }else label=term;
      }else label=measuredName(term,true);
    }
  }else if(!second&&single&&field.person){
    const stem=first.replace(/^ה/u,'');
    if(Object.hasOwn(holders,stem)&&holders[stem].has(single.key))
      return result([stem+' ',token(single,single.definite)],agreement);
    if(roleNames.has(stem)&&single.context)
      return result(['ה'+stem+' ',token(single,single.prep('ב'))],agreement);
  }
  if(!label){
    if(!allowOpaque||!field.known||field.constant||field.type.includes(' '))return;
    label=quantityName(field.type)||'ה'+field.type;
    agreement=quantityName(field.type)?'m':field.g;
    qualifier=' לפי ״'+term+'״';
  }
  label=lead(label);
  if(single&&inHeading&&!single.actor&&!single.time)return {words:label+qualifier,agreement};
  if(single&&label.endsWith(' '+single.definite))
    return result([label.slice(0,-single.definite.length),token(single,single.definite),qualifier],agreement);
  const parts=[label];
  for(const key of keys){
    if(!key.time&&(single||key.actor))parts.push(' של ',token(key,key.definite));
    else parts.push(' ',token(key,key.prep(key.context||key.time?'ב':'ל')));
  }
  return result([...parts,qualifier],agreement);
}
function measuredName(term,complete=false){
  const [first,second,...rest]=term.split(' ');
  if(multiple.test(term)||/[()״0-9]/u.test(term))return;
  if(first==='גיל')return 'הגיל'+(second?' '+[second,...rest].join(' '):'');
  if(!second)return;
  if(Object.hasOwn(units,first)&&!suffix(second)){
    if(complete&&rest.length)return 'מספר '+term;
    const noun=second==='ותק'?'וותק':second;
    const definite=noun.startsWith('ה')&&!/^ה[א-ת]{3,}ה$/u.test(noun);
    return 'מספר '+units[first]+' '+(definite?noun:'ה'+noun);
  }
  if(['שנים','חודשים','ימים'].includes(first)&&second.startsWith('מ')&&second.length>2&&!rest.length&&/^מ(ה|פרסום|הגשה|מתן|קבלה|השלמה|סיום|תחילת|לידה|קבלת|מסירה|תום)/u.test(second))
    return 'מספר ה'+first+' שחלפו '+(second==='מהשלמה'?'מההשלמה':second);
  if(quantityHeads.has(first)&&!rest.length&&second.startsWith('ה'))return term;
}

export function quantityNames(plan,lex){
  const proposals=new Map(),claimed=new Set(),conflict=new Set();
  if(plan.tree.op!=='and')return proposals;
  for(const x of plan.tree.parts){
    if(x.op!=='call'||x.args.length<2||x.slots.includes(null)||lex.word(x.call[1]))continue;
    const {sort,slot}=x.args.at(-1);
    if(!numericFields.has(sort)||plan.bindings[slot].scope!=='head')continue;
    const label=measuredName(lex.term(x.call[1]));
    if(!label)continue;
    if(claimed.has(label))conflict.add(label);
    claimed.add(label);
    proposals.set(slot,label);
  }
  // A number that two calls describe may have two unrelated meanings.
  // Require a single naming occurrence, followed only by comparisons.
  function mentions(x,slot){
    if(x.slots)return x.slots.filter(i=>i===slot).length;
    if(x.parts)return x.parts.reduce((n,t)=>n+mentions(t,slot),0);
    if(x.body&&(x.op==='not'||x.op==='some'||x.op==='every'))return mentions(x.body,slot);
    if(x.op==='compare'&&x.left.op==='role'&&x.right.op==='value')return 0;
    return Infinity;
  }
  for(const [slot,label] of proposals){
    if(conflict.has(label)||plan.bindings[slot].uses.length<2||mentions(plan.tree,slot)!==1)
      proposals.delete(slot);
  }
  return proposals;
}
