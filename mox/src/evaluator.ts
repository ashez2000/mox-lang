import type {
  AnyAstNode,
  ArrayLiteral,
  BlockStatement,
  CallExpression,
  Expression,
  FunctionLiteral,
  HashLiteral,
  Identifier,
  IfExpression,
  IndexExpression,
  IntegerLiteral,
  StringLiteral,
} from './ast'
import {
  Environment,
  hashKey,
  inspectObject,
  isHashable,
  NULL_OBJ,
  TRUE_OBJ,
  FALSE_OBJ,
  type ArrayObject,
  type BooleanObject,
  type BuiltinFunction,
  type FunctionObject,
  type HashEntry,
  type HashObject,
  type IntegerObject,
  type MoxObject,
  type StringObject,
} from './object'

export interface EvalResult {
  readonly value: MoxObject
  readonly error?: EvalError
}

function toBooleanObject(value: boolean): BooleanObject {
  return value ? TRUE_OBJ : FALSE_OBJ
}

function isTruthy(obj: MoxObject): boolean {
  switch (obj.kind) {
    case 'Null':
      return false
    case 'Boolean':
      return obj.value
    default:
      return true
  }
}

function objectsEqual(a: MoxObject, b: MoxObject): boolean {
  if (a === b) {
    return true
  }
  if (a.kind !== b.kind) {
    return false
  }
  switch (a.kind) {
    case 'Null':
      return true
    case 'Boolean':
      return a.value === (b as BooleanObject).value
    case 'Integer':
      return a.value === (b as IntegerObject).value
    case 'String':
      return a.value === (b as StringObject).value
    default:
      return false
  }
}

export class Evaluator {
  private lastError: EvalError | undefined

  constructor(
    private readonly source?: string,
    private readonly builtins: ReadonlyMap<string, BuiltinFunction> = new Map(),
  ) {}

  public getLastError(): EvalError | undefined {
    return this.lastError
  }

  public eval(node: AnyAstNode, env: Environment): EvalResult {
    this.lastError = undefined
    try {
      const value = this.evalNode(node, env)
      return { value }
    } catch (err) {
      if (err instanceof EvalError) {
        this.lastError = err
        return { value: NULL_OBJ, error: err }
      }
      throw err
    }
  }

  private evalNode(node: AnyAstNode, env: Environment): MoxObject {
    switch (node.kind) {
      case 'Program': {
        let result: MoxObject = NULL_OBJ
        for (const stmt of node.statements) {
          result = this.evalNode(stmt, env)
          if (result.kind === 'ReturnValue') {
            return result.value
          }
        }
        return result
      }

      case 'BlockStatement':
        return this.evalBlockStatement(node, env)

      case 'ExpressionStatement':
        return this.evalNode(node.expression, env)

      case 'ReturnStatement': {
        const val = this.evalNode(node.returnValue, env)
        return { kind: 'ReturnValue', value: val }
      }

      case 'LetStatement': {
        const val = this.evalNode(node.value, env)
        env.set(node.name.value, val)
        return val
      }

      case 'IntegerLiteral':
        return this.evalIntegerLiteral(node)

      case 'StringLiteral':
        return this.evalStringLiteral(node)

      case 'BooleanLiteral':
        return toBooleanObject(node.value)

      case 'Identifier':
        return this.evalIdentifier(node, env)

      case 'PrefixExpression': {
        const right = this.evalNode(node.right, env)
        return this.evalPrefixExpression(node.operator, right, node.loc.line, node.loc.col)
      }

      case 'InfixExpression': {
        const left = this.evalNode(node.left, env)
        const right = this.evalNode(node.right, env)
        return this.evalInfixExpression(node.operator, left, right, node.loc.line, node.loc.col)
      }

      case 'IfExpression':
        return this.evalIfExpression(node, env)

      case 'FunctionLiteral':
        return this.evalFunctionLiteral(node, env)

      case 'CallExpression':
        return this.evalCallExpression(node, env)

      case 'ArrayLiteral':
        return this.evalArrayLiteral(node, env)

      case 'IndexExpression':
        return this.evalIndexExpression(node, env)

      case 'HashLiteral':
        return this.evalHashLiteral(node, env)
    }
  }

