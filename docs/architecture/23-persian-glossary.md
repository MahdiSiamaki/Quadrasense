# Persian glossary and style

One name for each thing, everywhere. A translator adds a term here before using it in a second place, and a
term that touches the product's identity or its core domain is the owner's to settle (`22-internationalization.md`).

## Style

- **Persian letters, not Arabic look-alikes**: ی not ي, ک not ك.
- **The zero-width non-joiner (ZWNJ, U+200C)** where Persian writes a half-space: دستگاه‌ها, می‌شود, داده‌ها.
- **Persian punctuation**: ، ؛ ؟ and «guillemets» for quotation.
- **Plain, professional register**: no literary or bureaucratic Persian. The interface addresses the person
  politely without ceremony (لطفاً, not خواهشمند است).
- **Short labels.** A button is a verb or a noun, not a sentence.
- **Mixed text** keeps the English term in Latin script and isolates it (`<bdi>`), so punctuation lands on
  the right side.

## Kept in English

Product, standards and technical names that Persian-speaking engineers already use as they are:

Quadrasense, PI, API, SDK, CLI, JSON, CSV, XML, URL, OAuth, SMS, SMPP, HTTP, HTTPS, TLS, SIM, eSIM, eUICC,
MSISDN, IMSI, IMEI, IMEI-SV, TAC, ICCID, EID, GSMA, OTA, LTE, 5G, NR, NTN, LPWAN, VoLTE, ClickHouse,
PostgreSQL, Prometheus, Excel, Shahkar (شاهکار where it stands alone in Persian prose).

Where one needs explaining, a Persian tooltip carries it.

## Terms

