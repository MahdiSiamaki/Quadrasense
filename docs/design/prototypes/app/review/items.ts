/** The fifteen items of the feature study the owner chose on 2026-12-22, as the review page tells them. The decisions are in ../../../first-and-second-group.md. */
export interface Page {
  label: string
  route: string
  /** An identifier handed to the Explorer, as a dashboard's quick lookup does. */
  look?: string
  /** The card to scroll to and the button to press (../api/install.ts). */
  at?: string
  press?: string
  /** Where today's page is, when it is somewhere else; null when there is none. */
  today?: string | null
}
export interface Item {
  code: string
  title: string
  group: 1 | 2
  summary: string
  pages: Page[]
  problem: string[]
  change: string[]
  lost: string[]
  tryIt: string
}

export const items: Item[] = [
  {
    code: 'IM-13', group: 1, title: 'One phone, two IMEIs',
    summary: 'The system learns from the data which two IMEIs are one phone, and says how it knows.',
    pages: [
      { label: 'A Samsung', route: '/explorer', look: 'explorer:relationships:35004012123441', at: 'screens.lookup.samePhysicalHandset' },
      { label: 'A Nokia', route: '/explorer', look: 'explorer:relationships:35072802123455', at: 'screens.lookup.samePhysicalHandset' },
      { label: 'An iPhone', route: '/explorer', look: 'explorer:relationships:35486525123412', at: 'screens.lookup.samePhysicalHandset' },
      { label: 'Handset changes', route: '/planning?tab=lifecycle' },
      { label: 'The Help article', route: '/help/two-imeis', today: null },
    ],
    problem: [
      'Two fixed patterns are used for every model. They find 56 of 100 phones with two IMEIs. The Galaxy A54 is one they miss.',
      'Lifecycle sets the second IMEI aside too early, so about one in five of the changes it counts is not a change of phone.',
    ],
    change: [
      'The pattern of each model is learned from the numbers that hold both IMEIs. Tested on numbers it had not seen, it finds 98 to 99 of 100.',
      'Each pair names its rule and on how many phones it was seen. A pair that is not proven is marked Likely.',
      'Lifecycle counts one phone once: about 17 million changes in place of 21.6 million, and hardly any “to the same model again”.',
      'The long explanation on the page moves into a new Help article, which explains every rule, how sure it is, and what cannot be known.',
    ],
    lost: ['Lifecycle’s figures change once. Older deliveries keep the old way of counting and say so.', 'iPhone pairs are right in about 95 of 100 cases, so they are never shown as a fact.'],
    tryIt: 'Search for another handset, or open the numbers around it.',
  },
  {
    code: 'IM-16', group: 1, title: 'The cap goes on the entry, not on the list',
    summary: 'One bad day in the feed no longer lowers a whole risk list.',
    pages: [{ label: 'Overview', route: '/risk' }, { label: 'A list', route: '/risk?tab=sim' }, { label: 'Rules', route: '/risk?tab=rules' }],
    problem: ['Every list has been held at Anomaly since July, because some days of the feed are flagged. A handset with clean evidence looks the same as one whose evidence is a defect.'],
    change: [
      'An entry with clean evidence is a Risk signal. An entry with any evidence set aside stays an Anomaly and says how much was set aside.',
      'A safeguard stays: a list more than a fifth longer than in the clean reference month is held as a whole. SIM changes is held today, with 103 entries against 49.',
      'The lists’ Show is one choice now: both levels, one of them, or data quality.',
      'A SIM and a handset linked to it that are both risk signals can show as a Suspected pattern again. ADR-014 always allowed it, and the cap on whole lists prevented it.',
    ],
    lost: ['The simple sentence “no list is above Anomaly until corrected files arrive”.', 'People will see about 2,000 risk signals where there were none, so somebody has to look at them.'],
    tryIt: 'Choose Anomaly under Show, then open a row to read why.',
  },
  {
    code: 'IM-05', group: 1, title: 'Models held by a handful of SIMs',
    summary: 'A few devices that change their IMEI all day no longer look like a new model.',
    pages: [{ label: 'New models', route: '/devices/new-models' }],
    problem: ['The largest “arrival” of the year is 79,300 handsets on 23 SIMs. Nobody bought them.'],
    change: ['A model with more than 20 handsets for each SIM is left out of New models. The page says how many it left out, and shows them on their own when asked.'],
    lost: ['Somebody who looks for such devices has to tick one box to see them.'],
    tryIt: 'Press “Show them”.',
  },
  {
    code: 'IM-19', group: 1, title: 'Three more measures of the file',
    summary: 'Rows, SIM changes and handset changes of each file, against the 28 files before it.',
    pages: [{ label: 'Data quality', route: '/quality', at: 'fileMeasures.title' }],
    problem: ['The four checks look at identifiers only. A file with half its rows, or with ten times the usual SIM changes, passes them all.'],
    change: ['A new card shows each measure by day with its usual range. A day far outside it, above or below, is flagged like any other: on the charts, in Day by day and in the notifications.'],
    lost: ['About one more flagged day a month, some of them real events such as a holiday.'],
    tryIt: 'Choose another measure, or point at a flagged day.',
  },
  {
    code: 'NF-13', group: 1, title: 'Notification centre',
    summary: 'The system tells people what happened. They no longer have to look for it.',
    pages: [{ label: 'The bell', route: '/', press: 'css:button[aria-label*="otification"], button[aria-label*="اعلان"]' }, { label: 'What I am told', route: '/settings/notifications', today: null }],
    problem: ['A late file, a failed import, a flagged day or a request that waits for approval is seen only by someone who opens the right page.'],
    change: ['A bell on every page, with the number unread. One press opens the page a notification is about.', 'Ten kinds. Each person is told only what their permissions let them see, and chooses among those.'],
    lost: ['One more thing in the header.', 'Inside the product only. E-mail can join when the mail relay exists.'],
    tryIt: 'Press the bell, then a notification.',
  },
  {
    code: 'NF-20', group: 1, title: 'A gate before a file enters',
    summary: 'A file that does not look like the files before it waits for a person.',
    pages: [{ label: 'Import Center', route: '/imports' }, { label: 'The held file', route: '/imports/9412' }],
    problem: ['A file with half its rows is imported without a word. Undoing it means importing that day again, and every day after it.'],
    change: [
      'Before a row is written, the file is compared with the 28 before it. With under half the usual rows, or a share far out of line, it is held.',
      'Somebody who may repeat an import lets it in or refuses it. Both ask for a reason, which is recorded.',
    ],
    lost: ['Later days wait until somebody decides. In the 240 files so far it would not have happened once by the first rule.'],
    tryIt: 'Open the held file and let it in, or refuse it.',
  },
  {
    code: 'NF-01', group: 2, title: 'Swap check',
    summary: 'When did the SIM or the handset last change, and did the number change hands?',
    pages: [
      { label: 'A new SIM, three days ago', route: '/explorer', look: 'explorer:9121234001' },
      { label: 'Perhaps another owner', route: '/explorer', look: 'explorer:9121234004' },
      { label: 'From a SIM', route: '/explorer', look: 'explorer:432111234000102' },
    ],
    problem: ['The answer is in the data, but somebody has to read it out of a list of bindings and dates.'],
    change: ['A search for a number or a SIM opens with a card that answers it. A change in the last 7 days is marked.', '30 days or more without a SIM before the present one is shown as a possible change of owner.'],
    lost: ['Exact to the day, never to the hour, and only up to the newest file. It says so.', 'Other systems do not get it yet. For that you would have to name who may ask.'],
    tryIt: 'Search for any number: 9121234001 to 9121234007 have a story.',
  },
  {
    code: 'IM-17', group: 2, title: 'New since the last run',
    summary: 'What is on a risk list today that was not there yesterday.',
    pages: [{ label: 'Overview', route: '/risk' }, { label: 'A list', route: '/risk?tab=sim' }, { label: 'On a dashboard', route: '/dashboards/templates/security-risk' }],
    problem: ['A list of 500 looks the same every morning. Finding the few new entries means comparing two files by hand.'],
    change: ['New entries are marked, can be shown alone, and are counted on the overview, the dashboard card and in the notification.'],
    lost: ['Nothing. The run before is kept already.'],
    tryIt: 'Tick “New entries only” above a list.',
  },
  {
    code: 'IM-01', group: 2, title: 'Planning on a dashboard',
    summary: 'Four planning cards, and a ready page for managers.',
    pages: [{ label: 'The Management page', route: '/dashboards/templates/management', today: null }],
    problem: ['A manager who wants the sunset, eSIM and brands on one page opens five tabs.'],
    change: ['A group “Network Planning” in the card catalogue: readiness, IoT fleet, handset changes and brand retention.', 'A template, Management, puts them beside the key figures.'],
    lost: ['One more ready page in the list of dashboards.'],
    tryIt: 'Press “Make my own copy”, then Edit and “Add widget”. The four cards are under Network Planning.',
  },
  {
    code: 'NF-17', group: 2, title: 'Notes on the time axis',
    summary: 'Why a chart jumps, written on the day it jumps.',
    pages: [{ label: 'The default dashboard', route: '/', at: 'dashboard.titles.dailyChange' }, { label: 'Writing one', route: '/quality', press: 'notes.open' }],
    problem: ['A jump in a chart is explained in somebody’s memory. A year later nobody knows.'],
    change: ['A person marks a day with a few words. The system marks the day a new GSMA version came into use, and the day a figure began to be counted another way.', 'Every chart by day shows the marks. The words are in its tooltip.'],
    lost: ['A new permission to write notes. I suggest it for Analyst and Administrator. Everyone who sees a chart reads the notes.'],
    tryIt: 'Point at a flag, or add a note from a chart’s menu.',
  },
  {
    code: 'NF-06', group: 2, title: 'The second SIM',
    summary: 'Whose phone has two slots, and whether our SIMs are in one or in both.',
    pages: [{ label: 'Planning, Second SIM', route: '/planning?tab=slots', today: null }],
    problem: ['Marketing cannot see where a second SIM could be sold.'],
    change: ['A new planning tab with the classes, a breakdown by brand, model, type and model year, a trend, the numbers and the campaign list.'],
    lost: ['One slot in use means the other is empty or holds another operator’s SIM. The data cannot say which, and the page says so.', 'Phones whose second IMEI is not known are a class of their own.'],
    tryIt: 'Press a class to break it down.',
  },
  {
    code: 'NF-07', group: 2, title: 'Physical phones',
    summary: 'A phone with two IMEIs counts once.',
    pages: [{ label: 'The default dashboard', route: '/' }, { label: 'Second SIM', route: '/planning?tab=slots', at: 'slots.phones', today: null }],
    problem: ['“Handsets” counts IMEIs, so a phone with two slots can count twice. 82 million handsets are about 70 million phones.'],
    change: ['A key figure Physical phones beside Handsets, marked estimated. It follows the dashboard’s filters.'],
    lost: ['A second IMEI that was never used on our network cannot be paired, so the figure is a little high.'],
    tryIt: 'Filter the dashboard by a brand.',
  },
  {
    code: 'NF-08', group: 2, title: 'Which brands keep their customers',
    summary: 'Of the people who changed phone, how many took the same brand again, and where the rest went.',
    pages: [{ label: 'Planning, Lifecycle', route: '/planning?tab=lifecycle', at: 'brands.title' }],
    problem: ['Lifecycle lists the largest moves between brands. Whether a brand gains or loses has to be added up by hand.'],
    change: ['A table with one row for each brand: who changed, who stayed, gained, lost and net. A row opens to the brands on the other side and to the months.'],
    lost: ['Figures for the whole network only, not under a filter.'],
    tryIt: 'Open a brand’s row, or choose a month.',
  },
  {
    code: 'IM-08', group: 2, title: 'Current handset',
    summary: 'Which phone is this number on now, and how sure are we?',
    pages: [{ label: 'The newest of three', route: '/explorer', look: 'explorer:9121234002' }, { label: 'Not clear', route: '/explorer', look: 'explorer:9121234003' }],
    problem: ['The feed does not always remove an old handset, so 18 of 100 SIMs show several and support has to guess.'],
    change: ['The card names the handset and says Certain, Likely or Not clear. Together Certain and Likely cover 96 of 100 SIMs.', 'When several arrived together, none is named.'],
    lost: ['For about 4 of 100 SIMs the answer is “not clear”.'],
    tryIt: 'Compare the card with the list under it.',
  },
  {
    code: 'NF-24', group: 2, title: 'One rule for taking identifiers out',
    summary: 'Every file with numbers, SIMs or handsets asks why, and is on one list.',
    pages: [
      { label: 'Identifier exports', route: '/settings/identifier-exports', today: '/settings/campaign-lists' },
      { label: 'From a risk list', route: '/risk?tab=sim', press: 'dashboard.page.export' },
      { label: 'From Explorer', route: '/explorer?mode=advanced' },
    ],
    problem: ['A campaign list needs a reason and a second person. The same numbers can leave from Explorer or a risk list with one press and no reason.'],
    change: [
      'One dialog everywhere: a reason, and what is left of the day’s allowance.',
      'Within 10,000 rows a day the file downloads at once. Over it, a second person approves. A campaign list always needs a second person, as today.',
      'Settings shows every file: what, how many, why, who, who approved it and how often it was downloaded.',
    ],
    lost: ['Somebody who exports many times a day writes a reason each time.', 'Counts without identifiers stay free.'],
    tryIt: 'Approve or reject the waiting request, or ask for a file. This preview saves no file to your computer.',
  },
]

