export = Assigned

declare class Base {
  static inherited(): void
}
declare class Assigned extends Base {
  static method(): void
}
declare namespace Assigned {
  interface Options {}
}
