/**
 * What the first page says about each approved proposal. The evidence is in docs/design/audit.md, the decisions in
 * proposals.md, and what is to be built in roadmap.md; this is the short form, read beside the working picture.
 */
export interface Page {
  label: string
  view: string
  page?: string
  /** Drawn when the proposals were put together: there is no picture of today's page. */
  alone?: boolean
}
export interface Proposal {
  id: string
  number: number
  /** What it is called where it is not a numbered proposal: a fault that needed a choice. */
  code?: string
  title: string
  summary: string
  /** The version that was approved, in a sentence or two. */
  approved: string
  /** The packages of roadmap.md that build it. */
  built: string
  pages: Page[]
  /** Whether this picture can show loading, empty and error. */
  states?: boolean
  replay?: boolean
  /** A sheet of parts and not a page: where its content starts means nothing. */
  sheet?: boolean
  why: string
  problem: string[]
  change: string[]
  lost: string[]
  where: string
}

export const proposals: Proposal[] = [
  {
    id: 'header',
    number: 1,
    title: 'One page header',
    summary: 'The page’s name, date, actions and tabs in one place.',
    approved: 'Name, help, date and actions on one line. Tabs on the second. It stays in view as the page scrolls.',
    built: 'W5',
    pages: [
      { label: 'A page with tabs', view: 'header', page: 'events' },
      { label: 'A page with a parent', view: 'header', page: 'device' },
      { label: 'A page with a warning', view: 'header', page: 'risk' },
      { label: 'While a file uploads', view: 'header', page: 'status' },
      { label: 'Your own dashboard', view: 'header', page: 'own', alone: true },
      { label: 'Editing it', view: 'header', page: 'edit', alone: true },
    ],
    why: 'Tabs on their own line always have room, whatever else the header says: a running upload, missing days or a page’s actions.',
    problem: [
      'A page’s name is written two or three times above the work: in the bar, in the title and in the tab.',
      'The work starts 112 to 563 px down the page. On Monitoring it is 282 px.',
      'Device, User, Role and Permission matrix show two breadcrumbs.',
      'Missing days change the colour of a dot. The words for it wait for a mouse pointer.',
    ],
    change: [
      'One header holds the parent page (only where there is one), the name once, help, the date of the data, the actions and the tabs.',
      'The parent link returns to the list as you left it, with its filters and page.',
      'A running upload still shows on every page. Missing days are said in words.',
    ],
    lost: ['The slim bar with breadcrumbs, approved on December 2 (ADR-034).', 'The date of the data no longer shows on pages that count nothing, such as Settings and Help.'],
    where: 'Every page. In the sidebar only the row of the mark changes: it becomes as high as the header.',
  },
  {
    id: 'tabs',
    number: 2,
    title: 'One kind of tab',
    summary: 'Underlined tabs with an address wherever a page has parts.',
    approved: 'Choose a tab and the line moves to it. Each tab is a link.',
    built: 'W5',
    pages: [
      { label: 'Risk signals', view: 'header', page: 'risk' },
      { label: 'Network planning', view: 'help', page: 'context' },
      { label: 'Monitoring', view: 'header', page: 'events' },
    ],
    why: 'Only links give each part an address. Back, a new browser tab and a shared link then work by themselves.',
    problem: [
      'Monitoring has underlined tabs. Planning, Risk and Explorer use a segmented button for the same job.',
      'On Risk the chosen part has no address. Back leaves the page, and a link cannot open a part.',
    ],
    change: [
      'Underlined tabs wherever a page has parts. Back, a new browser tab and a shared link all work.',
      'The segmented button stays for seeing the same data another way, such as bindings or handsets.',
    ],
    lost: ['Nothing is removed. Risk, Planning and Explorer look different.'],
    where: 'Risk signals, Network planning, Devices, Monitoring, Explorer’s advanced mode, and one result in its simple mode.',
  },
  {
    id: 'filters',
    number: 3,
    title: 'Filters and fields',
    summary: 'One label gap, one height, everything named, and the same behaviour on every page.',
    approved: 'The four main filters stay in view. “More filters” opens the rest and says how many are on.',
    built: 'W7',
    pages: [
      { label: 'Operational logs', view: 'filters' },
      { label: 'More filters open', view: 'filters', page: 'more' },
    ],
    states: true,
    replay: true,
    why: 'The rows are what people came for, and more of them fit on the first screen. The button says how many hidden filters are on, so nothing filters unseen.',
    problem: [
      'On Audit log and Operational logs the labels touch their fields (0 px). Elsewhere the gap is 4 to 6 px.',
      'Lists and fields are written in 28 different ways, with six heights from 26 to 37 px.',
      'The one-second check box is out of line, and the order and the row count have no label.',
      'The edge of a field has a contrast of 1.29:1. The guideline (WCAG 2.2) asks for 3:1.',
    ],
    change: [
      'One gap (6 px) and one height for every control on a row, from shared parts.',
      'Filters act at once on every page. Order, rows and Export move to the table they belong to.',
      'What is on shows as labels that can be removed one by one.',
    ],
    lost: ['The Apply button on Audit log, Planning and Risk.', 'The rarer filters are one click further away.'],
    where: 'Operational logs, Audit log, Devices, Risk, Planning, Users, Import Center, Device images and the dashboards.',
  },
  {
    id: 'dates',
    number: 4,
    title: 'One date picker',
    summary: 'The same picker for both calendars, modelled on the Persian one.',
    approved: 'Open the period, then choose a ready one or two days. English weeks start on Monday and Persian ones on Saturday.',
    built: 'W6',
    pages: [{ label: 'Both calendars', view: 'dates' }],
    sheet: true,
    why: 'One part is one behaviour to learn and one thing to test. The browser’s own field has no Jalali calendar and no periods, and its look cannot be changed.',
    problem: [
      'English opens the browser’s own calendar and Persian opens ours: two looks and two behaviours.',
      'In the Persian one the year list covers the days, and the times read “12:00 AM” in Latin digits.',
      'With Custom range open, “1 day” still looks chosen.',
    ],
    change: [
      'One picker with two calendars. Each keeps its own months, leap years, digits, first day of the week and reading direction.',
      'Choose a ready period, or two days across two months. Times are 24-hour. One button always shows the chosen period.',
      'It works by keyboard: the panel takes the focus, arrows follow the eye, Page Up and Page Down change the month, and Escape returns to the field.',
    ],
    lost: ['The browser’s own date field in English, chosen in ADR-033 (Decision 8).'],
    where: 'Monitoring, Operational logs, Audit log, log downloads, New models, a device’s dates, the Import Center, and dates in Explorer.',
  },
  {
    id: 'help',
    number: 5,
    title: 'Explanations on request',
    summary: 'Less text on the pages, and a Help Center that holds all of it.',
    approved: 'Click a ? for one or two sentences. “Read more” opens the article beside the page.',
    built: 'W10',
    pages: [
      { label: 'Network planning', view: 'help', page: 'context' },
      { label: 'Help Center', view: 'help', page: 'center' },
    ],
    why: 'The method stays one click away, beside the figure it explains, and the article opens without leaving the page.',
    problem: [
      'Pages print their method above their figures: 665 texts have 12 words or more.',
      'Help has four pages. Dashboard, Devices, Explorer, Planning, Risk, Data quality and Monitoring have none.',
      '225 notes appear only under a mouse pointer, so a keyboard never reaches them.',
    ],
    change: [
      'A ? beside a word explains it in place, by click or by keyboard, and leads to the article.',
      'The Help Center has search, a topic for each module, a word list and what is easily misread.',
      'Always on the page: the date of the data, “Observed, not proven”, estimates, units, warnings and anything missing.',
    ],
    lost: ['Someone new has to open help to read the method. Today it is printed on the page.'],
    where: 'Every page with a description, a method note or a “How these are counted” box.',
  },
  {
    id: 'devices',
    number: 6,
    title: 'A place for New models',
    summary: 'From the end of a sentence to a place people look.',
    approved: '“Catalogue” and “New models” are the two parts of Devices. The number says whether there is something new.',
    built: 'W5',
    pages: [{ label: 'Devices', view: 'devices' }],
    why: 'A tab keeps New models beside the list it belongs to, and shows at every window width.',
    problem: ['“New models →” is the end of the page’s description. 16 links in 14 files stand inside sentences like this.'],
    change: ['New models becomes a part of Devices and keeps its address.', 'The other links inside sentences become buttons, tabs or table links as each page is changed.'],
    lost: ['Nothing is removed.'],
    where: 'Devices first, then the Import Center, Imports and the dashboard cards.',
  },
  {
    id: 'dashboard',
    number: 7,
    title: 'Dashboards without holes',
    summary: 'Cards of one row end together, and none scrolls inside.',
    approved: 'A chart grows to fill its row. A list shows its first rows and opens the rest in place.',
    built: 'W8',
    pages: [{ label: 'Security & Risk', view: 'dashboard' }],
    states: true,
    replay: true,
    why: 'It keeps the order people read in, across each row, and leaves no holes.',
    problem: [
      'A short card beside a tall one leaves a hole: 558 × 310 px here, 558 × 840 px on Data Operations.',
      'Cards with a fixed height scroll inside themselves. The first one shows 81 px of its table and hides 295.',
      'The same warning is printed seven times on this page.',
      'Cards change height as they load and push the page down. Press “Replay loading” to see it.',
    ],
    change: [
      'One warning for the dashboard. Loading keeps the final height of every card.',
      'The days a rule counts are written out, in place of “Fixed rule window”.',
      'The overview comes first on Security & Risk, because it is the answer.',
    ],
    lost: ['Lists start shorter: five or six rows, then “Show all”.', 'On personal dashboards a card may become taller than it was set, to end with its row.'],
    where: 'The main dashboard, the four templates and every personal dashboard.',
  },
  {
    id: 'list',
    number: 8,
    title: 'Risk lists that fit',
    summary: 'The reasons are on the screen, not past its edge.',
    approved: 'A row opens to its reasons and every other measure. Several can be open at once, to compare.',
    built: 'W9',
    pages: [{ label: 'Shared IMEIs', view: 'list' }],
    states: true,
    replay: true,
    why: 'The reasons open under the row they belong to, two rows can be compared, and the table keeps the full width.',
    problem: [
      'The table has 15 columns. “Reasons”, which says why a row is listed, is past the edge by 978 px, and by 1,472 px in Persian.',
      'A row is 116 px high because the hidden text wraps.',
    ],
    change: ['Seven columns that fit. Reasons, the other measures and the actions open from the row.', 'What flagged days do to the level is said in the table’s heading, where the level is read.'],
    lost: ['Eight measures no longer have a column of their own. Export still has every one.'],
    where: 'The three risk lists, then the Imports table, which hides two columns in the same way.',
  },
  {
    id: 'parts',
    number: 9,
    title: 'Shared parts',
    summary: 'One part for each job, in every state.',
    approved: 'Every part with its states. Hover, press and Tab through them.',
    built: 'W4, then W9b',
    pages: [{ label: 'Parts', view: 'parts' }],
    sheet: true,
    why: 'Almost every inconsistency in the audit comes from a part that does not exist. Corrected page by page, they would come back with the next page.',
    problem: [
      '47 lists are written in 12 ways, 58 fields in 16 and 81 hand-made buttons in 35.',
      'Headings are written in 19 ways and table cells have 22 paddings. Status labels are written by hand 26 times, and warnings 14 times.',
      '706 links and buttons, counted over all pages, are smaller than 24 px.',
    ],
    change: [
      'Field, Select, Search, Check box, Tabs, Status, Notice, Help and Table become shared parts.',
      'Text people must read is 12 px or more. Everything that can be clicked is at least 24 px high.',
      'A card’s title takes a second line before it is cut.',
      'A test fails when a page writes its own copy.',
    ],
    lost: ['Some rows become 2 to 6 px taller.'],
    where: 'Every page. The other proposals are built from these parts, so they come first.',
  },
  {
    id: 'trend',
    number: 10,
    code: 'F10',
    title: 'A rise that did not happen',
    summary: 'The eSIM chart joins two ways of counting in one line.',
    approved: 'The older line ends and the new one begins on the delivery that both methods counted. The step is named and has its size.',
    built: 'W1b',
    pages: [
      { label: 'eSIM', view: 'trend', page: 'esim' },
      { label: '2G/3G sunset', view: 'trend', page: 'sunset' },
      { label: 'The day after a change', view: 'trend', page: 'first' },
      { label: 'An older delivery', view: 'trend', page: 'older' },
    ],
    why: 'It shows what the network did, a small fall, and how much of the step is the counting. It needs no estimate: the delivery of October 31 was counted by both methods.',
    problem: [
      'On the server the orange line climbs from 56.2 to 59.4 million between September 10 and October 31. Counted the same way throughout, it fell to 55.3.',
      'On November 6 the counting changed: a row that names no handset no longer decides a number’s class. The page does not say so.',
      'The figures of an older delivery have the same fault. Chosen from the list, they look comparable with today’s.',
      'The legend’s second line stands on the chart (F12). In Persian a legend of two lines also begins with its last name.',
    ],
    change: [
      'Each method has its own line, and no line joins the two. Older points are rings and new ones are dots.',
      'A dashed mark names the change. A note under the chart gives its size and says that it is not the network.',
      'The 2G/3G sunset chart gets the same mark. On both tabs an older delivery says that the older method counted it.',
      'The legend has its own room above the chart and reads in order, in both languages.',
    ],
    lost: ['A single line from end to end.', 'Two or three lines of text under the chart, for as long as it shows older deliveries.'],
    where: 'Network planning, eSIM and 2G/3G sunset: the chart, and a line above the figures when an older delivery is chosen. The other four tabs count in another way and stay as they are.',
  },
]

