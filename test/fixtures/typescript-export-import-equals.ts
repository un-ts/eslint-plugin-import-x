namespace Values {
  export const v4 = () => ''
}

export import v4 = Values.v4
export import fs = require('fs')
export import type TypeOnlyFs = require('fs')
export default { TypeOnlyFs: 1 }
