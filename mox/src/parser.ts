import { Token, TokenType } from './token'
import { Lexer, LexerError } from './lexer'
import type {
  ArrayLiteral,
  BlockStatement,
  BooleanLiteral,
  CallExpression,
  Expression,
  ExpressionStatement,
  FunctionLiteral,
  HashLiteral,
  Identifier,
  IfExpression,
  IndexExpression,
  InfixExpression,
  IntegerLiteral,
  LetStatement,
  PrefixExpression,
  Program,
  ReturnStatement,
  SourceLoc,
  Statement,
  StringLiteral,
} from './ast'

const enum Precedence {
  Lowest = 1,
  Equals = 2, // ==, !=
  LessGreater = 3, // <, >
  Sum = 4, // +, -
  Product = 5, // *, /
  Prefix = 6, // -X, !X
  Call = 7, // fn(x)
  Index = 8, // arr[i]
}

function tokenPrecedence(type: TokenType): Precedence {
  switch (type) {
    case TokenType.Eq:
    case TokenType.NotEq:
      return Precedence.Equals
    case TokenType.Lt:
    case TokenType.Gt:
      return Precedence.LessGreater
    case TokenType.Plus:
    case TokenType.Minus:
      return Precedence.Sum
    case TokenType.Slash:
    case TokenType.Asterisk:
      return Precedence.Product
    case TokenType.LParen:
      return Precedence.Call
    case TokenType.LBracket:
      return Precedence.Index
    default:
      return Precedence.Lowest
  }
}

function locFromToken(tok: Token): SourceLoc {
  return { line: tok.line, col: tok.col }
}

export interface ParseResult {
  readonly program: Program
  readonly errors: readonly ParseError[]
}

export class Parser {
  private readonly errors: ParseError[] = []
  private curToken!: Token
  private peekToken!: Token

  constructor(
    private readonly lexer: Lexer,
    private readonly source?: string,
  ) {
    this.nextToken()
    this.nextToken()
  }

  public parseProgram(): ParseResult {
    this.errors.length = 0
    const statements: Statement[] = []

    while (!this.curTokenIs(TokenType.Eof)) {
      try {
        const stmt = this.parseStatement()
        statements.push(stmt)
        this.nextToken()
      } catch (err) {
        if (err instanceof ParseError || err instanceof LexerError) {
          this.errors.push(
            err instanceof ParseError
              ? err
              : new ParseError(err.message, this.curToken, this.source),
          )
          this.synchronize()
        } else {
          throw err
        }
      }
    }

    return {
      program: {
        kind: 'Program',
        statements,
      },
      errors: [...this.errors],
    }
  }

  public getErrors(): readonly ParseError[] {
    return [...this.errors]
  }

  private nextToken(): void {
    this.curToken = this.peekToken
    this.peekToken = this.lexer.nextToken()
  }

  private curTokenIs(type: TokenType): boolean {
    return this.curToken.type === type
  }

  private peekTokenIs(type: TokenType): boolean {
    return this.peekToken.type === type
  }

  private expectPeek(type: TokenType, contextHint?: string): Token {
    if (this.peekTokenIs(type)) {
      this.nextToken()
      return this.curToken
    }

    const foundDesc = this.describeToken(this.peekToken)
    const expectedDesc = this.describeTokenType(type)
    const hint = contextHint ? ` ${contextHint}` : ''

    throw new ParseError(
      `Expected ${expectedDesc}${hint}, but found ${foundDesc}`,
      this.peekToken,
      this.source,
    )
  }

  private describeTokenType(type: TokenType): string {
    switch (type) {
      case TokenType.Ident:
        return 'an identifier'
      case TokenType.Int:
        return 'an integer literal'
      case TokenType.String:
        return 'a string literal'
      case TokenType.Assign:
        return "'='"
      case TokenType.Semicolon:
        return "';'"
      case TokenType.Colon:
        return "':'"
      case TokenType.Comma:
        return "','"
      case TokenType.LParen:
        return "'('"
      case TokenType.RParen:
        return "')'"
      case TokenType.LBrace:
        return "'{'"
      case TokenType.RBrace:
        return "'}'"
      case TokenType.LBracket:
        return "'['"
      case TokenType.RBracket:
        return "']'"
      case TokenType.Eof:
        return 'end of file'
      default:
        return type
    }
  }

