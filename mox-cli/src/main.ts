import { startRepl } from './repl'
import { runFile } from './run'

const inputPath = process.argv[2]

if (inputPath) {
  runFile(inputPath)
} else {
  startRepl()
}
