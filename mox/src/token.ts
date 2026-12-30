export const enum TokenType {
  Illegal = 'Illegal',
  Eof = 'Eof',
  Ident = 'Ident',
  Int = 'Int',
  String = 'String',
  Assign = 'Assign',
  Plus = 'Plus',
  Minus = 'Minus',
  Bang = 'Bang',
  Asterisk = 'Asterisk',
  Slash = 'Slash',
  Lt = 'Lt',
  Gt = 'Gt',
  Eq = 'Eq',
  NotEq = 'NotEq',
  Comma = 'Comma',
  Colon = 'Colon',
  Semicolon = 'Semicolon',
  LParen = 'LParen',
  RParen = 'RParen',
  LBrace = 'LBrace',
  RBrace = 'RBrace',
  LBracket = 'LBracket',
  RBracket = 'RBracket',
  Function = 'Function',
  Let = 'Let',
  True = 'True',
  False = 'False',
  If = 'If',
  Else = 'Else',
  Return = 'Return',
}

const KEYWORDS: Readonly<Record<string, TokenType>> = {
  fn: TokenType.Function,
  let: TokenType.Let,
  true: TokenType.True,
  false: TokenType.False,
  if: TokenType.If,
  else: TokenType.Else,
  return: TokenType.Return,
}

export function lookupIdent(ident: string): TokenType {
  return Object.prototype.hasOwnProperty.call(KEYWORDS, ident) ? KEYWORDS[ident] : TokenType.Ident
}

export class Token {
  constructor(
    public readonly type: TokenType,
    public readonly literal: string,
    public readonly line: number,
    public readonly col: number,
  ) {}
}
