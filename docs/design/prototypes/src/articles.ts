import { computed, ref } from 'vue'
import type { NavIconName } from '@/design-system/NavIcon.vue'
import type { IconName } from './parts/Icon.vue'
import { l, stage } from './useStage'

/**
 * Proposal 5: the Help Center's articles, one source for the page, the side panel and the short tips. There is a topic for
 * every module of the sidebar, and for the integration API, the reader's account and administration.
 *
 * Example text, true to how the product counts and judges (ADR-014, ADR-020). Every article has the same five parts, so
 * a reader knows where to look: what it shows, how to use it, how it is worked out, its limits, what is easily misread.
 */
export type Part = 'what' | 'use' | 'how' | 'limits' | 'misread'
export interface Article {
  id: string
  module: string
  title: string
  short: string
  parts: Array<{ id: Part; title: string; text: string[] }>
}

const PARTS: Record<Part, [string, string]> = {
  what: ['What it shows', 'چه چیزی را نشان می‌دهد'],
  use: ['How to use it', 'روش استفاده'],
  how: ['How it is worked out', 'روش محاسبه'],
  limits: ['Limits', 'محدودیت‌ها'],
  misread: ['Easily misread', 'برداشت‌های نادرست رایج'],
}
type Words = [string, string]
const part = (id: Part, ...text: Words[]) => ({ id, title: l(...PARTS[id]), text: text.map((x) => l(...x)) })

