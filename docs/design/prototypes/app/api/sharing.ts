/** Who a dashboard or a saved query is shared with (IM-10): one list of people and roles, whatever is shared. */
import type { ShareSubject } from '@/api/dashboards'
import type { Grant } from '@/api/sharing'
import { ago } from './days'
import { ME, NIMA, on, Refusal, REZA, wrote } from './server'

const PEOPLE: ShareSubject[] = [
  { type: 'user', id: 2, name: REZA, detail: wrote('Fraud and security', 'تقلب و امنیت') }, { type: 'user', id: 3, name: NIMA, detail: wrote('Data operations', 'عملیات داده') },
  { type: 'user', id: 4, name: wrote('Leila Azimi', 'لیلا عظیمی'), detail: wrote('Network planning', 'برنامه‌ریزی شبکه') }, { type: 'user', id: 5, name: wrote('Omid Rahimi', 'امید رحیمی'), detail: wrote('Marketing', 'بازاریابی') },
]
const ROLES: ShareSubject[] = [{ type: 'role', id: 11, name: wrote('Analyst', 'تحلیلگر'), detail: null }, { type: 'role', id: 12, name: wrote('Viewer', 'بیننده'), detail: null }]
on('GET /dashboards/share-directory', ({ query }) => {
  const term = (query.get('q') ?? '').trim().toLowerCase()
  const match = (s: ShareSubject) => `${s.name} ${s.detail ?? ''}`.toLowerCase().includes(term)
  return { users: PEOPLE.filter(match), roles: ROLES.filter(match) }
})

const granted = new Map<string, Grant[]>()
export const grantsOf = (path: string) => granted.get(path) ?? []
let next = 300
export function grant(path: string, subject: ShareSubject, minutes = 0, level: Grant['level'] = 'viewer'): Grant {
  const made: Grant = { id: ++next, subjectType: subject.type, subjectId: subject.id, subjectName: subject.name, subjectDetail: subject.detail, level, grantedAt: ago(minutes), grantedBy: ME }
  granted.set(path, [...grantsOf(path), made])
  return made
}
for (const root of ['/dashboards', '/explorer/saved']) {
  on(`GET ${root}/:id/grants`, ({ at }) => ({ grants: grantsOf(`${root}/${at[0]}`), maxGrants: 100 }))
  on(`POST ${root}/:id/grants`, ({ at, body }) => {
    const subject = [...PEOPLE, ...ROLES].find((s) => s.type === body.subjectType && s.id === body.subjectId)
    return subject ? grant(`${root}/${at[0]}`, subject, 0, body.level) : new Refusal(404, 'Not found.')
  })
  on(`PUT ${root}/:id/grants/:grant`, ({ at, body }) => {
    const found = grantsOf(`${root}/${at[0]}`).find((g) => g.id === Number(at[1]))
    if (found) found.level = body.level
    return found ?? new Refusal(404, 'Not found.')
  })
  on(`DELETE ${root}/:id/grants/:grant`, ({ at }) => { granted.set(`${root}/${at[0]}`, grantsOf(`${root}/${at[0]}`).filter((g) => g.id !== Number(at[1]))) })
}
grant('/explorer/saved/1', PEOPLE[0]!, 60 * 24 * 9)
grant('/explorer/saved/1', ROLES[0]!, 60 * 24 * 9)