  private evalBlockStatement(block: BlockStatement, env: Environment): MoxObject {
    let result: MoxObject = NULL_OBJ
    for (const stmt of block.statements) {
      result = this.evalNode(stmt, env)
      if (result.kind === 'ReturnValue') {
        return result
      }
    }
    return result
  }

  private evalIntegerLiteral(node: IntegerLiteral): IntegerObject {
    return { kind: 'Integer', value: node.value }
  }

  private evalStringLiteral(node: StringLiteral): StringObject {
    return { kind: 'String', value: node.value }
  }

  private evalIdentifier(node: Identifier, env: Environment): MoxObject {
    const bound = env.get(node.value)
    if (bound !== undefined) {
      return bound
    }

    const builtin = this.builtins.get(node.value)
    if (builtin !== undefined) {
      return { kind: 'Builtin', fn: builtin }
    }

    throw new EvalError(
      `identifier not found: ${node.value}`,
      node.loc.line,
      node.loc.col,
      this.source,
    )
  }

  private evalPrefixExpression(
    operator: string,
    right: MoxObject,
    line: number,
    col: number,
  ): MoxObject {
    switch (operator) {
      case '!':
        return toBooleanObject(!isTruthy(right))
      case '-':
        if (right.kind !== 'Integer') {
          throw new EvalError(`unknown operator: -${right.kind}`, line, col, this.source)
        }
        return { kind: 'Integer', value: -right.value }
      default:
        throw new EvalError(`unknown operator: ${operator}${right.kind}`, line, col, this.source)
    }
  }

  private evalInfixExpression(
    operator: string,
    left: MoxObject,
    right: MoxObject,
    line: number,
    col: number,
  ): MoxObject {
    if (left.kind === 'Integer' && right.kind === 'Integer') {
      return this.evalIntegerInfix(operator, left, right, line, col)
    }

    if (left.kind === 'String' && right.kind === 'String') {
      if (operator !== '+') {
        throw new EvalError(
          `unknown operator: ${left.kind} ${operator} ${right.kind}`,
          line,
          col,
          this.source,
        )
      }
      return { kind: 'String', value: left.value + right.value }
    }

    if (operator === '==') {
      return toBooleanObject(objectsEqual(left, right))
    }

    if (operator === '!=') {
      return toBooleanObject(!objectsEqual(left, right))
    }

    if (left.kind !== right.kind) {
      throw new EvalError(
        `type mismatch: ${left.kind} ${operator} ${right.kind}`,
        line,
        col,
        this.source,
      )
    }

    throw new EvalError(
      `unknown operator: ${left.kind} ${operator} ${right.kind}`,
      line,
      col,
      this.source,
    )
  }

  private evalIntegerInfix(
    operator: string,
    left: IntegerObject,
    right: IntegerObject,
    line: number,
    col: number,
  ): MoxObject {
    switch (operator) {
      case '+':
        return { kind: 'Integer', value: left.value + right.value }
      case '-':
        return { kind: 'Integer', value: left.value - right.value }
      case '*':
        return { kind: 'Integer', value: left.value * right.value }
      case '/':
        if (right.value === 0n) {
          throw new EvalError('division by zero', line, col, this.source)
        }
        return { kind: 'Integer', value: left.value / right.value }
      case '<':
        return toBooleanObject(left.value < right.value)
      case '>':
        return toBooleanObject(left.value > right.value)
      case '==':
        return toBooleanObject(left.value === right.value)
      case '!=':
        return toBooleanObject(left.value !== right.value)
      default:
        throw new EvalError(
          `unknown operator: ${left.kind} ${operator} ${right.kind}`,
          line,
          col,
          this.source,
        )
    }
  }

  private evalIfExpression(node: IfExpression, env: Environment): MoxObject {
    const condition = this.evalNode(node.condition, env)
    if (isTruthy(condition)) {
      return this.evalNode(node.consequence, env)
    }
    if (node.alternative !== undefined) {
      return this.evalNode(node.alternative, env)
    }
    return NULL_OBJ
  }

