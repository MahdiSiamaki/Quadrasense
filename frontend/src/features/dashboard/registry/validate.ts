/**
 * The contract's rules in the browser, so a form can say what is wrong before anything is sent and a
 * save can be refused before it reaches the server. The server's `DashboardDefinitionValidator` is
 * authoritative; this mirrors it closely enough that it is never the one to say no first.
 */
import type { DashboardDefinition, DashboardLens, WidgetConfig, WidgetInstance } from '../types/definition'
import type { FieldError } from '../types/widget'
import { CONTRACT, typeSpec, type ConfigFieldSpec } from './contract'
import type { Problem } from './words'
import { isValidRange, supportsCountBy, supportsRange } from '../composables/lens'

export const INSTANCE_ID = /^w_[a-z0-9]{6,32}$/

const LENS_KEYS = ['countBy', 'includeUnknownDevice', 'range', 'vendor', 'deviceType', 'operatingSystem', 'tac', 'segment'] as const
const IDENTIFIER_FIELDS = new Set(['msisdn', 'imsi', 'imei'])

function isIsoDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

/** Every field of the type, defaults filled; unknown fields dropped. */
export function normalizeConfig(type: string, config: WidgetConfig): WidgetConfig {
  const spec = typeSpec(type)
  if (!spec) return { ...config }
  const result: WidgetConfig = {}
  for (const [name, field] of Object.entries(spec.config)) {
    result[name] = Object.hasOwn(config, name) ? config[name] : structuredClone(field.default)
  }
  return result
}

function fieldError(name: string, value: unknown, field: ConfigFieldSpec): Problem | null {
  if (value === null || value === undefined) {
    if (field.required) return { reason: 'required' }
    return field.nullable || value === undefined ? null : { reason: 'needed' }
  }

  switch (field.kind) {
    case 'enum':
      return typeof value === 'string' && field.values!.includes(value) ? null : { reason: 'notAllowed' }
    case 'enumList': {
      if (!Array.isArray(value)) return { reason: 'list' }
      if (value.some((v) => typeof v !== 'string' || !field.values!.includes(v))) return { reason: 'itemNotAllowed' }
      if (new Set(value).size !== value.length) return { reason: 'itemTwice' }
      if (field.minItems !== undefined && value.length < field.minItems) return { reason: 'chooseAtLeast', values: { n: field.minItems } }
      if (field.maxItems !== undefined && value.length > field.maxItems) return { reason: 'chooseAtMost', values: { n: field.maxItems } }
      return null
    }
    case 'int': {
      if (typeof value !== 'number' || !Number.isInteger(value)) return { reason: 'wholeNumber' }
      if (field.min !== undefined && value < field.min) return { reason: 'atLeast', values: { n: field.min } }
      if (field.max !== undefined && value > field.max) return { reason: 'atMost', values: { n: field.max } }
      return null
    }
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return { reason: 'number' }
      if (field.min !== undefined && value < field.min) return { reason: 'atLeast', values: { n: field.min } }
      if (field.max !== undefined && value > field.max) return { reason: 'atMost', values: { n: field.max } }
      return null
    }
    case 'bool':
      return typeof value === 'boolean' ? null : { reason: 'onOrOff' }
    case 'string': {
      if (typeof value !== 'string') return { reason: 'text' }
      const text = value.trim()
      if (field.maxLength !== undefined && text.length > field.maxLength) return { reason: 'characters', values: { n: field.maxLength } }
      if (field.required && text.length === 0) return { reason: 'required' }
      if (text.length > 0 && field.pattern && !new RegExp(field.pattern).test(text)) return { reason: 'format' }
      return null
    }
    case 'stringList': {
      if (!Array.isArray(value)) return { reason: 'list' }
      if (value.some((v) => typeof v !== 'string' || v.trim() === '' || (field.maxLength !== undefined && v.trim().length > field.maxLength)))
        return { reason: 'emptyItem' }
      if (field.maxItems !== undefined && value.length > field.maxItems) return { reason: 'items', values: { n: field.maxItems } }
      return null
    }
    case 'date':
      return isIsoDate(value) ? null : { reason: 'date' }
    case 'range':
      return typeof value === 'string' && isValidRange(value) ? null : { reason: 'range' }
    case 'explorerQuery':
      return explorerQueryError(value)
  }
  return { reason: 'unknownKind', values: { name } }
}

/**
 * A structural check only; the server runs the Explorer's own validator. What matters here is the
 * rule that keeps identifiers out of a shared definition: none in where, groupBy, columns or sort.
 */
function explorerQueryError(value: unknown): Problem | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { reason: 'buildQuery' }
  const q = value as Record<string, unknown>
  if (q.dataset !== 'Bindings' && q.dataset !== 'Events') return { reason: 'dataset' }
  if (!Array.isArray(q.measures) || q.measures.length === 0) return { reason: 'measure' }

  const fields: string[] = []
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    const n = node as Record<string, unknown>
    if (typeof n.field === 'string') fields.push(n.field)
    if (Array.isArray(n.children)) n.children.forEach(walk)
  }
  walk(q.where)
  for (const list of [q.groupBy, q.columns]) if (Array.isArray(list)) fields.push(...list.filter((f): f is string => typeof f === 'string'))
  if (Array.isArray(q.sort)) for (const s of q.sort) if (s && typeof s === 'object' && typeof (s as { field?: unknown }).field === 'string') fields.push((s as { field: string }).field)

  return fields.some((f) => IDENTIFIER_FIELDS.has(f)) ? { reason: 'identifiers' } : null
}