export const articles = computed<Article[]>(() => {
  void stage.lang
  return [
    {
      id: 'risk',
      module: 'risk',
      title: l('Risk signals', 'نشانه‌های ریسک'),
      short: l(
        'Numbers, SIMs and handsets whose observed changes are out of line with the rest of the network.',
        'شماره‌ها، سیم‌کارت‌ها و گوشی‌هایی که تغییرات مشاهده‌شدهٔ آن‌ها با بقیهٔ شبکه همخوان نیست.',
      ),
      parts: [
        part('what', [
          'Each rule counts one kind of change, such as SIMs added to one handset in 30 days, and lists what passes its threshold.',
          'هر قاعده یک نوع تغییر را می‌شمارد، مانند سیم‌کارت‌هایی که در ۳۰ روز به یک گوشی اضافه شده‌اند، و موارد بالاتر از آستانه را فهرست می‌کند.',
        ]),
        part('use', [
          'Start at Overview, open a rule’s list, then open an identifier to see its history. You can change the threshold for your own view. The configured one stays as it is.',
          'از نمای کلی شروع کنید، فهرست یک قاعده را باز کنید و سپس برای دیدن تاریخچه، یک شناسه را باز کنید. می‌توانید آستانه را فقط برای نمای خودتان تغییر دهید.',
        ]),
        part(
          'how',
          [
            'Thresholds are cut from the measured data, not guessed. Rows that match a known fault in the daily files are set aside before counting.',
            'آستانه‌ها از داده‌های واقعی به دست آمده‌اند. ردیف‌هایی که با نقص شناخته‌شدهٔ فایل‌های روزانه همخوان‌اند پیش از شمارش کنار گذاشته می‌شوند.',
          ],
          [
            'A level states how strong the evidence is: Observation, Anomaly, Risk signal, Suspected pattern.',
            'سطح، قدرت شواهد را نشان می‌دهد: مشاهده، ناهنجاری، نشانهٔ ریسک، الگوی مشکوک.',
          ],
        ),
        part('limits', [
          'While the daily files carry a known fault, a rule cannot rise above Anomaly. The list then says “held by feed defects”.',
          'تا وقتی فایل‌های روزانه نقص شناخته‌شده دارند، هیچ قاعده‌ای از سطح ناهنجاری بالاتر نمی‌رود. در این حالت فهرست عبارت «نگه‌داشته به سبب نقص داده ورودی» را نشان می‌دهد.',
        ]),
        part(
          'misread',
          ['A level is not a verdict. It never says that anyone did anything.', 'سطح، حکم نیست و هرگز عملی را به کسی نسبت نمی‌دهد.'],
          [
            'A repair shop and a fraudster can look the same: both put many SIMs in one handset.',
            'تعمیرگاه و متقلب ممکن است یکسان دیده شوند: هر دو سیم‌کارت‌های زیادی را در یک گوشی می‌گذارند.',
          ],
        ),
      ],
    },
    {
      id: 'levels',
      module: 'risk',
      title: l('Evidence levels', 'سطح‌های شواهد'),
      short: l('How strong the evidence is, from Observation to Suspected pattern. Never a verdict.', 'قدرت شواهد، از مشاهده تا الگوی مشکوک. این سطح‌ها حکم نیستند.'),
      parts: [
        part('what', [
          'Observation: above the stored floor. Anomaly: out of line. Risk signal: out of line on clean evidence. Suspected pattern: two different signals on one identifier.',
          'مشاهده: بالاتر از حد ذخیره‌سازی. ناهنجاری: ناهمخوان با بقیه. نشانهٔ ریسک: ناهمخوان بر پایهٔ شواهد پاک. الگوی مشکوک: دو نشانهٔ متفاوت روی یک شناسه.',
        ]),
        part('limits', ['Only a person can confirm. The system never sets “Confirmed” itself.', 'تأیید فقط به دست یک نفر انجام می‌شود. سامانه هرگز خودش چیزی را تأیید نمی‌کند.']),
      ],
    },
    {
      id: 'threshold',
      module: 'risk',
      title: l('Thresholds and the stored floor', 'آستانه و حد ذخیره‌سازی'),
      short: l(
        'The list holds what is above the threshold. Counts below the floor are not stored.',
        'فهرست موارد بالاتر از آستانه را نگه می‌دارد. مقادیر کمتر از حد ذخیره‌سازی ذخیره نمی‌شوند.',
      ),
      parts: [
        part('how', [
          'A threshold you type applies to your view only. The configured value is kept with the measurement it came from.',
          'آستانه‌ای که می‌نویسید فقط برای نمای شماست. مقدار تنظیم‌شده همراه با اندازه‌گیری مبنای آن نگهداری می‌شود.',
        ]),
      ],
    },
    {
      id: 'planning',
      module: 'planning',
      title: l('Network planning', 'برنامه‌ریزی شبکه'),
      short: l(
        'What the handsets on the network can use, counted by the numbers that hold them.',
        'قابلیت گوشی‌های شبکه، بر اساس تعداد شماره‌های دارندهٔ آن‌ها.',
      ),
      parts: [
        part('what', [
          'Who a 2G or 3G switch-off strands, which bands and 5G modes are supported, who can use eSIM or satellite, and how the IoT fleet stands.',
          'اثر خاموشی 2G و 3G، باندها و حالت‌های 5G، پشتیبانی از eSIM و ارتباط ماهواره‌ای و وضعیت ناوگان IoT.',
        ]),
        part('use', [
          'Choose a class card to see who is in it. The table below then lists vendors, models or device types of that class, and can be exported.',
          'برای دیدن اعضای هر رده، کارت آن را انتخاب کنید. جدول پایین سازنده، مدل یا نوع دستگاه همان رده را نشان می‌دهد و خروجی دارد.',
        ]),
        part(
          'how',
          [
            'A number’s class is decided by all its active handsets at once. One handset with LTE or 5G makes it ready.',
            'ردهٔ هر شماره با همهٔ گوشی‌های فعال آن تعیین می‌شود. وجود یک گوشی LTE یا 5G برای آمادگی کافی است.',
          ],
          [
            'Every share is of the numbers holding a handset at this delivery. Handsets are distinct IMEIs and estimated, within about 0.5%.',
            'مبنای همهٔ سهم‌ها، شماره‌های دارای گوشی در این تحویل است. تعداد گوشی‌ها تخمینی و با خطای حدود ۰٫۵٪ است.',
          ],
        ),
        part('limits', [
          'The GSMA catalogue has no VoLTE field. A handset with LTE is not shown to have VoLTE, so voice after a 3G switch-off cannot be assessed from this data.',
          'فهرست GSMA فیلدی برای VoLTE ندارد. پشتیبانی از LTE برای تشخیص VoLTE کافی نیست و با این داده‌ها نمی‌توان وضعیت تماس صوتی بعد از خاموشی 3G را ارزیابی کرد.',
        ]),
        part('misread', [
          '“Not assessable” is not “exposed”. What a record does not state is unknown, never “no”.',
          '«ارزیابی‌ناپذیر» به معنای «در معرض قطع» نیست. موارد ذکرنشده نامعلوم‌اند و به معنای نبود قابلیت نیستند.',
        ]),
      ],
    },
    {
      id: 'binding',
      module: 'counting',
      title: l('Bindings, SIMs and handsets', 'پیوند، سیم‌کارت و گوشی'),
      short: l(
        'A binding is one number, one SIM and one handset together. One subscriber can hold several.',
        'پیوند یعنی یک شماره، یک سیم‌کارت و یک گوشی با هم. یک مشترک می‌تواند چند پیوند داشته باشد.',
      ),
      parts: [
        part('what', [
          'Every figure names its unit: bindings, subscribers (numbers), SIMs or handsets. One vendor can have four different right answers.',
          'هر عدد واحد خود را دارد: پیوند، مشترک (شماره)، سیم‌کارت یا گوشی. برای یک سازنده چهار پاسخ درست و متفاوت وجود دارد.',
        ]),
        part(
          'how',
          ['Rows with no handset are left out of every count and shown only on Data quality.', 'ردیف‌های بدون گوشی در هیچ شمارشی نمی‌آیند و فقط در کیفیت داده نشان داده می‌شوند.'],
          ['Distinct counts marked “estimated” are within about 0.5%.', 'شمارش‌های یکتای دارای نشان «تخمینی» حدود ۰٫۵٪ خطا دارند.'],
        ),
        part('misread', [
          'Shares of subscribers can add up to more than 100%: one person may own two handsets.',
          'مجموع سهم مشترکان ممکن است از ۱۰۰٪ بیشتر شود، چون یک نفر می‌تواند دو گوشی داشته باشد.',
        ]),
      ],
    },
    {
      id: 'freshness',
      module: 'counting',
      title: l('How current the data is', 'تازگی داده'),
      short: l(
        'The last day whose file was imported. Days that were not delivered show as gaps and are never filled in.',
        'آخرین روزی که فایل آن وارد شده است. روزهای تحویل‌نشده به شکل فاصلهٔ خالی دیده می‌شوند و هرگز پر نمی‌شوند.',
      ),
      parts: [
        part('what', [
          'Every page that counts the network shows this date. It is the date of the data, not of your visit.',
          'هر صفحه‌ای که شبکه را می‌شمارد این تاریخ را نشان می‌دهد. این تاریخ مربوط به داده است، نه زمان بازدید شما.',
        ]),
        part('limits', [
          'Risk signals and planning figures are worked out after the import and can be behind it. The page then says so.',
          'نشانه‌های ریسک و آمار برنامه‌ریزی پس از ورود داده محاسبه می‌شوند و ممکن است عقب‌تر باشند. در این حالت صفحه آن را اعلام می‌کند.',
        ]),
      ],
    },
    {
      id: 'logs',
      module: 'monitoring',
      title: l('Operational logs', 'لاگ‌های عملیاتی'),
      short: l('Every request and service event the API recorded, across restarts.', 'همهٔ درخواست‌ها و رویدادهای سرویس که API ثبت کرده است، با وجود راه‌اندازی‌های دوباره.'),
      parts: [
        part('use', [
          'Choose a time range, then narrow it by severity, route or status. A row opens its details and the audit entries of the same request.',
          'بازهٔ زمانی را انتخاب کنید و سپس با شدت، مسیر یا وضعیت محدودش کنید. هر ردیف جزئیات و رویدادهای ممیزی همان درخواست را باز می‌کند.',
        ]),
        part('limits', ['An export holds at most 10,000 events.', 'هر خروجی حداکثر ۱۰٬۰۰۰ رویداد دارد.']),
      ],
    },
    {
      id: 'dashboards',
      module: 'dashboards',
      title: l('Dashboards', 'داشبوردها'),
      short: l('Cards over the same data: ready templates, and the dashboards you make from them.', 'کارت‌هایی روی یک دادهٔ مشترک: قالب‌های آماده و داشبوردهایی که از آن‌ها می‌سازید.'),
      parts: [
        part('use', [
          'Make your own copy of a template to change it. Unit, range and filters stay in the address, so a link shows a colleague the same view.',
          'برای تغییر یک قالب، نسخهٔ خودتان را از آن بسازید. واحد، بازه و فیلترها در نشانی صفحه می‌مانند و پیوند آن همان نما را به همکارتان نشان می‌دهد.',
        ]),
        part('limits', ['The range counts back from the last day in the data, not from today.', 'بازه از آخرین روز داده به عقب شمرده می‌شود، نه از امروز.']),
      ],
    },
    {
      id: 'devices',
      module: 'devices',
      title: l('Devices and new models', 'دستگاه‌ها و مدل‌های جدید'),
      short: l('Every device model seen on the network, and the models seen for the first time.', 'همهٔ مدل‌های دیده‌شده در شبکه و مدل‌هایی که برای نخستین بار دیده شده‌اند.'),
      parts: [
        part('misread', [
          '“First seen” is the day a model first appeared in a daily file. It is not its launch date.',
          '«اولین مشاهده» روزی است که مدل نخستین بار در فایل روزانه آمده و تاریخ عرضهٔ آن نیست.',
        ]),
      ],
    },
  ]
})

