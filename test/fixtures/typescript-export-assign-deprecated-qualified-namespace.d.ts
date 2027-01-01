declare namespace foo {
  /** @deprecated Use something else */
  namespace quux {
    const a: number
  }
  namespace quux.corge {
    const b: number
  }
}

export = foo
