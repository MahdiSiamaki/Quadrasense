/** Every figure, name and identifier in the prototypes is made up. Nothing here was read from the product's data. */
export const ROUTES = [
  ['GET', '/api/v1/imports/{id}', '/api/v1/imports/{id:long}'],
  ['GET', '/api/v1/devices', '/api/v1/devices'],
  ['GET', '/api/v1/devices/{tac}/image', '/api/v1/devices/{tac:regex(^[0-9]{{8}}$)}/image'],
  ['POST', '/api/v1/dashboards/{id}/widgets/{widget}/data', '/api/v1/dashboards/{id:guid}/widgets/{widgetId}/data'],
  ['GET', '/api/v1/risk/overview', '/api/v1/risk/overview'],
  ['POST', '/api/v1/explorer/query', '/api/v1/explorer/query'],
  ['GET', '/api/v1/data-through', '/api/v1/data-through'],
] as const

export interface Event {
  id: string
  at: string
  level: 'info' | 'warning' | 'error'
  method: string
  route: string
  /** As the server registers it, which is what the page shows today. */
  raw: string
  status: number
  ms: number
  request: string
}
const TIMES = [601, 471, 850, 1240, 1030, 123, 515, 733, 37, 1980, 155, 15]
export const EVENTS: Event[] = TIMES.map((ms, i) => {
  const [method, route, raw] = ROUTES[(i * 3) % ROUTES.length]!
  const status = i === 3 ? 404 : i === 4 || i === 9 ? 500 : 200
  return {
    id: `e${i}`,
    at: new Date(Date.UTC(2026, 11, 13, 15, 4, 51) - i * 41_000).toISOString(),
    level: status === 500 ? 'error' : status === 404 ? 'warning' : 'info',
    method,
    route,
    raw,
    status,
    ms,
    request: `0HN000000000${i}:00000001`,
  }
})
const source = (i: number, count: number, errors: number) => ({ method: ROUTES[i]![0], route: ROUTES[i]![1], raw: ROUTES[i]![2], count, errors })
export const SOURCES = [source(1, 5200, 0), source(4, 2600, 0), source(2, 1733, 37), source(3, 1300, 4), source(5, 1040, 12), source(0, 867, 0)]

export interface Model {
  name: string
  vendor: string
  tac: string
  type: string
  bindings: number
  handsets: number
  age: number
}
const model = (name: string, vendor: string, tac: string, type: string, bindings: number, handsets: number, age = 900): Model => ({ name, vendor, tac, type, bindings, handsets, age })
export const MODELS = [
  model('Galaxy A54 5G', 'Samsung', '35000001', 'Smartphone', 300_100, 208_400),
  model('EC200U-EU', 'Quectel', '86000002', 'Modem', 297_300, 253_500),
  model('Redmi Note 12S', 'Xiaomi', '86000003', 'Smartphone', 225_500, 150_800),
  model('iPhone 13', 'Apple', '35000004', 'Smartphone', 210_200, 147_700),
  model('Galaxy A16', 'Samsung', '35000005', 'Smartphone', 199_500, 131_300),
  model('Nokia 105', 'HMD', '35000006', 'Feature phone', 184_000, 156_600),
  model('Redmi 9A', 'Xiaomi', '86000007', 'Smartphone', 176_400, 133_700),
  model('Galaxy S23 FE', 'Samsung', '35000008', 'Smartphone', 163_500, 119_000),
]
export const NEW_MODELS = [
  model('Example P20', 'Example Mobile', '99000001', 'Smartphone', 2, 2, 0),
  model('Galaxy S26 Ultra', 'Samsung', '35000009', 'Smartphone', 41, 38, 1),
  model('Pixel 10a', 'Google', '35000010', 'Smartphone', 12, 12, 2),
  model('Example Tab 8', 'Example Mobile', '99000002', 'Tablet', 5, 5, 4),
  model('Redmi 15C', 'Xiaomi', '86000011', 'Smartphone', 214, 201, 6),
]

export interface RiskRow {
  key: string
  level: 'RiskSignal' | 'Anomaly'
  sims: number
  numbers: number
  device: string
  type: string
  days: number
  oneDay: number
  reasons: number
  aside: number
  ever: number
  notRemoved: number
}
const risk = (i: number, sims: number, numbers: number, device: string, type: string, days: number, oneDay: number): RiskRow => ({
  key: `35000000 00000${i}`,
  level: i < 4 ? 'RiskSignal' : 'Anomaly',
  sims,
  numbers,
  device,
  type,
  days,
  oneDay,
  reasons: i < 4 ? 3 : 1,
  aside: (i * 7) % 23,
  ever: sims + 131 + i * 9,
  notRemoved: sims - 57 - i * 3,
})
export const RISK_ROWS = [
  risk(1, 318, 301, 'Nokia 1280', 'Feature phone', 29, 44),
  risk(2, 305, 297, 'Nokia 105', 'Feature phone', 30, 39),
  risk(3, 298, 290, 'Galaxy A30s', 'Smartphone', 27, 51),
  risk(4, 294, 262, 'MF283', 'Modem', 30, 22),
  risk(5, 291, 284, 'Nokia 110', 'Feature phone', 28, 37),
  risk(6, 288, 281, 'Redmi 9A', 'Smartphone', 30, 33),
  risk(7, 287, 240, 'EC200U-EU', 'Modem', 30, 18),
  risk(8, 285, 279, 'Nokia 130', 'Feature phone', 26, 48),
]

/** A rule, how many it lists, and how many more pass it only through faults in the daily files. */
export const RULES: Array<{ rule: string; listed: number; defects: number }> = [
  { rule: 'SharedImeiSims30', listed: 412, defects: 0 },
  { rule: 'SharedImeiNumbers30', listed: 398, defects: 0 },
  { rule: 'SharedImeiSimsEver', listed: 534, defects: 0 },
  { rule: 'SharedImeiSimsNotRemoved', listed: 377, defects: 0 },
  { rule: 'HighDeviceCount30', listed: 294, defects: 37 },
  { rule: 'RapidDeviceChange7', listed: 408, defects: 13 },
  { rule: 'Randomisation20', listed: 164, defects: 0 },
  { rule: 'RepeatedSimChange7', listed: 92, defects: 1436 },
]

export const TYPES: Array<{ name: string; count: number }> = [
  { name: 'Modem', count: 184 },
  { name: 'Smartphone', count: 105 },
  { name: 'Not in GSMA', count: 22 },
  { name: 'Module', count: 8 },
  { name: 'Tablet', count: 8 },
  { name: 'Feature phone', count: 7 },
  { name: 'Dongle', count: 6 },
  { name: 'IoT Device', count: 6 },
  { name: 'Handheld', count: 3 },
  { name: 'WLAN Router', count: 3 },
]
