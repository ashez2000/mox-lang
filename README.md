# mox-lang

Mox is a small interpreted programming language written in TypeScript. It has a lexer, a parser, and a tree-walking evaluator. It is based on the Monkey programming language from Thorsten Ball's book [Writing An Interpreter In Go](https://interpreterbook.com/). The project runs on [Bun](https://bun.sh).

## Packages

This is a Bun workspace with three packages:

| Package    | Path       | Description                                                        |
| ---------- | ---------- | ------------------------------------------------------------------ |
| `@mox/core` | `mox/`     | Lexer, parser, AST, evaluator, objects, and builtins               |
| `@mox/cli`  | `mox-cli/` | REPL and script runner                                             |
| `@mox/web`  | `mox-web/` | Browser playground with an editor, line numbers, and execution time |

Sample programs are in `examples/`.

## Getting started

```sh
bun install
```

### REPL

```sh
bun run cli
```

### Run a file

```sh
bun run cli examples/hello-world.mox
```

### Web playground

```sh
bun run web          # dev server
bun run build:web    # production build to mox-web/dist
```

Press Ctrl+Enter in the editor to run the program.

### Type check

```sh
bun run typecheck
```

## Language overview

```
let name = "Mox";
let add = fn (a, b) { return a + b; };

let fib = fn (n) {
    if (n < 2) { return n; };
    return fib(n - 1) + fib(n - 2);
}

puts(fib(10));
```

- Keywords: `fn`, `let`, `true`, `false`, `if`, `else`, `return`
- Types: integers, strings, booleans, arrays (`[1, 2]`), hashes (`{"a": 1}`), functions
- Operators: `+ - * / < > == != !`
- Builtins: `len`, `puts`, `first`, `last`, `rest`, `push`

## License

See [LICENSE](LICENSE).
