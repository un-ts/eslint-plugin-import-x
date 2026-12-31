import { getFoo } from './typescript'

export = listed

declare class Plugin {}
interface Options {}
interface Hooks {}
declare namespace listed {
  interface Local {}
  interface Replaced {}
  export { Plugin, type Options, Local as Renamed, getFoo as imported }
  export { Plugin as default, Plugin as Replaced }
  export { Plugin as Hooks, Hooks as PluginHooks, Later as Earlier }
}
declare namespace listed {
  interface Later {}
}
declare namespace listed.nested {
  export { Plugin as Nested }
}
