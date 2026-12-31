import { EvalError } from './evaluator'
import {
  inspectObject,
  NULL_OBJ,
  type ArrayObject,
  type BuiltinFunction,
  type MoxObject,
} from './object'

export type OutputWriter = (line: string) => void

function assertArgCount(
  fnName: string,
  args: readonly MoxObject[],
  expected: number,
  line = 1,
  col = 1,
): void {
  if (args.length !== expected) {
    throw new EvalError(
      `wrong number of arguments to \`${fnName}\`. got=${args.length}, want=${expected}`,
      line,
      col,
    )
  }
}

function assertArrayArg(fnName: string, arg: MoxObject, line = 1, col = 1): ArrayObject {
  if (arg.kind !== 'Array') {
    throw new EvalError(`argument to \`${fnName}\` must be Array, got ${arg.kind}`, line, col)
  }
  return arg
}

export function createBuiltins(
  writeLine: OutputWriter = (line) => console.log(line),
): ReadonlyMap<string, BuiltinFunction> {
  const builtins = new Map<string, BuiltinFunction>()

  builtins.set('len', (args) => {
    assertArgCount('len', args, 1)
    const target = args[0]

    switch (target.kind) {
      case 'Array':
        return { kind: 'Integer', value: BigInt(target.elements.length) }
      case 'String':
        return { kind: 'Integer', value: BigInt(target.value.length) }
      default:
        throw new EvalError(`argument to \`len\` not supported, got ${target.kind}`, 1, 1)
    }
  })

  builtins.set('puts', (args) => {
    for (const arg of args) {
      writeLine(inspectObject(arg))
    }
    return NULL_OBJ
  })

  builtins.set('first', (args) => {
    assertArgCount('first', args, 1)
    const arr = assertArrayArg('first', args[0])
    return arr.elements[0] ?? NULL_OBJ
  })

  builtins.set('last', (args) => {
    assertArgCount('last', args, 1)
    const arr = assertArrayArg('last', args[0])
    if (arr.elements.length === 0) {
      return NULL_OBJ
    }
    return arr.elements[arr.elements.length - 1]
  })

  builtins.set('rest', (args) => {
    assertArgCount('rest', args, 1)
    const arr = assertArrayArg('rest', args[0])
    if (arr.elements.length === 0) {
      return NULL_OBJ
    }
    return {
      kind: 'Array',
      elements: arr.elements.slice(1),
    }
  })

  builtins.set('push', (args) => {
    assertArgCount('push', args, 2)
    const arr = assertArrayArg('push', args[0])
    return {
      kind: 'Array',
      elements: [...arr.elements, args[1]],
    }
  })

  return builtins
}
