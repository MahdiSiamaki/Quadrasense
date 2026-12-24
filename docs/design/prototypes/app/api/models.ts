/** Common models, and identifiers for them that no subscriber has: each holds the run 1234. */
import { chance } from './days'
import list from './models.json'

export interface Model { tac: string; brand: string; vendor: string; maker: string; model: string; name: string; type: string; system: string; slots: string; imeis: string; allocated: string; bindings: number }
export const MODELS: Model[] = list
const byTac = new Map(MODELS.map((m) => [m.tac, m]))
export const modelOf = (tac: string | null | undefined) => byTac.get((tac ?? '').slice(0, 8)) ?? null

const digits = (words: string, n: number) => String(Math.floor(chance(words) * 10 ** n)).padStart(n, '0')
export const imeiOf = (tac: string, words: string) => `${tac}1234${digits(words, 2)}`
export const imsiOf = (words: string) => `432111234${digits(words, 6)}`
export const numberOf = (words: string) => `91${digits(`${words}a`, 1)}1234${digits(words, 3)}`
export const pick = <T>(from: T[], words: string): T => from[Math.floor(chance(words) * from.length)]!
