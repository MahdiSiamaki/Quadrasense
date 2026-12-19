import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

it('builds the interface inventory using only declared direct dependencies', () => {
  const read = (file: string) => readFileSync(resolve(file), 'utf8')
  const manifest = JSON.parse(read('package.json'))
  const lock = JSON.parse(read('package-lock.json')).packages['']
  const definition = read('vite.config.ts').match(/const uiStack = Object\.fromEntries\(\[([\s\S]+?)\]\.map\(/)?.[1]
  expect(definition).toBeTruthy()
  const stack = [...definition!.matchAll(/'([^']+)'/g)].map(match => match[1]!)
  expect(stack).toContain('vue')
  for (const packages of [manifest, lock]) {
    const direct = { ...packages.dependencies, ...packages.devDependencies }
    expect(stack.filter(name => !Object.hasOwn(direct, name))).toEqual([])
  }
})
