export interface SourceLoc {
  readonly line: number
  readonly col: number
}

interface Locatable {
  readonly loc: SourceLoc
}

export interface Program {
  readonly kind: 'Program'
  readonly statements: readonly Statement[]
}

// --- Statements ---

export type Statement = LetStatement | ReturnStatement | ExpressionStatement | BlockStatement

export interface LetStatement {
  readonly kind: 'LetStatement'
  readonly name: Identifier
  readonly value: Expression
}

export interface ReturnStatement {
  readonly kind: 'ReturnStatement'
  readonly returnValue: Expression
}

export interface ExpressionStatement {
  readonly kind: 'ExpressionStatement'
  readonly expression: Expression
}

export interface BlockStatement {
  readonly kind: 'BlockStatement'
  readonly statements: readonly Statement[]
}

// --- Expressions ---

export type Expression =
  | Identifier
  | BooleanLiteral
  | IntegerLiteral
  | StringLiteral
  | PrefixExpression
  | InfixExpression
  | IfExpression
  | FunctionLiteral
  | CallExpression
  | ArrayLiteral
  | IndexExpression
  | HashLiteral

export interface Identifier extends Locatable {
  readonly kind: 'Identifier'
  readonly value: string
}

export interface BooleanLiteral {
  readonly kind: 'BooleanLiteral'
  readonly value: boolean
}

export interface IntegerLiteral {
  readonly kind: 'IntegerLiteral'
  readonly value: bigint
}

export interface StringLiteral {
  readonly kind: 'StringLiteral'
  readonly value: string
}

export interface PrefixExpression extends Locatable {
  readonly kind: 'PrefixExpression'
  readonly operator: string
  readonly right: Expression
}

export interface InfixExpression extends Locatable {
  readonly kind: 'InfixExpression'
  readonly left: Expression
  readonly operator: string
  readonly right: Expression
}

export interface IfExpression {
  readonly kind: 'IfExpression'
  readonly condition: Expression
  readonly consequence: BlockStatement
  readonly alternative?: BlockStatement
}

export interface FunctionLiteral {
  readonly kind: 'FunctionLiteral'
  readonly parameters: readonly Identifier[]
  readonly body: BlockStatement
}

export interface CallExpression extends Locatable {
  readonly kind: 'CallExpression'
  readonly fn: Expression
  readonly args: readonly Expression[]
}

export interface ArrayLiteral {
  readonly kind: 'ArrayLiteral'
  readonly elements: readonly Expression[]
}

export interface IndexExpression extends Locatable {
  readonly kind: 'IndexExpression'
  readonly left: Expression
  readonly index: Expression
}

export interface HashLiteral {
  readonly kind: 'HashLiteral'
  readonly pairs: readonly (readonly [key: Expression, value: Expression])[]
}

export type AnyAstNode = Program | Statement | Expression
