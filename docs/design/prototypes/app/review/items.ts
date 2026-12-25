/** The rest of the feature study (2026-12-24), as the review page tells it. The design itself is ../../../rest-of-the-study.md. */
export interface Page {
  label: string
  route: string
  /** An identifier handed to the Explorer, as a dashboard's quick lookup does. */
  look?: string
  /** What to type first, the card to scroll to and the button to press (../api/install.ts). */
  fill?: string
  at?: string
  press?: string
  /** Where today's page is, when it is somewhere else; null when there is none. */
  today?: string | null
}
export interface Item {
  /** The study's code, or a word of its own for the four small ideas that have none. */
  code: string
  title: string
  group: string
  summary: string
  pages: Page[]
  problem: string[]
  change: string[]
  lost: string[]
  tryIt: string
}

export const groups: { key: string; title: string }[] = [
  { key: 'cases', title: 'Cases and risk' },
  { key: 'explorer', title: 'Explorer' },
  { key: 'devices', title: 'Devices' },
  { key: 'planning', title: 'Planning and campaigns' },
  { key: 'dashboards', title: 'Dashboards and reports' },
  { key: 'data', title: 'Data quality and imports' },
  { key: 'admin', title: 'Audit and administration' },
  { key: 'all', title: 'Everywhere' },
]

