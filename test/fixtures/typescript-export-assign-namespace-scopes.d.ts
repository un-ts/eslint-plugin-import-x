import * as shadowed from './typescript'

export = scopes

interface Shape {}
declare namespace scopes {
  class Shape {}
  namespace shadowed {
    const inner: number
  }
  /** @deprecated Use something else */
  class Old {}
  /** @deprecated Use the other one */
  export namespace Merged {
    const inner: number
  }
  export { Shape as Private, shadowed, Old }
}
declare namespace scopes {
  export { Shape as Outer, Shape as Merged }
}