  private evalFunctionLiteral(node: FunctionLiteral, env: Environment): FunctionObject {
    return {
      kind: 'Function',
      parameters: node.parameters,
      body: node.body,
      env,
    }
  }

  private evalCallExpression(node: CallExpression, env: Environment): MoxObject {
    const fn = this.evalNode(node.fn, env)
    const args = this.evalExpressions(node.args, env)

    switch (fn.kind) {
      case 'Function': {
        if (args.length !== fn.parameters.length) {
          throw new EvalError(
            `wrong number of arguments: expected ${fn.parameters.length}, got ${args.length}`,
            node.loc.line,
            node.loc.col,
            this.source,
          )
        }
        const extendedEnv = new Environment(fn.env)
        fn.parameters.forEach((param, idx) => {
          extendedEnv.set(param.value, args[idx])
        })
        const evaluated = this.evalNode(fn.body, extendedEnv)
        return evaluated.kind === 'ReturnValue' ? evaluated.value : evaluated
      }

      case 'Builtin':
        return fn.fn(args)

      default:
        throw new EvalError(`not a function: ${fn.kind}`, node.loc.line, node.loc.col, this.source)
    }
  }

  private evalArrayLiteral(node: ArrayLiteral, env: Environment): ArrayObject {
    return {
      kind: 'Array',
      elements: this.evalExpressions(node.elements, env),
    }
  }

  private evalIndexExpression(node: IndexExpression, env: Environment): MoxObject {
    const left = this.evalNode(node.left, env)
    const index = this.evalNode(node.index, env)

    if (left.kind === 'Array' && index.kind === 'Integer') {
      const idx = Number(index.value)
      if (!Number.isSafeInteger(idx) || idx < 0 || idx >= left.elements.length) {
        return NULL_OBJ
      }
      return left.elements[idx]
    }

    if (left.kind === 'Hash') {
      if (!isHashable(index)) {
        throw new EvalError(
          `unusable as hash key: ${index.kind}`,
          node.loc.line,
          node.loc.col,
          this.source,
        )
      }
      return left.entries.get(hashKey(index))?.value ?? NULL_OBJ
    }

    throw new EvalError(
      `index operator not supported: ${left.kind}`,
      node.loc.line,
      node.loc.col,
      this.source,
    )
  }

  private evalHashLiteral(node: HashLiteral, env: Environment): HashObject {
    const entries = new Map<string, HashEntry>()

    for (const [keyNode, valueNode] of node.pairs) {
      const key = this.evalNode(keyNode, env)
      if (!isHashable(key)) {
        // TODO: Resolve loc
        throw new EvalError(`unusable as hash key: ${key.kind}`, 0, 0, this.source)
      }
      const value = this.evalNode(valueNode, env)
      entries.set(hashKey(key), { key, value })
    }

    return { kind: 'Hash', entries }
  }

  private evalExpressions(exprs: readonly Expression[], env: Environment): MoxObject[] {
    return exprs.map((expr) => this.evalNode(expr, env))
  }
}

export { inspectObject }

export class EvalError extends Error {
  public override readonly name = 'EvalError'
  public readonly line: number
  public readonly col: number
  public readonly source?: string

  constructor(message: string, line: number, col: number, source?: string) {
    super(`${message} (line ${line}, col ${col})`)
    this.line = line
    this.col = col
    this.source = source
    Object.setPrototypeOf(this, new.target.prototype)
  }

  public format(): string {
    const lines = this.source?.split(/\r?\n/) ?? []
    const sourceLine = lines[this.line - 1]

    const header = `runtime error: ${this.message}\n`
    if (sourceLine === undefined) {
      return header
    }

    const gutterWidth = String(this.line).length
    const pad = ' '.repeat(gutterWidth)
    const lineNum = String(this.line).padStart(gutterWidth, ' ')
    const pointer = `${' '.repeat(Math.max(0, this.col - 1))}^`

    return [header, `${pad} |`, `${lineNum} | ${sourceLine}`, `${pad} | ${pointer}`].join('\n')
  }
}
