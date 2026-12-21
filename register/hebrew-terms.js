// Optional vocabulary for books using these conventional Hebrew sort
// names. Grammar and symbols are separate. In particular, a label used
// for a person cannot introduce a person in a case-only declaration.
const lexemes=names=>names.trim().split(/\s+/u);
function classes(nouns,adjectives=''){
  const words={};
  for(const id of lexemes(nouns))words[id]={classNoun:id.replaceAll('_',' ')};
  if(adjectives)for(const id of lexemes(adjectives))words[id]={adjective:id.replaceAll('_',' ')};
  return {words};
}

// Case frames say which field a verb governs. There is no default
// transitive reading for a pair of people, or for a legal case.
const action=(lemma,prep='את',tense='past')=>({verb:{
  lemma,tense,subject:1,complements:[[prep,2]]
}});
const signs=action('חתם','על'), agrees=action('הסכים','ל');
const holds=action('החזיק','ב','present'), attends=action('השתתף','ב');
const executes=action('ביצע'), approves=action('אישר');

export const hebrewTerms={
  nouns:{
    אדם:'m',נכס:'m',מסמך:'m',מקום:'m',פריט:'m',רישיון:'m',צו:'m',הליך:'m',צד:'m',שטר:'m',
    בקשה:'f',הצהרה:'f',ישיבה:'f',פעולה:'f',בדיקה:'f',הודעה:'f',רשות:'f',תקנה:'f',
    יום:'m',שנה:'f',חודש:'m',מועד:'m',תאריך:'m',זמן:'m',שעה:'f',סעיף:'m',פרק:'m',
    תפקיד:'m',עניין:'m',נושא:'m',מסלול:'m',אופן:'m',מקור:'m',הוראה:'f',יעד:'m',חיקוק:'m',
    חשבון:'m',רכב:'m',חברה:'f',גוף:'m',גורם:'m',תאגיד:'m',אדם_פרטי:'m',הסכם:'m',
    הצעה:'f',תעודה:'f',תביעה:'f',מועצה:'f',מוסד:'m',חוזה:'m',עסקה:'f',תיק:'m',
    ועדה:{agreement:'f',afterPrefix:'וועדה'}
  },
  frames:{
    אדם:classes(`
      אזרח אזרח_ישראלי תושב תושב_ישראל תושב_חוץ יחיד תאגיד קטין בגיר נער עובד עובד_מדינה
      עובד_ציבור עובד_המשרד עובד_הרשות עובד_סוציאלי מעסיק שוטר סוהר חייל קצין מאבטח אסיר
      חבר חבר_מועצה חבר_ועדה חבר_כנסת יושב_ראש נציג נציג_ציבור נושא_משרה בעל_מניות
      מנהל מנהל_הרשות מבקר מבקר_פנימי מפקח מפקח_מוסמך יועץ פקיד נציב שר שר_המשפטים
      שר_הפנים שר_האוצר שר_הבריאות ראש_הממשלה בעל_רישיון עורך_דין נאמן אפוטרופוס שופט
      רופא רופא_מורשה וטרינר פסיכולוג תובע קאדי ספק
    `,'כשיר רשום מוסמך מורשה פסול ישראלי'),
    גוף:classes(`
      בנק תאגיד תאגיד_בנקאי משרד_ממשלתי רשות רשות_מקומית מועצה מועצה_דתית
      מוסד מוסד_חינוך גוף_ציבורי מבטח איגוד_ערים
    `,'בנקאי ממשלתי ציבורי ביטחוני'),
    גורם:classes(`
      תאגיד יחיד שוטר תושב חברה מפקח מנהל שר יועץ לשכה בנק חבר_מועצה רשות_מקומית
      ספק ספק_גדול חברה_מפעילה
    `,'מוסמך מורשה'),
    רשות:classes('רשות_מקומית רשות_נחל מועצה_מקומית רשות_חינוך עירייה גוף_מוסמך',
      'מקומית מוסמכת מורשית עצמאית'),
    חברה:classes('חברת_דלק חברה_תעשייתית חברת_פיתוח חברת_נמל','ממשלתית ציבורית רשומה שיתופית'),
    תאגיד:classes('בנק חברת_פיתוח חברת_נמל תאגיד_מורשה שותפות אגודה_שיתופית מבטח',
      'בנקאי מוסמך'),
    מוסד:classes('מוסד_מוכר מוסד_חינוך','ציבורי רשמי רגיל דתי מיוחד'),
    מקום:classes('אתר אזור בית_מגורים חדר_ייעודי','ציבורי ביטחוני'),
    מסמך:classes('רישיון רשיון היתר'),
    ועדה:classes('ועדה_רפואית ועדת_ערר ועדת_משמעת ועדה_ממונה'),
    צו:classes('צו_זמני צו_רציפות','בתוקף'),
    נכס:classes('נכס_גרמני נכס_עזוב מקרקעין מיטלטלין קרקע בית_משותף מקרקעין_רשומים',
      'מוסדר עסקי פרטי מוגן עזוב בר_בדיקה'),
    'אדם,ישיבה':{words:{השתתף:attends}},
    'אדם,מסמך':{words:{חתם:signs,מחזיק:holds,מסר:action('מסר')}},
    'אדם,פעולה':{words:{ביצע:executes,הסכים:agrees,אישר:approves,השתתף:attends}},
    'אדם,צו':{words:{קיבל:action('קיבל'),ביצע:executes}},
    'אדם,הליך':{words:{הסכים:agrees}},
    'אדם,בדיקה':{words:{הסכים:agrees}},
    'אדם,בקשה':{words:{הגיש:action('הגיש')}},
    'אדם,מקום':{words:{מחזיק:holds}},
    'אדם,פריט':{words:{מחזיק:holds}},
    'אדם,נכס':{words:{מחזיק:holds}},
    'אדם,רישיון':{words:{מחזיק:holds}},
    'אדם,הצהרה':{words:{חתם:signs}},
    'אדם,הודעה':{words:{חתם:signs}},
    'ועדה,תקנה':{words:{אישרה:approves}},
    'ועדה,מסמך':{words:{אישרה:approves}},
    'רשות,צו':{words:{חתמה:signs}},
    'צד,שטר':{words:{חתם:signs,מחזיק:holds}},
  }
};
