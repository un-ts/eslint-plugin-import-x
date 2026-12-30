import { getFoo } from './typescript'

export = listed

declare class Plugin {}
interface Options {}
declare namespace listed {
  interface Local {}
  export { Plugin, type Options, Local as Renamed, getFoo as imported }
  export { Plugin as default }
}
