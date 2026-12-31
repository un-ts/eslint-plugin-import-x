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
  interface Bare {}
  /** @deprecated Use the third one */
  export namespace Mixed {
    const inner: number
  }
  export { Shape as Private, shadowed, Old, Bare as Mixed }
  export { Old as default }
}
declare namespace scopes {
  export { Shape as Outer, Shape as Merged }
}