export const items: Item[] = [
  // --- Cases and risk ------------------------------------------------------------------------------------------------
  {
    code: 'NF-02', group: 'cases', title: 'Cases and watches',
    summary: 'A finding has a place: who works on it, what was found, and how it ended.',
    pages: [
      { label: 'All cases', route: '/cases', today: null },
      { label: 'A case', route: '/cases/1045', today: null },
      { label: 'Waiting for a second person', route: '/cases/1046', today: null },
      { label: 'Watched', route: '/cases?tab=watched', today: null },
      { label: 'From a risk list', route: '/risk?tab=imei' },
    ],
    problem: ['The risk lists show who stands out. Nothing records what somebody did about it, so the next person starts again.', 'The level Confirmed fraud exists, and nothing in the product can set it.'],
    change: [
      'A case is opened from a risk list, from Explorer, from a machine SIM in a phone, or by hand. It has a number, an owner, notes and an end: confirmed, or dismissed with a reason.',
      'Its evidence is kept as it was on that day. A later list does not change it.',
      'Nobody confirms alone: one person proposes, a second one confirms or sends it back.',
      'A number, SIM or handset can be watched for 30, 60 or 90 days. The bell says when it changes, without naming it.',
    ],
    lost: ['One more item in the sidebar.', 'Confirming needs two people, which is slow when only one is there.'],
    tryIt: 'Confirm C-1046, or send it back.',
  },
  {
    code: 'NF-03', group: 'cases', title: 'Machine SIMs in phones',
    summary: 'SIMs made for modems and meters that now live in a phone, counted and listed.',
    pages: [{ label: 'IoT fleet', route: '/planning?tab=iot', at: 'machineSims.title' }],
    problem: ['A SIM sold for a machine that is used in a phone cannot be found today.'],
    change: [
      'SIMs are made in series of 10,000. A series is a machine series when at least 90% of its SIMs have only ever been in machines.',
      'A SIM of such a series is listed once it has been in a phone for 7 days. That is about 23,000 of 1.7 million, scaled from a quarter of the data.',
      'The study’s simpler rule was measured and given up: first seen in a machine, now in a phone. Customers move SIMs freely, so it named 8 to 20% of them.',
    ],
    lost: ['Each planning run takes about 40 minutes longer.', 'It says where a SIM is, not that a rule was broken.'],
    tryIt: 'Open a row, then watch the SIM or open a case.',
  },
  {
    code: 'NF-04', group: 'cases', title: 'A class for each IMEI',
    summary: 'Which IMEIs are of an unknown model, and which are shared by many SIMs.',
    pages: [{ label: 'IMEI classes', route: '/risk?tab=classes', today: null }],
    problem: ['Which IMEIs are unknown or shared is a question a regulator asks, and no page answers it.'],
    change: [
      'Each IMEI has one class: unknown model, shared, or nothing to say. Stolen and registered wait for somebody to give the product those lists.',
      'Shared means more than 50 SIMs in 30 days: 6,467 IMEIs in October. A regulator’s usual limit of 5 would name a million.',
      'A limit that matches more than 10,000 is refused, with its count.',
    ],
    lost: ['It informs. It blocks nothing.'],
    tryIt: 'Choose 5 as the limit.',
  },
  {
    code: 'IM-18', group: 'cases', title: 'How long a list was before',
    summary: 'A new limit can be judged against earlier runs, not only today’s.',
    pages: [{ label: 'A list', route: '/risk?tab=imei' }, { label: 'Rules', route: '/risk?tab=rules' }],
    problem: ['You can try another limit, and see only what it lists today.'],
    change: ['Each list shows its length in the last 30 runs, for the limit you try.', 'Rules shows the shortest and the longest, and how many cases each rule led to: opened, confirmed, dismissed.'],
    lost: ['The history starts the day this is built.'],
    tryIt: 'Type another number under Threshold.',
  },

  // --- Explorer ------------------------------------------------------------------------------------------------------
  {
    code: 'IM-09', group: 'explorer', title: 'Paste a list',
    summary: 'Up to 1,000 numbers, SIMs and handsets at once, with one line for each.',
    pages: [{ label: 'A list', route: '/explorer?look=list', fill: 'textarea=>09121234001\n09121234002\n09121234004\n35004012123441\n432111234000301\n09121234029', press: 'css:form button[type=submit]', today: null }],
    problem: ['A list is looked up one by one, or asked as one condition that does not say which ones were not found.'],
    change: ['One line for each, the ones not found included: how many numbers, SIMs and handsets, the newest handset, the last change, and an open case.', 'Taking the result out follows the rule for identifiers.'],
    lost: ['Nothing. The search for one identifier stays as it is.'],
    tryIt: 'Choose “Not found”.',
  },
  {
    code: 'IM-12', group: 'explorer', title: 'Two side by side',
    summary: 'What two numbers, SIMs or handsets have in common, and when.',
    pages: [{ label: 'Two numbers', route: '/explorer?look=two', fill: 'form input=>09121234001||form div:nth-of-type(2) input=>09121234008', press: 'css:form button[type=submit]', today: null }],
    problem: ['Whether two numbers ever shared a handset takes two searches and a comparison by eye.'],
    change: ['What both had comes first: the handset or the SIM, when each held it, and how many days lay between.', 'Two IMEIs of one phone are named as one.'],
    lost: ['Nothing.'],
    tryIt: 'Compare 0912 123 4001 with 0912 123 4002.',
  },
  {
    code: 'NF-05', group: 'explorer', title: 'Links as a picture',
    summary: 'From a SIM to its handsets, to their other SIMs, in one drawing.',
    pages: [{ label: 'A handset', route: '/explorer', look: 'explorer:relationships:35172330123411', press: 'linkPicture.picture' }],
    problem: ['Relationships show one step at a time. A ring of SIMs and handsets has to be drawn by hand.'],
    change: ['The same links as a picture, up to three steps out.', 'Pressing one puts it at the start. What is too much to draw is folded into “+ 12 SIMs”.'],
    lost: ['At most 60 things are drawn at once.'],
    tryIt: 'Choose three steps.',
  },
  {
    code: 'IM-10', group: 'explorer', title: 'Share a saved query',
    summary: 'With a person or a role, as a dashboard is shared today.',
    pages: [{ label: 'My queries', route: '/explorer?mode=advanced&part=saved' }],
    problem: ['A saved query belongs to one person. A colleague has to build it again.'],
    change: ['The dashboards’ own dialog, now for queries.', 'They get the question, not the answer: it runs with their own permissions. To change it they make a copy.'],
    lost: ['Nothing.'],
    tryIt: 'Press Share on one of your queries.',
  },
  {
    code: 'IM-11', group: 'explorer', title: 'More to ask by',
    summary: 'LTE, 5G, eSIM, SIM slots, a tag, a segment, the planning class and first seen.',
    pages: [{ label: 'Advanced', route: '/explorer?mode=advanced' }],
    problem: ['“Which numbers got a 5G phone this week” cannot be asked today.'],
    change: ['Nine more fields for conditions and columns.', 'Measured on the real data: 30 days of changes on 5G phones, 33 million rows, in 8.1 seconds.'],
    lost: ['First seen is empty for what the January dump already held, and the field says so.'],
    tryIt: 'Add a condition on 5G.',
  },
  {
    code: 'NF-28', group: 'explorer', title: 'Official extract',
    summary: 'The record of one identifier as a page to print and sign.',
    pages: [
      { label: 'The extract', route: '/extracts/118', today: null },
      { label: 'From Explorer', route: '/explorer', look: 'explorer:9121234004' },
      { label: 'All extracts', route: '/settings/identifier-exports?tab=extracts', today: null },
    ],
    problem: ['For a complaint or a legal request, the history is copied from the screen by hand.'],
    change: [
      'A numbered page with the whole history, who asked and for what, and the day the data ends. In English or Persian.',
      'It is kept exactly as it was issued, so the same number always shows the same page.',
      'It says what the data cannot say: not who used the SIM, and not where.',
    ],
    lost: ['Only an administrator can issue one at first.'],
    tryIt: 'Change the language of the page.',
  },

  // --- Devices -------------------------------------------------------------------------------------------------------
  {
    code: 'NF-09', group: 'devices', title: 'Our own tags',
    summary: 'What we know about a model and GSMA does not: VoLTE works, tracker, sold by us.',
    pages: [{ label: 'Model tags', route: '/settings/model-tags', today: null }, { label: 'On a model', route: '/devices/35004012' }],
    problem: ['GSMA’s list cannot name a phone whose VoLTE works on this network, or a tracker.'],
    change: ['A short list that somebody keeps, given to models one at a time or by pasting TACs.', 'Devices, dashboards, Planning and Explorer can all filter by a tag.'],
    lost: ['Somebody has to keep the list. The page shows who changed each tag last, and when.'],
    tryIt: 'Press Add models.',
  },
  {
    code: 'IM-04', group: 'devices', title: 'Filter by ability',
    summary: 'LTE, 5G, eSIM, satellite, SIM slots and the year of a model.',
    pages: [{ label: 'Catalogue', route: '/devices', press: 'filterBar.more' }],
    problem: ['A model’s page shows what it can do. The list cannot ask for it.'],
    change: ['Nine more filters, behind More filters.', '“Not stated” is an answer of its own, because GSMA says nothing about many older models.'],
    lost: ['Nothing.'],
    tryIt: 'Choose 5G: No and eSIM: Yes, then save them as a segment.',
  },
  {
    code: 'NF-10', group: 'devices', title: 'Segments',
    summary: 'Describe a group of phones once, and use it everywhere.',
    pages: [
      { label: 'Segments', route: '/devices/segments', today: null },
      { label: 'In Planning', route: '/planning?tab=esim' },
      { label: 'On a dashboard', route: '/' },
    ],
    problem: ['“4G phones older than four years” has to be described again on each page, and most pages cannot take it.'],
    change: ['A segment keeps the filters, not the models. A model that GSMA lists tomorrow joins by itself.', 'Dashboards, single cards, Planning, Explorer and campaign lists can use it.'],
    lost: ['Changing a segment changes every card that uses it. The dialog says how many.'],
    tryIt: 'Choose a segment above the eSIM page.',
  },
  {
    code: 'compare', group: 'devices', title: 'Two segments side by side',
    summary: 'Their size, their trend, their largest models, and what is in both.',
    pages: [{ label: 'The comparison', route: '/devices/segments/compare?first=1&second=2', today: null }],
    problem: ['Comparing two groups takes two browser windows.'],
    change: ['One page with both, over the same months.'],
    lost: ['Nothing.'],
    tryIt: 'Open the list and tick two others.',
  },
  {
    code: 'IM-06', group: 'devices', title: 'Where a model’s users came from',
    summary: 'And which phone they went to next.',
    pages: [{ label: 'Galaxy A54', route: '/devices/35004012', at: 'modelMoves.title' }],
    problem: ['The planning run knows it for every model. Lifecycle shows only the largest moves of the whole network.'],
    change: ['Two short lists on the model’s page, for all its TACs together.'],
    lost: ['Nothing.'],
    tryIt: 'Open one of the models in the list.',
  },
  {
    code: 'IM-07', group: 'devices', title: 'Vendor names',
    summary: 'GSMA lists one maker under several names. Here each gets one.',
    pages: [{ label: 'Vendor names', route: '/settings/vendor-names', today: null }],
    problem: ['The table behind this has no page. 38 models of Xiaomi are counted apart from Xiaomi today.'],
    change: ['Every maker with the name it is counted under, the ones without a name first.', 'Before a name is saved, the page shows how many models and bindings it moves.'],
    lost: ['A new name takes effect with the next daily file, because the dashboards and Planning are counted again with it.'],
    tryIt: 'Count “Tianjin Samsung Telecom Technology” as Samsung.',
  },

  // --- Planning and campaigns ----------------------------------------------------------------------------------------
  {
    code: 'NF-11', group: 'planning', title: 'Did the campaign work?',
    summary: 'A part of each list is held back, and compared with the rest later.',
    pages: [
      { label: 'Campaigns', route: '/planning?tab=campaigns', today: null },
      { label: 'One campaign', route: '/planning/campaigns/71', today: null },
      { label: 'Asking for a list', route: '/planning?tab=esim', press: 'screens.planning.requestACampaignList' },
    ],
    problem: ['After a campaign, nobody can say what it changed. People change phones without a campaign too.'],
    change: [
      'A tenth of the list, chosen at random, is not in the file. It can be switched off for one list.',
      'After 30 and 90 days the two groups are compared, with one of four answers: a real difference, the other way, no difference seen, too few to tell.',
      'A do-not-contact list: no campaign list includes these numbers, not even one that is already waiting for approval.',
    ],
    lost: ['One in ten of the people on a list is not contacted.', 'A small list cannot answer: at a usual rate of 8%, seeing two points needs about 16,000 numbers.'],
    tryIt: 'Open the campaign about modems, which had too few.',
  },
  {
    code: 'IM-15', group: 'planning', title: 'Campaign lists from more views',
    summary: 'By the age of the phone, by how long it has been held, and for IoT devices.',
    pages: [{ label: 'Lifecycle', route: '/planning?tab=lifecycle', at: 'numbersBy.age' }, { label: 'IoT fleet', route: '/planning?tab=iot', at: 'screens.planning.theNumbers' }],
    problem: ['Only the views on the 2G/3G sunset, eSIM and the second SIM can give a campaign list.'],
    change: ['The same dialog, the same reason and the same second person, on two more views.', 'A segment can narrow any list.'],
    lost: ['Nothing.'],
    tryIt: 'Choose the oldest phones and ask for a list.',
  },
  {
    code: 'IM-14', group: 'planning', title: 'Our bands',
    summary: 'The bands of our own network, entered on a page.',
    pages: [{ label: 'Bands and 5G', route: '/planning?tab=bands', at: 'ourBands.title' }],
    problem: ['Which phones support our bands has been ready since October, and shows nothing: the bands are a setting on the server, and still empty.'],
    change: ['A card with our LTE and 5G bands, and who entered them. Every model is matched at once.', 'Until they are entered, the card asks for them and two empty comparisons are not drawn.'],
    lost: ['Nothing.'],
    tryIt: 'Enter 3, 7, 20 and 78.',
  },
  {
    code: 'NF-12', group: 'planning', title: 'eSIMs certainly in use',
    summary: 'Every SIM in a phone made without a SIM slot is an eSIM.',
    pages: [{ label: 'eSIM', route: '/planning?tab=esim', at: 'esimCertain.title' }],
    problem: ['Nothing in the files says which SIM is an eSIM, so the page gives no number at all.'],
    change: ['One small card: 2,867 on 31 October. It says that there are more.'],
    lost: ['It is a floor, not the total.'],
    tryIt: 'Read the card.',
  },

  // --- Dashboards and reports ----------------------------------------------------------------------------------------
  {
    code: 'NF-16', group: 'dashboards', title: 'What changed, in sentences',
    summary: 'The few largest movements after each file, and what made them.',
    pages: [{ label: 'The default dashboard', route: '/', at: 'dashboard.titles.whatChanged' }],
    problem: ['The figures move every day, and each person works out the reason alone.'],
    change: [
      'Three to eight sentences for a day, a week or a month, each with a link to the page behind it.',
      'They come from rules, not from a language model. A cause is named only where the figures add up.',
      'A movement smaller than the usual one is not mentioned.',
    ],
    lost: ['One more card on the dashboard that everybody opens.'],
    tryIt: 'Follow one of the sentences.',
  },
  {
    code: 'NF-15', group: 'dashboards', title: 'Monthly report',
    summary: 'The month as a page to print, in English or Persian.',
    pages: [{ label: 'November', route: '/reports/2026-11', today: null }, { label: 'All reports', route: '/reports', today: null }],
    problem: ['Whoever reports to management copies figures from several pages, each at another moment.'],
    change: [
      'Written once, after the last file of the month, and kept: what changed, day by day, makers and models, abilities, changes of SIM and handset, risk, and the files behind it.',
      'Counts only, never an identifier. One CSV holds every figure.',
      'If a day is imported again later, the report names that day and keeps its figures.',
    ],
    lost: ['One more item in the sidebar.', 'No e-mail until the mail relay exists. The bell says when it is ready.'],
    tryIt: 'Change its language, or press Print.',
  },
  {
    code: 'NF-14', group: 'dashboards', title: 'Tell me when',
    summary: 'A limit on a figure: above, below, or moving by more than.',
    pages: [{ label: 'On a figure', route: '/dashboards/41', press: 'css:.-me-2 button[aria-controls]||alerts.open' }, { label: 'My limits', route: '/settings/notifications', at: 'alerts.list' }],
    problem: ['To know that a figure passed a limit, somebody has to look every day.'],
    change: ['Set from the menu of a key figure, with that card’s own filters.', 'Checked after each daily file. The bell says it once each time the limit is passed.'],
    lost: ['At most 20 for each person.'],
    tryIt: 'Set a limit of your own, then see it under Settings, Notifications.',
  },
  {
    code: 'IM-02', group: 'dashboards', title: 'A text card and a goal',
    summary: 'A sentence for the meeting, and the target beside the figure.',
    pages: [{ label: 'A team’s dashboard', route: '/dashboards/41' }],
    problem: ['A dashboard shows figures, and has no place for what they mean or where they should be.'],
    change: ['A card for text: paragraphs, a list, bold words, and links to pages of this product only.', 'A goal on a figure says how far off it is. On the chart it is a dashed line.'],
    lost: ['Nothing.'],
    tryIt: 'Press Edit, then add a text card.',
  },
  {
    code: 'IM-03', group: 'dashboards', title: 'Earlier versions',
    summary: 'The last 15 saves of a dashboard, and a way back.',
    pages: [{ label: 'From the menu', route: '/dashboards/41', press: 'shell.moreOnDashboard||versions.open' }],
    problem: ['A mistaken save is final.'],
    change: ['Each save shows who, when and which cards changed. One can be looked at and brought back.', 'Bringing one back makes a new version, so nothing is lost by it.'],
    lost: ['Nothing.'],
    tryIt: 'Look at one, then bring it back.',
  },
  {
    code: 'official', group: 'dashboards', title: 'Official dashboards',
    summary: 'A mark for the dashboards whose figures are the ones to use.',
    pages: [{ label: 'An official one', route: '/dashboards/35' }],
    problem: ['Of five dashboards about the same thing, nobody can tell which one counts.'],
    change: ['An administrator gives the mark. It stands beside the name and in the list.'],
    lost: ['Nothing.'],
    tryIt: 'Open the list of dashboards.',
  },
  {
    code: 'wall', group: 'dashboards', title: 'On a wall',
    summary: 'Chosen dashboards fill the screen in turn.',
    pages: [{ label: 'From the menu', route: '/dashboards/35', press: 'shell.moreOnDashboard||wall.open' }],
    problem: ['Full screen shows one dashboard and stays there.'],
    change: ['Choose the dashboards and how long each stays, from 15 seconds to 5 minutes. Esc ends it.'],
    lost: ['The sign-in policy still ends the session, so a wall is signed in once a day.'],
    tryIt: 'Choose two dashboards, then Show.',
  },

  // --- Data quality and imports --------------------------------------------------------------------------------------
  {
    code: 'IM-20', group: 'data', title: 'A defect has a life',
    summary: 'Open, sent to the operator, closed: the state of a data defect is in the product.',
    pages: [{ label: 'Data quality', route: '/quality', at: 'screens.quality.dayByDay' }, { label: 'The defect', route: '/cases/1044', today: null }],
    problem: ['The defect of SIMs with several numbers has been open since July. Where it stands is written in a document.'],
    change: ['Each check shows its case. A new flagged day joins the open one instead of making another.', 'It ends as corrected, accepted as it is, or not a defect.'],
    lost: ['Somebody has to say when it was sent, and what came back.'],
    tryIt: 'Open the case from the page.',
  },
  {
    code: 'NF-22', group: 'data', title: 'Evidence for the operator',
    summary: 'One press makes the page to send, with examples in a file.',
    pages: [{ label: 'The page', route: '/cases/1044/evidence', today: null }],
    problem: ['Two such files were written by hand this autumn.'],
    change: ['The days, the counts against the usual ones, what it does to our figures and the questions to answer, in English or Persian.', 'The 200 examples are a file of their own, and follow the rule for taking identifiers out.'],
    lost: ['Nothing.'],
    tryIt: 'Change its language, or press Print.',
  },
  {
    code: 'IM-21', group: 'data', title: 'A trend for each category',
    summary: 'And a new category, leftovers: bindings the feed never removed.',
    pages: [{ label: 'Data quality', route: '/quality', at: 'dashboard.widget.options.identifiers' }],
    problem: ['The categories show the newest run only. Leftovers, a third of what we call active, are not on the page at all.'],
    change: ['A small line of the last runs in each row.', 'Leftovers: 39 million of 116 million active bindings on 31 October, more than one for a SIM.'],
    lost: ['The lines start the day this is built.'],
    tryIt: 'Open the row Leftovers.',
  },
  {
    code: 'IM-22', group: 'data', title: 'What a new GSMA version moves',
    summary: 'The figures it changes, before it is activated.',
    pages: [{ label: 'Imports', route: '/imports', press: 'tacEffect.open' }],
    problem: ['Today’s comparison counts models added and changed. It does not say whether anybody uses them.'],
    change: ['How many active bindings get another model, maker or ability, which shares of the network move, and how long the recount takes.', 'The last real change was measured: 605 new models, of which 9 are in use here.'],
    lost: ['Nothing.'],
    tryIt: 'Press “What it moves”.',
  },

  // --- Audit and administration --------------------------------------------------------------------------------------
  {
    code: 'NF-25', group: 'admin', title: 'Who looked at what',
    summary: 'Unusual look-ups, and who looked up one identifier.',
    pages: [{ label: 'Look-ups', route: '/monitoring/lookups', today: null }],
    problem: ['The audit log says who looked something up and when. It never says what, so two entries about the same number cannot be told.'],
    change: [
      'Each look-up also keeps a code made from the identifier with a key only the server has. The number cannot be read back from it.',
      'Four things are worth asking about: far more than usual, odd hours, the same identifier by many people, and one’s own number.',
      'A line is a reason to ask, not a finding. Whoever asked writes the explanation.',
    ],
    lost: ['Colleagues’ work is looked at. Help tells everybody what is counted.', 'It starts the day this is built: earlier entries never said what.'],
    tryIt: 'Explain one of the lines.',
  },
  {
    code: 'NF-26', group: 'admin', title: 'Access review',
    summary: 'Twice a year somebody confirms what each person may do.',
    pages: [{ label: 'Access review', route: '/settings/access-review', today: null }],
    problem: ['Users shows the last sign-in. Nothing ever asks whether a person still needs what they hold.'],
    change: ['On 1 June and 1 December, every account with its roles, its last sign-in and the permissions it did not use.', 'Each is kept or changed. Nobody decides about themselves, and nothing is taken away by itself.'],
    lost: ['About half an hour of an administrator’s time, twice a year.'],
    tryIt: 'Keep one, then undo it.',
  },
  {
    code: 'IM-23', group: 'admin', title: 'Who calls the API',
    summary: 'Calls, refusals and the last call of each system.',
    pages: [{ label: 'API clients', route: '/settings/api-clients' }],
    problem: ['A system that never calls, or is refused all day, looks like any other.'],
    change: ['Calls of 30 days, how many were refused, and the last one. Opened: what it asked for, and why it was refused.'],
    lost: ['Nothing.'],
    tryIt: 'Open Tessera.',
  },
  {
    code: 'sets', group: 'admin', title: 'Starting sets for a role',
    summary: 'A new role starts from customer care, fraud, planning and so on.',
    pages: [{ label: 'New role', route: '/settings/roles', press: 'screens.roles.newRole' }],
    problem: ['A new role starts empty, and somebody has to choose among 38 permissions.'],
    change: ['Seven sets, or a copy of a role that exists. They only tick the boxes.'],
    lost: ['Nothing.'],
    tryIt: 'Choose Customer care.',
  },

  // --- Everywhere ----------------------------------------------------------------------------------------------------
  {
    code: 'NF-19', group: 'all', title: 'Search from anywhere',
    summary: 'Ctrl+K: pages, dashboards, device models and help.',
    pages: [{ label: 'Search', route: '/planning?tab=esim', press: 'css:[aria-keyshortcuts]' }],
    problem: ['No search spans the product.'],
    change: ['One box for everything a person may open.', 'An identifier is not looked up there. The box offers to look it up in Explorer, where the permission is checked and the audit entry is written.'],
    lost: ['One more button at the top of the sidebar.'],
    tryIt: 'Type A54, or a number.',
  },
  {
    code: 'IM-24', group: 'all', title: 'What’s new',
    summary: 'A short page after each release, for the people who use the product.',
    pages: [{ label: 'What’s new', route: '/help/whats-new', today: null }],
    problem: ['The changelog is on GitHub, and is written for developers.'],
    change: ['Two lines for each novelty, with a link to it. A novelty on a page somebody may not open is not shown to them.', 'A dot on Help until the page is opened.'],
    lost: ['Somebody writes two lines more for each release.'],
    tryIt: 'Follow one of the links.',
  },
]

