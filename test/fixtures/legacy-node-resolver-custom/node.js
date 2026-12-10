const path = require('node:path')

exports.interfaceVersion = 2
exports.resolve = function (modulePath) {
  return modulePath === 'custom-target'
    ? { found: true, path: path.join(__dirname, 'target.js') }
    : { found: false }
}
