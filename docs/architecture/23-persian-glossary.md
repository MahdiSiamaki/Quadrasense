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
| Campaign lists | فهرست‌های کمپین | |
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
| An import's statuses | بارگذاری‌شده · در صف · کامل‌شده · نیمه‌کامل · تکراری · ناموفق · قرنطینه‌شده · لغوشده · در حال تلاش دوباره | Uploaded, Queued, Completed, Partially completed, Duplicate, Failed, Quarantined, Cancelled, Retrying |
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
| Initial dump | بارگذاری اولیه | The first load, before the daily files |
| Daily marts · Pre-computed table | جدول‌های تجمیعی روزانه · جدول ازپیش‌محاسبه‌شده | |
| Feed · Pipeline · Worker | داده ورودی · خط پردازش · پردازشگر | |
| Measure (a figure) · Baseline · Threshold | سنجه · مبنا · آستانه | |
| Screens (of feed defects) · Clean · Set aside | غربالگری · پاک · کنار گذاشته | Of risk evidence |
| Audited (a run) · Lookup | ممیزی می‌شود · جست‌وجو | |
| Widget groups | نمای کلی و جمعیت · شناخت دستگاه‌ها · تغییر و جابه‌جایی · ریسک و بررسی · کیفیت داده · عملیات داده · ابزارهای تحلیلگر | Overview & Population to Analyst Tools |

A name the product gave - a template's, a standard card's, a widget type's - is translated where it is read and
stored in English, so that a dashboard reads the same to everyone who opens it (ADR-033, Decision 10). A name a person
typed is theirs, in either language, and is never translated.