/** What is wrong with a config, field by field. */
export function validateConfig(type: string, config: WidgetConfig): FieldError[] {
  const spec = typeSpec(type)
  if (!spec) return [{ field: 'type', reason: 'unknownType' }]

  const errors: FieldError[] = []
  for (const name of Object.keys(config)) {
    if (!Object.hasOwn(spec.config, name)) errors.push({ field: name, reason: 'notASetting' })
  }
  for (const [name, field] of Object.entries(spec.config)) {
    const problem = fieldError(name, config[name], field)
    if (problem) errors.push({ field: name, ...problem })
  }
  return errors
}

/**
 * What is wrong with a view - a dashboard's defaults, or the settings one widget overrides - field by
 * field, as `<path>.<key>`. With a type, also whether that widget can take each setting at all.
 */
export function validateLens(lens: DashboardLens, path: string, type?: string): FieldError[] {
  const spec = type ? typeSpec(type) : undefined
  const errors: FieldError[] = []
  for (const [key, value] of Object.entries(lens)) {
    if (value === undefined || value === null) continue
    const field = `${path}.${key}`
    if (!(LENS_KEYS as readonly string[]).includes(key)) {
      errors.push({ field, reason: 'notAView' })
      continue
    }
    if (spec) {
      const supported =
        key === 'countBy'
          ? supportsCountBy(spec) && spec.measures.includes(value as string)
          : key === 'range'
            ? supportsRange(spec)
            : (spec.filters as string[]).includes(key)
      if (!supported) {
        errors.push({ field, reason: 'cannotTake' })
        continue
      }
    }
    const ok =
      key === 'countBy'
        ? CONTRACT.lens.countBy.includes(value as string)
        : key === 'includeUnknownDevice'
          ? typeof value === 'boolean'
          : key === 'range'
            ? isValidRange(value as string)
            : key === 'tac'
              ? typeof value === 'string' && new RegExp(CONTRACT.lens.tacPattern).test(value)
              : key === 'segment'
              ? typeof value === 'string' && new RegExp(CONTRACT.lens.segmentPattern).test(value)
              : typeof value === 'string' && value.trim() !== '' && value.trim().length <= CONTRACT.lens.textFilterMaxLength
    if (ok) continue
    if (key === 'tac') errors.push({ field, reason: 'eightDigits' })
    else if (key === 'vendor' || key === 'deviceType' || key === 'operatingSystem')
      errors.push({ field, reason: 'characters', values: { n: CONTRACT.lens.textFilterMaxLength } })
    else errors.push({ field, reason: 'value' })
  }
  return errors
}

/** What is wrong with one widget instance. */
export function validateInstance(instance: WidgetInstance): FieldError[] {
  const errors: FieldError[] = []
  const spec = typeSpec(instance.type)
  if (!INSTANCE_ID.test(instance.id)) errors.push({ field: 'id', reason: 'widgetId' })
  if (!spec) return [...errors, { field: 'type', reason: 'unknownType' }]
  if (instance.configVersion !== spec.configVersion) errors.push({ field: 'configVersion', reason: 'otherVersion' })
  if ((instance.title?.trim().length ?? 0) > CONTRACT.limits.titleMaxLength)
    errors.push({ field: 'title', reason: 'characters', values: { n: CONTRACT.limits.titleMaxLength } })
  if ((instance.subtitle?.trim().length ?? 0) > CONTRACT.limits.subtitleMaxLength)
    errors.push({ field: 'subtitle', reason: 'characters', values: { n: CONTRACT.limits.subtitleMaxLength } })

  errors.push(...validateConfig(instance.type, instance.config).map((e) => ({ ...e, field: `config.${e.field}` })))
  errors.push(...validateLens(instance.overrides ?? {}, 'overrides', instance.type))

  const { x, y, w, h } = instance.layout
  const columns = CONTRACT.limits.gridColumns
  if (![x, y, w, h].every(Number.isInteger)) errors.push({ field: 'layout', reason: 'wholePositions' })
  else {
    if (x < 0 || x + w > columns) errors.push({ field: 'layout.x', reason: 'insideColumns', values: { n: columns } })
    if (y < 0 || y > CONTRACT.limits.maxRows) errors.push({ field: 'layout.y', reason: 'insideGrid' })
    if (w < spec.size.minW || w > columns) errors.push({ field: 'layout.w', reason: 'columnsWide', values: { min: spec.size.minW, max: columns } })
    if (h < spec.size.minH || h > CONTRACT.limits.maxWidgetHeight)
      errors.push({ field: 'layout.h', reason: 'rowsTall', values: { min: spec.size.minH, max: CONTRACT.limits.maxWidgetHeight } })
  }
  return errors
}

export interface DefinitionLimits {
  maxWidgets: number
}

/** What is wrong with a whole definition, prefixed with each widget's position. */
export function validateDefinition(definition: DashboardDefinition, limits: DefinitionLimits = { maxWidgets: 24 }): FieldError[] {
  const errors: FieldError[] = []
  if (definition.schemaVersion !== 1) errors.push({ field: 'schemaVersion', reason: 'newerSchema' })
  if (!CONTRACT.lens.refreshMinutes.includes(definition.refreshMinutes)) errors.push({ field: 'refreshMinutes', reason: 'interval' })
  errors.push(...validateLens(definition.defaults ?? {}, 'defaults'))
  if (definition.widgets.length > limits.maxWidgets)
    errors.push({ field: 'widgets', reason: 'tooManyWidgets', values: { n: limits.maxWidgets } })

  const seen = new Set<string>()
  definition.widgets.forEach((w, i) => {
    if (seen.has(w.id)) errors.push({ field: `widgets[${i}].id`, reason: 'sameId' })
    seen.add(w.id)
    errors.push(...validateInstance(w).map((e) => ({ ...e, field: `widgets[${i}].${e.field}` })))
  })
  return errors
}