/** `main` goes to the server once for each of these, not for each package. */
export const releases: Array<{ packages: string; what: string }> = [
  { packages: 'W1b, W2', what: 'The eSIM trend, and the corrections that need no new part.' },
  { packages: 'W3', what: 'Persian sentences: whole ones, and none left in English.' },
  { packages: 'W4, W5', what: 'The shared parts, then one header and one kind of tab on every page.' },
  { packages: 'W6, W7', what: 'Dates, then filters.' },
  { packages: 'W8, W9, W9b', what: 'Dashboards, risk lists and the Imports table, then every page and dialog that is left.' },
  { packages: 'W10', what: 'The Help Center, and the explanations leave the pages.' },
]

/** The answers that change a picture or what a person does. All of them, with their reasons, are in roadmap.md. */
export const settled: Array<{ title: string; text: string }> = [
  { title: 'A dashboard’s range and units stand in a line under the header', text: 'The range was drawn in the header of Security & Risk. A dashboard of your own also has the unit, unknown devices and filters, and they do not fit there. The same place holds them on every dashboard.' },
  { title: 'Order in the table’s heading, rows to a page at its foot', text: 'The logs and the risk list had them in different places. Rows to a page now stand beside Previous and Next on both.' },
  { title: 'One way to open a row', text: 'The logs and the risk list opened their rows with two different arrows on two grounds. Both now use one, several rows can be open, and a click anywhere on the row works too.' },
  { title: 'What you type and when it acts', text: 'Lists, check boxes and ready periods act at once, and words after a short pause. A number, SIM or handset you look up, and a risk threshold, act on Enter, because the server keeps a record of each.' },
  { title: 'A tab is never switched off', text: 'A tab whose data is not there yet is muted. It opens, and its page says why it is empty. A tab you may not see is not shown.' },
  { title: '“Estimated” is a word', text: 'One picture marked estimated figures with ~ and the others with the word. The word is used everywhere.' },
  { title: 'One help mark', text: 'The ? beside a page’s name, the one beside a word and the one on a figure are the same, and open one or two sentences first.' },
  { title: 'A topic for every module', text: 'The Help Center was drawn with 8 topics and no place for Data quality, the integration API, your account or administration. It has 12.' },
  { title: '20 px between the blocks of a page', text: 'The pictures had 16. The product has 20 everywhere, and keeps it.' },
]

