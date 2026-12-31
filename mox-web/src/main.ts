import {
  createBuiltins,
  Environment,
  Evaluator,
  inspectObject,
  Lexer,
  LexerError,
  Parser,
} from '@mox/core'

const editor = document.querySelector<HTMLTextAreaElement>('#editor')!
const gutter = document.querySelector<HTMLPreElement>('#gutter')!
const output = document.querySelector<HTMLPreElement>('#output')!
const timing = document.querySelector<HTMLDivElement>('#timing')!
const runButton = document.querySelector<HTMLButtonElement>('#run')!

editor.value = `let fib = fn (n) {\n  if (n < 2) { return n; };\n  return fib(n - 1) + fib(n - 2);\n}\nputs(fib(6));\n`

function run(source: string): { text: string; ok: boolean } {
  const lines: string[] = []
  try {
    const parser = new Parser(new Lexer(source), source)
    const { program, errors } = parser.parseProgram()
    if (errors.length > 0) {
      return { text: errors.map((e) => e.format('<editor>')).join('\n'), ok: false }
    }
    const builtins = createBuiltins((line) => lines.push(line))
    const { value, error } = new Evaluator(source, builtins).eval(program, new Environment())
    if (error) {
      lines.push(error.format())
      return { text: lines.join('\n'), ok: false }
    }
    if (value.kind !== 'Null') lines.push(inspectObject(value))
    return { text: lines.join('\n'), ok: true }
  } catch (err) {
    if (err instanceof LexerError) return { text: err.format(), ok: false }
    return { text: String(err), ok: false }
  }
}

let running = false

async function render() {
  if (running) return
  running = true
  runButton.disabled = true
  document.body.classList.add('running')
  timing.textContent = 'Running…'
  // Evaluation is synchronous; yield so the browser paints the indicator first.
  await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r)))
  const start = performance.now()
  const { text, ok } = run(editor.value)
  const ms = performance.now() - start
  output.textContent = text
  output.classList.toggle('error', !ok)
  timing.textContent = `${ok ? 'Finished' : 'Failed'} in ${ms < 10 ? ms.toFixed(2) : ms.toFixed(0)} ms`
  document.body.classList.remove('running')
  runButton.disabled = false
  running = false
}

runButton.addEventListener('click', render)
editor.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    render()
  } else if (e.key === 'Tab') {
    e.preventDefault()
    editor.setRangeText('  ', editor.selectionStart, editor.selectionEnd, 'end')
  }
})

render()
