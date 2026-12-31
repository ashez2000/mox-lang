import { createInterface } from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import {
  createBuiltins,
  Environment,
  Evaluator,
  inspectObject,
  Lexer,
  LexerError,
  Parser,
} from '@mox/core'

export async function startRepl(): Promise<void> {
  const rl = createInterface({ input, output })
  const env = new Environment()
  const builtins = createBuiltins((line) => output.write(`${line}\n`))

  try {
    while (true) {
      let line: string
      try {
        line = await rl.question('>> ')
      } catch {
        break
      }

      if (line.trim() === '') continue

      try {
        const lexer = new Lexer(line)
        const parser = new Parser(lexer, line)
        const { program, errors } = parser.parseProgram()

        if (errors.length > 0) {
          for (const err of errors) {
            output.write(`${err.format('<repl>')}\n`)
          }
          continue
        }

        const evaluator = new Evaluator(line, builtins)
        const { value, error } = evaluator.eval(program, env)

        if (error) {
          output.write(`${error.format()}\n`)
          continue
        }

        if (value.kind !== 'Null') {
          output.write(`${inspectObject(value)}\n`)
        }
      } catch (err) {
        if (err instanceof LexerError) {
          output.write(`${err.format()}\n`)
        } else {
          throw err
        }
      }
    }
  } finally {
    rl.close()
  }
}