export const decisions: { title: string; text: string; item: string }[] = [
  { item: 'NF-02', title: 'Confirming a case', text: 'Two people: one proposes, another confirms. With one person’s word it would be quicker, and Confirmed fraud would rest on one opinion.' },
  { item: 'NF-03', title: 'When a machine SIM is listed', text: 'From 7 days in a phone, in a series where 90% of the SIMs have only been in machines.' },
  { item: 'NF-04', title: 'When an IMEI counts as shared', text: 'More than 50 SIMs in 30 days. A limit that names more than 10,000 IMEIs is refused.' },
  { item: 'NF-11', title: 'Holding back a tenth of a campaign', text: 'On for every list, and can be switched off for one. Which number was in which part is deleted after 120 days.' },
  { item: 'NF-16', title: 'A new card on the default dashboard', text: '“What changed” stands under the key figures, for everybody.' },
  { item: 'NF-15', title: 'What the monthly report holds', text: 'The nine parts of the November example. Tell me if one should go or is missing.' },
  { item: 'NF-28', title: 'Who may issue an official extract', text: 'Administrators only, until you name somebody else.' },
  { item: 'NF-25', title: 'A code for each identifier looked up', text: 'Kept in the audit log from the day this is built. Without it, “the same number by many people” cannot be answered.' },
  { item: 'NF-26', title: 'When access is reviewed', text: '1 June and 1 December, open for a month.' },
]

