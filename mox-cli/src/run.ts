import { stdout as output } from 'node:process'
import {
  createBuiltins,
  Environment,
  Evaluator,
  inspectObject,
  Lexer,
  LexerError,
  Parser,
} from '@mox/core'

export async function runFile(
  filePath: string,
  env: Environment = new Environment(),
  builtins = createBuiltins((line) => output.write(`${line}\n`)),
): Promise<boolean> {
  const source = await Bun.file(filePath).text()

  try {
    const lexer = new Lexer(source)
    const parser = new Parser(lexer, source)
    const { program, errors } = parser.parseProgram()

    if (errors.length > 0) {
      for (const err of errors) {
        output.write(`${err.format(filePath)}\n`)
      }
      return false
    }

    const evaluator = new Evaluator(source, builtins)
    const { value, error } = evaluator.eval(program, env)

    if (error) {
      output.write(`${error.format()}\n`)
      return false
    }

    if (value.kind !== 'Null') {
      output.write(`${inspectObject(value)}\n`)
    }

    return true
  } catch (err) {
    if (err instanceof LexerError) {
      output.write(`${err.format()}\n`)
      return false
    }
    throw err
  }
}