export const decisions: { title: string; text: string; item: string }[] = [
  { item: 'NF-24', title: 'The allowance', text: '10,000 rows for each person each day, the most one Explorer export can hold now. A reason every time.' },
  { item: 'NF-20', title: 'Who decides about a held file', text: 'Anyone who may repeat an import today. Later days wait for the answer.' },
  { item: 'NF-17', title: 'Who writes notes', text: 'Analyst and Administrator, through a new permission.' },
  { item: 'IM-13', title: 'iPhone pairs', text: 'Shown, and marked Likely, because about 5 of 100 are two phones.' },
  { item: 'NF-01', title: 'Swap check for other systems', text: 'Not now. It stays inside the product until you name who may ask.' },
]

export const rules: { rule: string; who: string; share: string; wrong: string }[] = [
  { rule: 'The next serial number', who: 'Redmi, Poco, Nokia', share: '40%', wrong: '5 in 10,000' },
  { rule: 'The model’s other TAC, same serial number', who: 'Samsung', share: '47%', wrong: 'practically none' },
  { rule: 'A fixed distance between the serial numbers', who: 'Nokia, Huawei, Honor', share: '13%', wrong: 'under 10 in 10,000' },
  { rule: 'A common pattern, on a model with nothing learned', who: 'rare models', share: 'few', wrong: '3 in 100, so marked Likely' },
  { rule: 'Two IMEIs of one iPhone model on one number', who: 'Apple', share: 'counted apart', wrong: '5 in 100, so marked Likely' },
]

export const corrected: string[] = [
  'Every page with buttons in its header: a page could stop while it opened, with half of its cards still loading. It is rare, and reloading helped.',
  'Planning, Lifecycle: “Time to a change” drew no table for anyone who may export. Its button had taken the table’s place.',
  'New models: the TAC broke over two lines at 1440 px. And when the list could not be loaded, the page showed an empty table and did not say why.',
  'Data quality, Day by day: a space was missing between a rate and its ordinary value.',
  'Campaign lists: the title of the column “Numbers” broke in the middle of the word.',
  'Persian: a threshold stood on top of its unit, a model’s name touched its brand in the list of bindings, and the line under a file’s name ran in the wrong order.',
  'Risk signals, Rules, in Persian: a column’s title broke in the middle of the word, and the checks stood behind English commas.',
  'Help, in Persian: numbered steps showed English numerals.',
]