  private describeToken(tok: Token): string {
    if (tok.type === TokenType.Eof) {
      return 'end of file'
    }
    if (
      tok.type === TokenType.Ident ||
      tok.type === TokenType.Int ||
      tok.type === TokenType.String
    ) {
      return `${tok.type} (${JSON.stringify(tok.literal)})`
    }
    return `'${tok.literal}' (${tok.type})`
  }

  private synchronize(): void {
    while (!this.curTokenIs(TokenType.Eof)) {
      if (this.curTokenIs(TokenType.Semicolon)) {
        this.nextToken()
        return
      }

      if (this.curTokenIs(TokenType.RBrace)) {
        return
      }

      switch (this.peekToken.type) {
        case TokenType.Let:
        case TokenType.Return:
        case TokenType.If:
        case TokenType.Function:
        case TokenType.RBrace:
          this.nextToken()
          return
        default:
          this.nextToken()
          break
      }
    }
  }

  private parseStatement(): Statement {
    switch (this.curToken.type) {
      case TokenType.Let:
        return this.parseLetStatement()
      case TokenType.Return:
        return this.parseReturnStatement()
      default:
        return this.parseExpressionStatement()
    }
  }

  private parseLetStatement(): LetStatement {
    const nameToken = this.expectPeek(TokenType.Ident, "after 'let' keyword")
    const name: Identifier = {
      kind: 'Identifier',
      loc: locFromToken(nameToken),
      value: nameToken.literal,
    }

    this.expectPeek(TokenType.Assign, `after variable name '${name.value}' in 'let' binding`)

    this.nextToken()
    const value = this.parseExpression(Precedence.Lowest)

    if (this.peekTokenIs(TokenType.Semicolon)) {
      this.nextToken()
    }

    return {
      kind: 'LetStatement',
      name,
      value,
    }
  }

  private parseReturnStatement(): ReturnStatement {
    this.nextToken()
    const returnValue = this.parseExpression(Precedence.Lowest)

    if (this.peekTokenIs(TokenType.Semicolon)) {
      this.nextToken()
    }

    return {
      kind: 'ReturnStatement',
      returnValue,
    }
  }

  private parseExpressionStatement(): ExpressionStatement {
    const expression = this.parseExpression(Precedence.Lowest)

    if (this.peekTokenIs(TokenType.Semicolon)) {
      this.nextToken()
    }

    return {
      kind: 'ExpressionStatement',
      expression,
    }
  }

  private parseBlockStatement(): BlockStatement {
    const statements: Statement[] = []

    this.nextToken()

    while (!this.curTokenIs(TokenType.RBrace) && !this.curTokenIs(TokenType.Eof)) {
      try {
        statements.push(this.parseStatement())
        this.nextToken()
      } catch (err) {
        if (err instanceof ParseError || err instanceof LexerError) {
          this.errors.push(
            err instanceof ParseError
              ? err
              : new ParseError(err.message, this.curToken, this.source),
          )
          // Stop advancing past '}' if closing the block
          while (
            !this.curTokenIs(TokenType.Eof) &&
            !this.curTokenIs(TokenType.RBrace) &&
            !this.curTokenIs(TokenType.Semicolon)
          ) {
            this.nextToken()
          }
          if (this.curTokenIs(TokenType.Semicolon)) {
            this.nextToken()
          }
        } else {
          throw err
        }
      }
    }

    if (!this.curTokenIs(TokenType.RBrace)) {
      throw new ParseError(
        "Unterminated block: expected '}' before end of file",
        this.curToken,
        this.source,
      )
    }

    return {
      kind: 'BlockStatement',
      statements,
    }
  }

  private parseExpression(precedence: Precedence): Expression {
    let leftExp = this.parsePrefix()

    while (
      !this.peekTokenIs(TokenType.Semicolon) &&
      precedence < tokenPrecedence(this.peekToken.type)
    ) {
      if (!this.hasInfix(this.peekToken.type)) {
        return leftExp
      }

      this.nextToken()
      leftExp = this.parseInfix(leftExp)
    }

    return leftExp
  }