/** `icon` is the sidebar's, where the topic is a module of it. `mark` is for the two that are not. Six topics have an example article. */
export const modules = computed<Array<{ id: string; icon?: NavIconName; mark?: IconName; title: string; text: string }>>(() => [
  { id: 'counting', mark: 'book', title: l('Reading the numbers', 'خواندن اعداد'), text: l('Units, estimates, gaps and how current the data is.', 'واحدها، تخمین‌ها، فاصله‌های خالی و تازگی داده.') },
  { id: 'dashboards', icon: 'dashboard', title: l('Dashboards', 'داشبوردها'), text: l('Templates, your own dashboards, widgets and exports.', 'قالب‌ها، داشبوردهای شما، ویجت‌ها و خروجی‌ها.') },
  { id: 'devices', icon: 'devices', title: l('Devices', 'دستگاه‌ها'), text: l('The catalogue, new models and what GSMA states.', 'کاتالوگ، مدل‌های جدید و اطلاعات GSMA.') },
  { id: 'explorer', icon: 'explorer', title: l('Explorer', 'کاوشگر'), text: l('Look up a number, SIM or handset, or build a query.', 'جست‌وجوی شماره، سیم‌کارت یا گوشی، یا ساخت پرس‌وجو.') },
  { id: 'planning', icon: 'planning', title: l('Network planning', 'برنامه‌ریزی شبکه'), text: l('Switch-off, 5G, eSIM, bands and campaign lists.', 'خاموشی شبکه، 5G، eSIM، باندها و فهرست‌های کمپین.') },
  { id: 'risk', icon: 'risk', title: l('Risk signals', 'نشانه‌های ریسک'), text: l('Rules, thresholds, levels and what they never say.', 'قاعده‌ها، آستانه‌ها، سطح‌ها و آنچه هرگز نمی‌گویند.') },
  { id: 'imports', icon: 'imports', title: l('Imports', 'ورود داده'), text: l('Daily files, the GSMA catalogue and what to do when one fails.', 'فایل‌های روزانه، کاتالوگ GSMA و کار لازم هنگام خطا.') },
  { id: 'quality', icon: 'quality', title: l('Data quality', 'کیفیت داده'), text: l('Rows left out, known faults and flagged days.', 'ردیف‌های کنارگذاشته، نقص‌های شناخته‌شده و روزهای علامت‌خورده.') },
  { id: 'monitoring', icon: 'monitoring', title: l('Monitoring', 'مانیتورینگ'), text: l('Health, history, logs and the audit trail.', 'سلامت، تاریخچه، لاگ‌ها و گزارش ممیزی.') },
  { id: 'api', mark: 'code', title: l('Integration API', 'API یکپارچه‌سازی'), text: l('Connecting another system, and the reference.', 'اتصال سامانه‌ای دیگر و مرجع API.') },
  { id: 'account', icon: 'profile', title: l('Your account', 'حساب شما'), text: l('Signing in, two-step codes, language and display.', 'ورود، کد دومرحله‌ای، زبان و نمایش.') },
  { id: 'administration', icon: 'settings', title: l('Administration', 'مدیریت سامانه'), text: l('Users, roles, security and campaign lists.', 'کاربران، نقش‌ها، امنیت و فهرست‌های کمپین.') },
])

