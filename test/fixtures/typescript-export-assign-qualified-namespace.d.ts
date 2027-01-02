declare namespace foo {
  function topLevel(): void
  namespace quux.corge {
    function nested(): void
  }
}

declare namespace foo.bar.baz {
  function deep(): void
}

declare module foo.qux {
  function inModule(): void
}

export = foo