  private parsePrefix(): Expression {
    switch (this.curToken.type) {
      case TokenType.Ident:
        return this.parseIdentifier()
      case TokenType.Int:
        return this.parseIntegerLiteral()
      case TokenType.String:
        return this.parseStringLiteral()
      case TokenType.True:
      case TokenType.False:
        return this.parseBooleanLiteral()
      case TokenType.Bang:
      case TokenType.Minus:
        return this.parsePrefixExpression()
      case TokenType.LParen:
        return this.parseGroupedExpression()
      case TokenType.If:
        return this.parseIfExpression()
      case TokenType.Function:
        return this.parseFunctionLiteral()
      case TokenType.LBracket:
        return this.parseArrayLiteral()
      case TokenType.LBrace:
        return this.parseHashLiteral()
      default:
        throw new ParseError(
          `Unexpected ${this.describeToken(this.curToken)} where an expression was expected`,
          this.curToken,
          this.source,
        )
    }
  }

  private hasInfix(type: TokenType): boolean {
    switch (type) {
      case TokenType.Plus:
      case TokenType.Minus:
      case TokenType.Slash:
      case TokenType.Asterisk:
      case TokenType.Eq:
      case TokenType.NotEq:
      case TokenType.Lt:
      case TokenType.Gt:
      case TokenType.LParen:
      case TokenType.LBracket:
        return true
      default:
        return false
    }
  }

  private parseInfix(left: Expression): Expression {
    switch (this.curToken.type) {
      case TokenType.Plus:
      case TokenType.Minus:
      case TokenType.Slash:
      case TokenType.Asterisk:
      case TokenType.Eq:
      case TokenType.NotEq:
      case TokenType.Lt:
      case TokenType.Gt:
        return this.parseInfixExpression(left)
      case TokenType.LParen:
        return this.parseCallExpression(left)
      case TokenType.LBracket:
        return this.parseIndexExpression(left)
      default:
        throw new ParseError(
          `Unexpected infix operator ${this.describeToken(this.curToken)}`,
          this.curToken,
          this.source,
        )
    }
  }

  private parseIdentifier(): Identifier {
    return {
      kind: 'Identifier',
      loc: locFromToken(this.curToken),
      value: this.curToken.literal,
    }
  }

  private parseIntegerLiteral(): IntegerLiteral {
    const raw = this.curToken.literal

    try {
      const value = BigInt(raw)
      return {
        kind: 'IntegerLiteral',
        value,
      }
    } catch {
      throw new ParseError(
        `Invalid integer literal ${JSON.stringify(raw)}`,
        this.curToken,
        this.source,
      )
    }
  }

  private parseStringLiteral(): StringLiteral {
    return {
      kind: 'StringLiteral',
      value: this.curToken.literal,
    }
  }

  private parseBooleanLiteral(): BooleanLiteral {
    return {
      kind: 'BooleanLiteral',
      value: this.curTokenIs(TokenType.True),
    }
  }

  private parsePrefixExpression(): PrefixExpression {
    const loc = locFromToken(this.curToken)
    const operator = this.curToken.literal

    this.nextToken()
    const right = this.parseExpression(Precedence.Prefix)

    return {
      kind: 'PrefixExpression',
      loc,
      operator,
      right,
    }
  }

  private parseInfixExpression(left: Expression): InfixExpression {
    const loc = locFromToken(this.curToken)
    const operator = this.curToken.literal
    const precedence = tokenPrecedence(this.curToken.type)

    this.nextToken()
    const right = this.parseExpression(precedence)

    return {
      kind: 'InfixExpression',
      loc,
      left,
      operator,
      right,
    }
  }

  private parseGroupedExpression(): Expression {
    this.nextToken()
    const exp = this.parseExpression(Precedence.Lowest)
    this.expectPeek(TokenType.RParen, 'to close grouped expression')
    return exp
  }

  private parseIfExpression(): IfExpression {
    this.expectPeek(TokenType.LParen, "after 'if'")
    this.nextToken()
    const condition = this.parseExpression(Precedence.Lowest)

    this.expectPeek(TokenType.RParen, "after 'if' condition")
    this.expectPeek(TokenType.LBrace, "to open 'if' consequence block")
    const consequence = this.parseBlockStatement()

    let alternative: BlockStatement | undefined
    if (this.peekTokenIs(TokenType.Else)) {
      this.nextToken()
      this.expectPeek(TokenType.LBrace, "to open 'else' block")
      alternative = this.parseBlockStatement()
    }

    return {
      kind: 'IfExpression',
      condition,
      consequence,
      ...(alternative !== undefined ? { alternative } : {}),
    }
  }

  private parseFunctionLiteral(): FunctionLiteral {
    this.expectPeek(TokenType.LParen, "after 'fn'")
    const parameters = this.parseFunctionParameters()

    this.expectPeek(TokenType.LBrace, 'to open function body')
    const body = this.parseBlockStatement()

    return {
      kind: 'FunctionLiteral',
      parameters,
      body,
    }
  }