| English | Persian | Notes |
|---|---|---|
| Dashboard | داشبورد | |
| Devices | دستگاه‌ها | The device catalogue: models by TAC |
| Handset | گوشی | A physical device in the field |
| Explorer | کاوشگر | |
| Planning (navigation) | برنامه‌ریزی | The short form where space is tight |
| Network planning (page) | برنامه‌ریزی شبکه | |
| Risk signals | نشانه‌های ریسک | "سیگنال" would read as radio signal |
| Imports | ورود داده | Import Center: مرکز ورود داده |
| Data quality | کیفیت داده | |
| Help | راهنما | |
| Settings | تنظیمات | |
| Appearance | ظاهر | |
| Language | زبان | Each language is offered by its own name: English, فارسی |
| Theme | پوسته | Light: روشن · Dark: تیره · System: هماهنگ با سیستم |
| Typeface | قلم | Typefaces keep their names (Inter, IBM Plex Sans) |
| Text size · weight | اندازه متن · وزن متن | Light نازک · Regular معمولی · Medium نیمه‌پررنگ |
| Line spacing | فاصله خطوط | Tight فشرده · Relaxed باز |
| Density | تراکم | Compact فشرده · Comfortable راحت |
| Corners | گوشه‌ها | Square تیز · Round گرد |
| Accent colour | رنگ تأکید | |
| Animation | پویانمایی | Full کامل · Reduced کم · None هیچ |
| Users · Roles · Permission | کاربران · نقش‌ها · مجوز | |
| Audit log | گزارش ممیزی | |
| Security | امنیت | |
| API clients | کلاینت‌های API | |
| Device images | تصاویر دستگاه | |
| Settings groups | شخصی · دسترسی · نظارت · یکپارچه‌سازی · کاتالوگ | Personal, Access, Oversight, Integration, Catalogue |
| Reset to defaults | بازگشت به پیش‌فرض‌ها | |
| Insights (navigation group) | تحلیل | |
| Data (navigation group) | داده | |
| Preferences (the account menu) | ترجیحات | The theme and the language, one step from any page |
| Collapse · Expand | جمع کردن · باز کردن | |
| Sign in · Sign out | ورود · خروج | |
| Your profile | نمایه شما | |
| Binding | پیوند | The grain: a number, a SIM and a handset together |
| Subscriber | مشترک | |
| Vendor, Manufacturer | سازنده | Where a manufacturer as GSMA names it stands beside the vendor, it is تولیدکننده (below) |
| Model | مدل | |
| Estimated | تخمینی | On every `uniq()` count |
| Key figures | شاخص‌های کلیدی | |
| Top vendors | سازندگان برتر | |
| Daily change | تغییر روزانه | |
| Device population | جمعیت دستگاه‌ها | |
| Data through (date) | داده تا (تاریخ) | |
| Uploading | در حال بارگذاری | |
| Primary Inventory | موجودی مرجع | |
| Preview | پیش‌نمایش | A feature not finished |
| Filter | فیلتر | Not پالایه: the word people use |
| Username | نام کاربری | |
| Password | رمز عبور | Show نمایش · Hide پنهان کردن · Current فعلی · New جدید · Repeat تکرار · Reset بازنشانی |
| Forgot password | فراموشی رمز عبور | |
| Character (of a password, of the captcha) | نویسه | |
| Two-step sign-in | ورود دومرحله‌ای | |
| Authenticator app · Authentication code | برنامه رمزساز · کد رمزساز | |
| Recovery code · Account recovery | کد بازیابی · بازیابی حساب | |
| Security check (the captcha) | بررسی امنیتی | |
| Email · Text message | ایمیل · پیامک | |
| Administrator (the person to ask) | مدیر سامانه | A role keeps its stored name |
| Lock · Deactivate (an account) | قفل · غیرفعال | |
| Copy · Download | کپی · دانلود | |
| Close · Try again | بستن · تلاش دوباره | |
| Loading | در حال دریافت داده | Not بارگذاری, which is an upload here |
| Reference (of an error) | شناسه پیگیری | What a person quotes when they report it |
| Previous · Next · page 2 of 53 | قبلی · بعدی · صفحه ۲ از ۵۳ | |
| Share | سهم | Of a total |
| Points (of share) | واحد درصد | The difference of two percentages |
| Added · Removed · Net | اضافه‌شده · حذف‌شده · خالص | |
| SIM change · Handset change | تعویض سیم‌کارت · تعویض گوشی | |
| New (no earlier figure) | جدید | |
| Unknown device | دستگاه ناشناس | A row with no handset |
| Unknown TAC · Unregistered TAC | کد TAC ناشناس · کد TAC ثبت‌نشده | «کد» first: an isolate takes its direction from the first letter |
| Not stated | ذکر نشده | A blank in the GSMA record |
| Other (a group) | سایر | |
| Device (counted) | دستگاه | |
| Assessable | قابل ارزیابی | Of a capability the records can answer for |
| Show detail · Hide detail | نمایش جزئیات · پنهان کردن جزئیات | |
| An import's statuses | بارگذاری‌شده · در صف · کامل‌شده · نیمه‌کامل · تکراری · ناموفق · قرنطینه‌شده · لغوشده · در حال تلاش دوباره · در انتظار تصمیم | Uploaded, Queued, Completed, Partially completed, Duplicate, Failed, Quarantined, Cancelled, Retrying, Held |
| An import's stages | اعتبارسنجی · خواندن · یکدست‌سازی · حذف تکراری‌ها · غنی‌سازی · ورود داده · تجمیع · نهایی‌سازی | Validating to Finalizing |
| Calendar (to pick a day) | تقویم | |
| Today · Clear | امروز · پاک کردن | Of a date |
| Previous month · Next month | ماه قبل · ماه بعد | |
| Year/month/day | سال/ماه/روز | In an empty date field, in the order a date is written |
| First day allowed · Last day allowed | اولین روز مجاز · آخرین روز مجاز | |
| Thousand · Million · Billion (short figures) | هزار · میلیون · میلیارد | Where English has K, M and B |
| Gregorian (date) | میلادی | Beside a Jalali date where there is no hover |
| Jalali (date) | شمسی | The calendar readers use; خورشیدی in formal prose |
| Widget · Add widget | ابزارک · افزودن ابزارک | What a dashboard is made of |
| Template (of a dashboard) · Make my own copy | قالب · ساخت نسخه خودم | |
| My dashboards · Shared with me · Everybody else's | داشبوردهای من · به اشتراک گذاشته با من · داشبوردهای دیگران | |
| Share (a dashboard) · Shared | اشتراک‌گذاری · اشتراکی | Not سهم, which is a share of a total |
| Can view · Can edit (a grant) | امکان مشاهده · امکان ویرایش | In the share dialog and the switcher alike. Grants: دسترسی‌ها |
| Private · Favourite · Default · Owner | خصوصی · برگزیده · پیش‌فرض · مالک | |
| Edit · Editing | ویرایش · در حال ویرایش | |
| Undo · Redo | برگرداندن · انجام دوباره | |
| Refresh · Refreshed (at a time) | تازه‌سازی · تازه‌شده در | |
| Full screen | تمام‌صفحه | |
| Export · Save image | خروجی · ذخیره تصویر | |
| Duplicate · Rename · Copy of (a name) | تکثیر · تغییر نام · نسخه‌ای از | |
| Discard · Keep editing | صرف‌نظر · ادامه ویرایش | Discard changes: صرف‌نظر از تغییرات |
| Configure (a widget) | تنظیم | |
| Range (of days) · All available days | بازه · همه روزهای موجود | |
| Count breakdowns by · Counted by | شمارش تفکیک‌ها بر اساس · شمارش بر اساس | |
| Network-wide | کل شبکه | A widget the dashboard's filters do not reach |
| Own view | نمای مستقل | A widget that sets its own count, range or filters |
| Fixed rule window | بازه ثابت قاعده | A risk rule's own days, whatever the range |
| Current population | جمعیت فعلی | Counted today, whatever the range |
| Size: small · medium · large · full width | اندازه: کوچک · متوسط · بزرگ · تمام‌عرض | |
| Move up · down · to the start · to the end | انتقال به بالا · پایین · آغاز · پایان | |
| Manufacturer (as GSMA names it) | تولیدکننده | Beside Vendor (سازنده) where the two differ, as in a widget's settings |
| Delivery · Delivered day · Running total | تحویل · روز تحویل‌شده · مجموع تجمعی | Of the daily files |
| Counting method | روش شمارش | How Network planning assigns numbers to classes |
| Initial dump | بارگذاری اولیه | The first load, before the daily files |
| Daily marts · Pre-computed table | جدول‌های تجمیعی روزانه · جدول ازپیش‌محاسبه‌شده | |
| Feed · Pipeline · Worker | داده ورودی · خط پردازش · پردازشگر | |
| Measure (a figure) · Baseline · Threshold | سنجه · مبنا · آستانه | |
| Screens (of feed defects) · Clean · Set aside | غربالگری · پاک · کنار گذاشته | Of risk evidence. The verb is two words (کنار گذاشته شد); the participle as an adjective is one, as ثبت‌نشده is: سهم کنارگذاشته |
| Audited (a run) · Lookup | ممیزی می‌شود · جست‌وجو | |
| Widget groups | نمای کلی و جمعیت · شناخت دستگاه‌ها · تغییر و جابه‌جایی · ریسک و بررسی · کیفیت داده · عملیات داده · ابزارهای تحلیلگر | Overview & Population to Analyst Tools |
| Approx. | تقریبی | Of a figure; an estimated count (`uniq()`) is تخمینی |
| Dormant · Replaced (counted in) | راکد · تعویض‌شده | "approx. · incl. dormant": تقریبی · با احتساب راکدها |
| Device class | رده دستگاه | PI's own: گوشی هوشمند · گوشی ساده · تبلت · IoT / M2M · پوشیدنی · سایر (Smartphone, Feature phone, Tablet, IoT / M2M, Wearable, Other). A GSMA device type is stored, and shown as stored |
| Device type · Operating system | نوع دستگاه · سیستم‌عامل | As GSMA records them |
| Enriched from GSMA · TAC coverage | غنی‌شده از GSMA · پوشش TAC | |
| Known to GSMA · Not in GSMA | شناخته‌شده در GSMA · ثبت‌نشده در GSMA | Of a TAC or a model |
| Malformed IMEI | کد IMEI نادرست | IMEIهای نادرست as a feed check |
| First seen · Network age · Launch date | اولین مشاهده · عمر در شبکه · تاریخ عرضه | Of a model in the daily files |
| Brand | برند | GSMA's brand name |
| Shaded · Gap · Interpolated (on a chart) | سایه‌خورده · شکاف · میان‌یابی‌شده | A flagged day, week or month; a day not delivered; what a gap is not |
| Overlap (counts that) | هم‌پوشانی دارند | Subscribers counted under two groups |
| Bar · Row (to click) | میله · ردیف | "Click a bar to filter": برای فیلتر کردن، روی یک میله کلیک کنید |
| Feed checks | IMEIهای یک رقم جابه‌جاشده · سیم‌کارت‌های چندشماره‌ای · IMEIهای نادرست · ردیف‌های دستگاه ناشناس | IMEIs shifted by one digit, SIMs with several numbers, malformed IMEIs, unknown-device rows |
| Band list · eUICC records | فهرست باندها · سوابق eUICC | Of the GSMA dataset |
| Proxy (a figure standing in for another) | شاخص جایگزین | |
| Unknown · At least (a duration) | نامعلوم · دست‌کم | |
| Week of (a date) | هفته (تاریخ) | |
| Risk levels | مشاهده · ناهنجاری · نشانه ریسک · الگوی مشکوک · تأییدشده (به دست یک نفر) | Observation, Anomaly, Risk signal, Suspected pattern, Confirmed (by a person) |
| Observed, not proven | مشاهده‌شده، نه اثبات‌شده | What every risk card says of what it lists |
| Not calibrated (a rule) | تنظیم نشده | |
| Before screens · Listed · Counted | پیش از غربالگری · فهرست‌شده · شمرده‌شده | Of risk evidence |
| A rule's capping checks | IMEIهای جابه‌جاشده · سیم‌کارت‌های چندشماره‌ای · IMEIهای نادرست · دستگاه‌های ناشناس | Shorter than the feed checks' names, as the Risk page has them |
| Entity · Timeline | مورد · خط زمانی | A number, a SIM or a handset on a risk list |
| Most frequent TAC in 20 days | پرتکرارترین کد TAC در ۲۰ روز | What a SIM's device type is taken from; an IMEI's is its handset's |
| n/a | ندارد | |
| Out of line (a day) | غیرعادی | A feed check above three times its median |
| Days not delivered | روزهای تحویل‌نشده | |
| Stalled · Paused · Idle | متوقف · معلق · بیکار | Of the import workers |
| File store | مخزن فایل‌ها | Where uploaded originals are kept |
| Stale lease | اجاره کهنه | A job a worker stopped renewing |
| Superseded (an import) | جایگزین‌شده | A day's file a later upload of the same day replaced |
| A query's weight | سبک · متوسط · سنگین · ردشده | Light, moderate, heavy, refused: the Explorer's verdict on a plan |
| Run · Run again · Export CSV | اجرا · اجرای دوباره · خروجی CSV | A card that runs on request |
| Permission matrix · Grant · Deny | ماتریس مجوزها · اعطا · منع | A direct override on an account |
| Integration client · Scope | کلاینت یکپارچه‌سازی · دامنهٔ دسترسی | The actual scope code stays in Latin script |
| Verification code · Recovery code | کد تأیید · کد بازیابی | Copy the digits unchanged |
| Security notice · Audit log | هشدار امنیتی · گزارش ممیزی | Preserve the original incident detail |
| Audit chain · Seal | زنجیرهٔ ممیزی · مهر | The seal sequence is an identifier |
| Viewer · Analyst · Data operator | مشاهده‌گر · تحلیلگر · کاربر عملیات داده | Built-in role labels only |
| Administrator · Auditor | مدیر سامانه · ممیز | Preserve a custom role with the same name |
| Active · Superseded | فعال · جایگزین‌شده | Status of a GSMA catalogue version |
| Archive · Nested archives | بستهٔ فشرده · بسته‌های تودرتو | The uploaded file name retains its spelling |
| Client secret | رمز کلاینت | Of an integration client |
| Web certificate | گواهی وب | Of the address people open. Not گواهینامه, which is a licence or a diploma |
| Network planning · Operator bands | برنامه‌ریزی شبکه · باندهای اپراتور | Band identifiers keep their original form |
| Data quality · Reference days | کیفیت داده · روزهای مرجع | The reference window for a feed check |
| Pair of IMEIs · Radio (of a phone) | جفت IMEI · واحد رادیویی | The two IMEIs of one phone, one for each radio |
| Known · Likely (a pair) | شناخته‌شده · محتمل | Learned for the model, or a pattern common to other models |
| Serial number (in an IMEI) | شماره سریال | The six digits after the TAC. GSMA's word for it |
| SIM slot · Second SIM | جایگاه سیم‌کارت · سیم‌کارت دوم | A tab of Network planning |
| Physical phones | گوشی‌های فیزیکی | Beside گوشی‌ها, which counts IMEIs |
| Current handset | گوشی فعلی | Of a number or a SIM |
| Certain · Likely · Not clear | قطعی · محتمل · نامشخص | How sure the current handset is |
| Swap check | بررسی تعویض | SIM and handset swap: تعویض سیم‌کارت · تعویض گوشی |
| Brand retention | نگهداشت مشتری برندها | Which brands keep their customers: کدام برندها مشتریان خود را نگه می‌دارند |
| Notification | اعلان | Not هشدار, which is an alert or a security notice |
| Held (an import) | در انتظار تصمیم | A file the gate stopped. Import it anyway: با همین وضعیت وارد شود · Refuse the file: رد کردن فایل |
| Usual · Usual range | معمول · محدودهٔ معمول | The middle value of the 28 files before a file |
| Reference month | ماه مرجع | The clean month a risk list is compared with |
| Held as a whole (a risk list) | کل فهرست در ناهنجاری | Every entry stays an anomaly, because the list is much longer than in the reference month |
| New (an entry) | جدید | Not on the list in the last run of an earlier day |
| Few SIMs (a model) | چند سیم‌کارت معدود | A few devices that change their IMEI, not people buying a new model |
| Notes on days | یادداشت روزها | Marks on the charts by day |
| Identifier exports · Allowance | خروجی شناسه‌ها · سهمیه | Files that name numbers, SIMs or handsets. Was Campaign lists: فهرست‌های کمپین remains one kind of them |
| Management (template) · Readiness · IoT fleet | مدیریت · آمادگی · ناوگان IoT | The planning cards and the page that holds them |
| Case · Investigation · Data defect | پرونده · بررسی · ایراد داده | The two kinds of case |
| Open · In progress · Waiting for a second person | باز · در حال بررسی · در انتظار شخص دوم | Where a case stands. «شخص دوم» everywhere, never «نفر دوم» |
| Confirmed · Dismissed · Sent to the operator | تأییدشده · منتفی · ارسال‌شده به اپراتور | |
| Evidence · Working on it | شواهد · مسئول بررسی | Of a case |
| Watched · Stop watching | زیر نظر · پایان نظارت | An identifier somebody follows |
| Machine SIM | سیم‌کارت دستگاه | Made for a modem, a tracker or a meter. Settled in a phone: سیم‌کارت‌های دستگاه در گوشی |
| IMEI class | ردهٔ IMEI | Nothing noted: بدون مورد |
| Leftovers | پیوندهای مانده | Bindings the feed never removed |
| Step · Picture (of links) | گام · تصویر | |
| Two side by side · A list | دو شناسه کنار هم · فهرستی از شناسه‌ها | Tabs of Explorer |
| Official extract | گزارش رسمی | The printed record of one identifier |
| Tag (on a model) | برچسب | Tracker: ردیاب · Payment terminal: کارتخوان |
| Segment (of models) | بخش | A saved filter of the catalogue |
| Vendor names · Counted as | نام سازندگان · شمرده‌شده با نام | |
| Ability (of a model) | قابلیت | LTE, 5G, eSIM, satellite |
| Campaign · Held back · Do not contact | کمپین · گروه شاهد · تماس نگیرید | The tenth that is not contacted is the control group |
| Our bands | باندهای ما | |
| Age (of a phone) | سن گوشی | Since the network first saw it. A model's is that of its GSMA allocation |
| Goal | هدف | Beside a figure |
| Earlier version · Official (a dashboard) | نسخهٔ پیشین · رسمی | |
| Show on a wall | نمایش روی دیوار | |
| What changed · Monthly report | چه تغییر کرد · گزارش ماهانه | |
| Tell me when… | به من خبر بده وقتی… | |
| Look-ups · Worth asking about | جست‌وجوها · جای پرسش دارد | Who looked up which identifier; never «تخلف» |
| Fingerprint (of an identifier) | نشانهٔ رمزشده | What the audit log keeps in its place |
| Access review · Kept | بازبینی دسترسی‌ها · بدون تغییر | |
| Starting set (for a role) | مجموعهٔ آماده | |
| Call (of an API client) | درخواست | |
| What it moves (a GSMA version) | چه چیزی را تغییر می‌دهد | |
| What's new | تازه‌ها | |

A name the product gave - a template's, a standard card's, a widget type's - is translated where it is read and
stored in English, so that a dashboard reads the same to everyone who opens it (ADR-033, Decision 10). A name a person
typed is theirs, in either language, and is never translated.
