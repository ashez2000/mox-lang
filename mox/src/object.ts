import type { BlockStatement, Identifier } from './ast'

export type MoxObject =
  | NullObject
  | IntegerObject
  | BooleanObject
  | StringObject
  | ReturnValueObject
  | FunctionObject
  | BuiltinObject
  | ArrayObject
  | HashObject

export interface NullObject {
  readonly kind: 'Null'
}

export interface IntegerObject {
  readonly kind: 'Integer'
  readonly value: bigint
}

export interface BooleanObject {
  readonly kind: 'Boolean'
  readonly value: boolean
}

export interface StringObject {
  readonly kind: 'String'
  readonly value: string
}

export interface ReturnValueObject {
  readonly kind: 'ReturnValue'
  readonly value: MoxObject
}

export interface FunctionObject {
  readonly kind: 'Function'
  readonly parameters: readonly Identifier[]
  readonly body: BlockStatement
  readonly env: Environment
}

export type BuiltinFunction = (args: readonly MoxObject[]) => MoxObject

export interface BuiltinObject {
  readonly kind: 'Builtin'
  readonly fn: BuiltinFunction
}

export interface ArrayObject {
  readonly kind: 'Array'
  readonly elements: readonly MoxObject[]
}

export interface HashEntry {
  readonly key: HashableObject
  readonly value: MoxObject
}

export interface HashObject {
  readonly kind: 'Hash'
  readonly entries: ReadonlyMap<string, HashEntry>
}

export type HashableObject = IntegerObject | BooleanObject | StringObject

export function isHashable(obj: MoxObject): obj is HashableObject {
  return obj.kind === 'Integer' || obj.kind === 'Boolean' || obj.kind === 'String'
}

export function hashKey(obj: HashableObject): string {
  switch (obj.kind) {
    case 'Integer':
      return `Integer:${obj.value.toString()}`
    case 'Boolean':
      return `Boolean:${obj.value ? 'true' : 'false'}`
    case 'String':
      return `String:${JSON.stringify(obj.value)}`
  }
}

export function inspectObject(obj: MoxObject): string {
  switch (obj.kind) {
    case 'Null':
      return 'null'
    case 'Integer':
      return obj.value.toString()
    case 'Boolean':
      return obj.value ? 'true' : 'false'
    case 'String':
      return obj.value
    case 'ReturnValue':
      return inspectObject(obj.value)
    case 'Function': {
      const params = obj.parameters.map((p) => p.value).join(', ')
      const bodyStmts = obj.body.statements.map((s) => s.kind).join('; ')
      return `fn(${params}) { ${bodyStmts} }`
    }
    case 'Builtin':
      return 'builtin function'
    case 'Array':
      return `[${obj.elements.map(inspectObject).join(', ')}]`
    case 'Hash': {
      const pairs: string[] = []
      for (const { key, value } of obj.entries.values()) {
        pairs.push(`${inspectObject(key)}: ${inspectObject(value)}`)
      }
      return `{${pairs.join(', ')}}`
    }
  }
}

export class Environment {
  private readonly store = new Map<string, MoxObject>()

  constructor(private readonly outer?: Environment) {}

  public get(name: string): MoxObject | undefined {
    const val = this.store.get(name)
    if (val !== undefined) {
      return val
    }
    return this.outer?.get(name)
  }

  public set(name: string, val: MoxObject): MoxObject {
    this.store.set(name, val)
    return val
  }
}

// Shared singleton for null (avoids repeated allocations)
export const NULL_OBJ: NullObject = Object.freeze({ kind: 'Null' })
export const TRUE_OBJ: BooleanObject = Object.freeze({ kind: 'Boolean', value: true })
export const FALSE_OBJ: BooleanObject = Object.freeze({ kind: 'Boolean', value: false })