  private parseFunctionParameters(): Identifier[] {
    const parameters: Identifier[] = []

    if (this.peekTokenIs(TokenType.RParen)) {
      this.nextToken()
      return parameters
    }

    const firstParam = this.expectPeek(TokenType.Ident, 'in function parameter list')
    parameters.push({
      kind: 'Identifier',
      loc: locFromToken(firstParam),
      value: firstParam.literal,
    })

    while (this.peekTokenIs(TokenType.Comma)) {
      this.nextToken()
      const paramTok = this.expectPeek(TokenType.Ident, "after ',' in function parameter list")
      parameters.push({
        kind: 'Identifier',
        loc: locFromToken(paramTok),
        value: paramTok.literal,
      })
    }

    this.expectPeek(TokenType.RParen, 'to close function parameter list')
    return parameters
  }

  private parseCallExpression(fn: Expression): CallExpression {
    const loc = locFromToken(this.curToken)
    const args = this.parseExpressionList(TokenType.RParen, 'call arguments')

    return {
      kind: 'CallExpression',
      loc,
      fn,
      args,
    }
  }

  private parseIndexExpression(left: Expression): IndexExpression {
    const loc = locFromToken(this.curToken)

    this.nextToken()
    const index = this.parseExpression(Precedence.Lowest)

    this.expectPeek(TokenType.RBracket, 'to close index expression')

    return {
      kind: 'IndexExpression',
      loc,
      left,
      index,
    }
  }

  private parseArrayLiteral(): ArrayLiteral {
    const elements = this.parseExpressionList(TokenType.RBracket, 'array elements')
    return {
      kind: 'ArrayLiteral',
      elements,
    }
  }

  private parseExpressionList(endToken: TokenType, listContext: string): Expression[] {
    const list: Expression[] = []

    if (this.peekTokenIs(endToken)) {
      this.nextToken()
      return list
    }

    this.nextToken()
    list.push(this.parseExpression(Precedence.Lowest))

    while (this.peekTokenIs(TokenType.Comma)) {
      this.nextToken()
      this.nextToken()
      list.push(this.parseExpression(Precedence.Lowest))
    }

    this.expectPeek(endToken, `to close ${listContext}`)
    return list
  }

  private parseHashLiteral(): HashLiteral {
    const pairs: Array<readonly [key: Expression, value: Expression]> = []

    while (!this.peekTokenIs(TokenType.RBrace)) {
      this.nextToken()
      const key = this.parseExpression(Precedence.Lowest)

      this.expectPeek(TokenType.Colon, 'between hash key and value')
      this.nextToken()
      const value = this.parseExpression(Precedence.Lowest)

      pairs.push([key, value] as const)

      if (!this.peekTokenIs(TokenType.RBrace)) {
        this.expectPeek(TokenType.Comma, "between hash entries or before '}'")
      }
    }

    this.expectPeek(TokenType.RBrace, 'to close hash literal')

    return {
      kind: 'HashLiteral',
      pairs,
    }
  }
}

export class ParseError extends Error {
  public override readonly name = 'ParseError'
  public readonly line: number
  public readonly col: number
  public readonly literal: string
  public readonly source?: string

  constructor(message: string, token: Token, source?: string) {
    const literal = token.type === TokenType.Eof ? '<EOF>' : token.literal
    super(`${message} (line ${token.line}, col ${token.col})`)
    this.line = token.line
    this.col = token.col
    this.literal = literal
    this.source = source
    Object.setPrototypeOf(this, new.target.prototype)
  }

  public format(fileName = '<input>'): string {
    const lines = this.source?.split(/\r?\n/) ?? []
    const sourceLine = lines[this.line - 1]

    const header = `error: ${this.message}\n --> ${fileName}:${this.line}:${this.col}`
    if (sourceLine === undefined) {
      return header
    }

    const gutterWidth = String(this.line).length
    const pad = ' '.repeat(gutterWidth)
    const lineNum = String(this.line).padStart(gutterWidth, ' ')
    const spanLen = Math.max(1, this.literal.length)
    const pointer = ' '.repeat(Math.max(0, this.col - 1)) + '^'.repeat(spanLen)

    return [header, `${pad} |`, `${lineNum} | ${sourceLine}`, `${pad} | ${pointer}`].join('\n')
  }
}
