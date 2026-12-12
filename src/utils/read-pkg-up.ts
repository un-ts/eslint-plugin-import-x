import fs from 'node:fs'

import type { PackageJson } from '../types.js'

import { pkgUp } from './pkg-up.js'

function stripBOM(str: string) {
  return str.replace(/^\u{FEFF}/u, '')
}

export function readPkgUp(opts?: { cwd?: string }) {
  const fp = pkgUp(opts)

  if (!fp) {
    return {}
  }

  try {
    return {
      pkg: JSON.parse(
        stripBOM(fs.readFileSync(fp, { encoding: 'utf8' })),
      ) as PackageJson & {
        name: string
      },
      path: fp,
    }
  } catch {
    return {}
  }
}