export const glossary = computed(() => [
  [l('Binding', 'پیوند'), l('One number, one SIM and one handset together.', 'یک شماره، یک سیم‌کارت و یک گوشی با هم.')],
  [l('Handset', 'گوشی'), l('One IMEI. A dual-SIM phone has two.', 'یک IMEI. گوشی دوسیم‌کارته دو IMEI دارد.')],
  [l('Delivery', 'تحویل'), l('The daily file of one business day.', 'فایل روزانهٔ یک روز کاری.')],
  [l('TAC', 'کد TAC'), l('The first eight digits of an IMEI: the model.', 'هشت رقم اول IMEI که مدل را مشخص می‌کند.')],
  [l('Estimated', 'تخمینی'), l('A distinct count within about 0.5% of the exact one.', 'شمارش یکتا با خطای حدود ۰٫۵٪.')],
  [l('Feed defect', 'نقص داده ورودی'), l('A known fault in the daily files, set aside before judging.', 'نقص شناخته‌شده در فایل‌های روزانه که پیش از ارزیابی کنار گذاشته می‌شود.')],
] as Words[])

/** Letters and digits as both keyboards write them, so a search finds the word however it was typed. */
const plain = (text: string) =>
  text.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه').replace(/‌/g, ' ').replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))

export interface Found {
  article: Article
  part?: { id: Part; title: string }
  line: string
}
export function search(words: string): Found[] {
  const wanted = plain(words).split(/\s+/).filter(Boolean)
  if (!wanted.length) return []
  const has = (text: string) => wanted.every((w) => plain(text).includes(w))
  return articles.value
    .map((article) => {
      const inPart = article.parts.flatMap((p) => p.text.map((line) => ({ part: p, line }))).find((x) => has(x.line))
      if (has(article.title)) return { rank: 0, found: { article, line: article.short } }
      if (has(article.short)) return { rank: 1, found: { article, line: article.short } }
      if (inPart) return { rank: 2, found: { article, part: inPart.part, line: inPart.line } }
      return has(`${article.title} ${article.short} ${article.parts.flatMap((p) => p.text).join(' ')}`) ? { rank: 3, found: { article, line: article.short } } : null
    })
    .filter((x) => x !== null)
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.found)
}

/** The side panel's article, and where in it to start. */
export const openArticle = ref<{ id: string; part?: string } | null>(null)
