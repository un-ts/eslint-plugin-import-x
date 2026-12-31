export = assigned

declare const assigned: assigned.Assigned
declare namespace assigned {
  interface Assigned {
    (): void
    method(): void
  }
}