/** The new permissions and who gets them at first. */
export const permissions: { name: string; does: string; roles: string }[] = [
  { name: 'case.view', does: 'See cases and what is watched', roles: 'Analyst, Administrator, Auditor' },
  { name: 'case.work', does: 'Open, work on and close cases', roles: 'Analyst, Administrator' },
  { name: 'catalogue.manage', does: 'Keep tags, vendor names and our bands', roles: 'Administrator' },
  { name: 'extract.issue', does: 'Issue an official extract', roles: 'Administrator' },
]

export const waiting: { code: string; title: string; text: string }[] = [
  { code: 'NF-18', title: 'Questions in plain words', text: 'Needs a language model inside the network, and a machine for it.' },
  { code: 'NF-21', title: 'A new full dump', text: 'Off, by your word of 22 December.' },
  { code: 'NF-23', title: 'SIM catalogue', text: 'Needs one file from Ganjineh or the card team: which range of SIMs is which card.' },
  { code: 'NF-27', title: 'A training copy', text: 'Needs a place to run. This prototype, which has no server and no real data, could serve as one.' },
  { code: '', title: 'E-mail for reports and limits', text: 'Needs the mail relay.' },
]

/** For somebody with ten minutes. */
export const first = ['NF-02', 'NF-16', 'NF-15', 'NF-11', 'NF-10', 'NF-25']

export const corrected: string[] = [
  'Data freshness on the dashboard and one sentence on Bands and 5G: stray gaps around a link.',
  'Bar charts that stand upright: the figure over the highest bar was cut at the top.',
  'Risk lists: the unit in the field More than was cut, and a double gap stood before the last day.',
  'Data-quality signals on a dashboard: a long figure broke over two lines on a narrow card.',
  'API clients: the day a secret was set moves into the opened row, so its line does not break five times.',
  'Audit log: the names under Who started a little to the right of their heading.',
  'Full screen on a dashboard: a thin black strip stood at the right edge.',
  'Persian, risk lists and Devices: model names stood at the far end of their column, away from its heading.',
  'Persian, Network planning, eSIM: one topic was still in English inside its sentence.',
]
