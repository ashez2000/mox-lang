import { TokenType, Token, lookupIdent } from './token'

const EOF_CHAR = '\0'

export class Lexer {
  private position = 0
  private readPosition = 0
  private ch = EOF_CHAR
  private line = 1
  private col = 0

  constructor(private readonly input: string) {
    this.readChar()
  }

  public nextToken(): Token {
    this.skipWhitespaceAndComments()

    const tokLine = this.line
    const tokCol = this.col

    let tok: Token

    switch (this.ch) {
      case '=':
        if (this.peekChar() === '=') {
          const first = this.ch
          this.readChar()
          tok = new Token(TokenType.Eq, `${first}${this.ch}`, tokLine, tokCol)
        } else {
          tok = new Token(TokenType.Assign, this.ch, tokLine, tokCol)
        }
        break

      case '+':
        tok = new Token(TokenType.Plus, this.ch, tokLine, tokCol)
        break
      case '-':
        tok = new Token(TokenType.Minus, this.ch, tokLine, tokCol)
        break

      case '!':
        if (this.peekChar() === '=') {
          const first = this.ch
          this.readChar()
          tok = new Token(TokenType.NotEq, `${first}${this.ch}`, tokLine, tokCol)
        } else {
          tok = new Token(TokenType.Bang, this.ch, tokLine, tokCol)
        }
        break

      case '/':
        tok = new Token(TokenType.Slash, this.ch, tokLine, tokCol)
        break
      case '*':
        tok = new Token(TokenType.Asterisk, this.ch, tokLine, tokCol)
        break
      case '<':
        tok = new Token(TokenType.Lt, this.ch, tokLine, tokCol)
        break
      case '>':
        tok = new Token(TokenType.Gt, this.ch, tokLine, tokCol)
        break
      case ';':
        tok = new Token(TokenType.Semicolon, this.ch, tokLine, tokCol)
        break
      case ':':
        tok = new Token(TokenType.Colon, this.ch, tokLine, tokCol)
        break
      case ',':
        tok = new Token(TokenType.Comma, this.ch, tokLine, tokCol)
        break
      case '{':
        tok = new Token(TokenType.LBrace, this.ch, tokLine, tokCol)
        break
      case '}':
        tok = new Token(TokenType.RBrace, this.ch, tokLine, tokCol)
        break
      case '(':
        tok = new Token(TokenType.LParen, this.ch, tokLine, tokCol)
        break
      case ')':
        tok = new Token(TokenType.RParen, this.ch, tokLine, tokCol)
        break
      case '"':
        tok = new Token(TokenType.String, this.readString(tokLine, tokCol), tokLine, tokCol)
        break
      case '[':
        tok = new Token(TokenType.LBracket, this.ch, tokLine, tokCol)
        break
      case ']':
        tok = new Token(TokenType.RBracket, this.ch, tokLine, tokCol)
        break
      case EOF_CHAR:
        tok = new Token(TokenType.Eof, '', tokLine, tokCol)
        break

      default:
        if (isLetter(this.ch)) {
          const literal = this.readIdentifier()
          return new Token(lookupIdent(literal), literal, tokLine, tokCol)
        }

        if (isDigit(this.ch)) {
          return new Token(TokenType.Int, this.readNumber(), tokLine, tokCol)
        }

        throw new LexerError(
          `Unexpected character '${this.ch}'`,
          tokLine,
          tokCol,
          this.ch,
          this.input,
        )
    }

    this.readChar()
    return tok
  }

  private skipWhitespaceAndComments(): void {
    while (true) {
      while (this.ch === ' ' || this.ch === '\t' || this.ch === '\n' || this.ch === '\r') {
        this.readChar()
      }

      if (this.ch === '/' && this.peekChar() === '/') {
        this.skipLineComment()
        continue
      }

      break
    }
  }

  private skipLineComment(): void {
    while (this.ch !== '\n' && this.ch !== EOF_CHAR) {
      this.readChar()
    }
  }

  private readChar(): void {
    if (this.ch === '\n') {
      this.line += 1
      this.col = 0
    }

    if (this.readPosition >= this.input.length) {
      this.ch = EOF_CHAR
    } else {
      this.ch = this.input[this.readPosition]
    }

    this.position = this.readPosition
    this.readPosition += 1
    this.col += 1
  }

  private peekChar(): string {
    if (this.readPosition >= this.input.length) {
      return EOF_CHAR
    }
    return this.input[this.readPosition]
  }

  private readIdentifier(): string {
    const start = this.position
    while (isLetter(this.ch)) {
      this.readChar()
    }
    return this.input.slice(start, this.position)
  }

  private readNumber(): string {
    const start = this.position
    while (isDigit(this.ch)) {
      this.readChar()
    }
    return this.input.slice(start, this.position)
  }

  private readString(startLine: number, startCol: number): string {
    const start = this.position + 1
    while (true) {
      this.readChar()
      if (this.ch === '"') {
        break
      }
      if (this.ch === EOF_CHAR) {
        throw new LexerError('Unterminated string literal', startLine, startCol, '"', this.input)
      }
    }
    return this.input.slice(start, this.position)
  }
}

function isLetter(ch: string): boolean {
  return ('a' <= ch && ch <= 'z') || ('A' <= ch && ch <= 'Z') || ch === '_'
}

function isDigit(ch: string): boolean {
  return '0' <= ch && ch <= '9'
}

export class LexerError extends Error {
  public readonly name = 'LexerError'

  constructor(
    message: string,
    public readonly line: number,
    public readonly col: number,
    public readonly literal: string,
    public readonly source?: string,
  ) {
    super(`${message} (line ${line}, col ${col})`)
    Object.setPrototypeOf(this, new.target.prototype)
  }

  public format(): string {
    const lines = this.source?.split(/\r?\n/) ?? []
    const sourceLine = lines[this.line - 1]

    const header = `error: ${this.message}\n`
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