export interface Fault {
  grade: 'High' | 'Medium' | 'Low'
  title: string
  built: string
  text: string
  fix: string
}
/** Wrong whatever was decided above. */
export const faults: Fault[] = [
  {
    grade: 'Medium',
    title: 'English on Persian pages',
    built: 'W3',
    text: 'Role names, import messages, security alerts, image evidence, some error texts and the risk warning stay in English.',
    fix: 'The server sends a code and its values, and the page writes the sentence.',
  },
  {
    grade: 'Medium',
    title: 'Words that run together',
    built: 'W3',
    text: 'Examples: “901 changes of handsetfrom 2026-01”, “30 days.Window” and “14 days agoby”. The sentences are put together from pieces.',
    fix: 'One whole sentence for each message, with places for its values.',
  },
  {
    grade: 'Medium',
    title: 'Figures that are hard to read',
    built: 'W2',
    text: 'Percentages on the dark composition bars reach 2.0:1, and the vendor movement figures 3.2:1. The guideline asks for 4.5:1.',
    fix: 'Choose the text colour from the bar under it.',
  },
  {
    grade: 'Medium',
    title: 'Persian names drawn in the wrong order',
    built: 'W2',
    text: 'Three rule names on Risk signals begin at the wrong end, because the browser takes a text that starts with “IMEI” for an English one. In two others the number 30 stands on the wrong side of “IMEI”. Lists such as “IMSI, ICCID” read in reverse on eight pages.',
    fix: 'One rule for all Persian messages adds a direction mark nobody sees. The name also takes a second line, because its end is what tells two rules apart.',
  },
  {
    grade: 'Medium',
    title: '“Import again” starts at once',
    built: 'W2',
    text: 'One click queues a full import of the file. Cancelling an import does ask first.',
    fix: 'Ask, and say what it will do and how long the last one took.',
  },
  {
    grade: 'Medium',
    title: 'Pages that jump sideways',
    built: 'W2',
    text: 'When a page grows longer than its window, the scrollbar arrives and the whole page moves: 10 px in Persian, 5 px in English on wide windows. It happens on 33 of the 44 pages in Persian.',
    fix: 'Keep the scrollbar’s room free from the start.',
  },
  {
    grade: 'Low',
    title: 'A red message before anything went wrong',
    built: 'W2, then W7',
    text: '“Narrow the filters to at most 10,000 entries” is always shown in red, also when nobody is exporting.',
    fix: 'Say it only when the limit is passed, and later inside Export.',
  },
  {
    grade: 'Low',
    title: 'Dates in several spellings',
    built: 'W2',
    text: 'The GSMA dates appear as 29-Aug-2023 and 29-AUG-2023, and chart axes as 2026-08-03 beside “Oct 31, 2026”.',
    fix: 'One date format, from the shared formatter.',
  },
  {
    grade: 'Low',
    title: 'A legend that stands on its chart',
    built: 'W1b',
    text: 'On 2G/3G sunset in Persian the legend needs two lines, and the second one covers the top of the scale.',
    fix: 'The chart begins under its legend. This comes with F10.',
  },
]

/** Small and certain. Each is made with the part or the page it belongs to. */
export const small: Array<{ title: string; built: string; fix: string }> = [
  { title: 'A personal permission changes by clicking its row until the right state comes round.', built: 'W2', fix: 'Three choices on the row: from the role, grant, deny.' },
  { title: 'Request a campaign list and Reset two-step sign-in open with the focus on their close button.', built: 'W2', fix: 'The focus starts on the first field, or on Cancel where there is none.' },
  { title: 'Reset two-step sign-in shows an empty band, and Cancel has an edge in some dialogs only.', built: 'W2', fix: 'A dialog without content has no band, and Cancel has no edge in any of them.' },
  { title: 'Campaign lists has two page titles, and the risk lists skip a heading level.', built: 'W5', fix: 'One title, and no level skipped.' },
  { title: 'Every page uses one internal name (id) twice, because the mark is drawn twice.', built: 'W2', fix: 'One name for each drawing.' },
  { title: 'The file filter in the Import Center has no label.', built: 'W7', fix: 'A label above it, like every other filter.' },
  { title: 'At the largest text size, a badge on Risk signals is wider than its card in Persian.', built: 'W2', fix: 'The badge takes a second line.' },
]
