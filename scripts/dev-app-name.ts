// Runs before `npm run dev` on macOS. Dev runs inside Electron's own bundle, node_modules/electron/dist/Electron.app,
// and macOS takes an app's name and icon from its bundle: the folder name in ⌘-Tab and Finder, Info.plist in the menu
// bar and Dock, the bundle's .icns in notification banners. So, as vfx Studio does, this:
//   1. renames the bundle to "<productName>.app" and points electron's path.txt at it (how electron-vite finds it)
//   2. sets CFBundleName and CFBundleDisplayName in its Info.plist, and its own bundle id: macOS keys notification
//      permission and the banner icon by that id, which every other Electron dev app shares
//   3. puts build/icon.icns in place of Electron's icon
//   4. re-signs it ad hoc (Apple Silicon needs a valid signature) and registers it so the change shows at once.
// The packaged app gets all of this from electron-builder. npm install brings back Electron.app, so this runs every
// time and does nothing once everything is right.
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'

const LSREGISTER =
  '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister'

if (process.platform === 'darwin') {
  const root = join(import.meta.dirname, '..')
  const name = (
    JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { productName: string }
  ).productName
  const electron = join(root, 'node_modules/electron')
  const stock = join(electron, 'dist/Electron.app')
  const bundle = join(electron, `dist/${name}.app`)
  const pathTxt = join(electron, 'path.txt')
  const exec = `${name}.app/Contents/MacOS/Electron`
  let changed = false

  // 1. the bundle's folder name (a fresh npm install brings back Electron.app, which replaces the renamed copy)
  if (existsSync(stock)) {
    rmSync(bundle, { recursive: true, force: true })
    renameSync(stock, bundle)
    changed = true
  }
  if (
    existsSync(bundle) &&
    (!existsSync(pathTxt) || readFileSync(pathTxt, 'utf8').trim() !== exec)
  ) {
    writeFileSync(pathTxt, exec)
    changed = true
  }

  // 2. the name in Info.plist
  const plist = join(bundle, 'Contents/Info.plist')
  const read = (key: string): string => {
    try {
      return execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, plist], {
        encoding: 'utf8'
      }).trim()
    } catch {
      return ''
    }
  }
  const id = `com.clipfora.${name.toLowerCase()}.dev`
  if (
    existsSync(plist) &&
    (read('CFBundleName') !== name ||
      read('CFBundleDisplayName') !== name ||
      read('CFBundleIdentifier') !== id)
  ) {
    for (const key of ['CFBundleName', 'CFBundleDisplayName']) {
      execFileSync('plutil', ['-replace', key, '-string', name, plist])
    }
    execFileSync('plutil', ['-replace', 'CFBundleIdentifier', '-string', id, plist])
    changed = true
  }

  // 3. our icon in place of Electron's atom
  const icon = join(root, 'build/icon.icns')
  const res = join(bundle, 'Contents/Resources')
  const stamp = join(res, '.clipfora-icon')
  const version = existsSync(icon) ? `${statSync(icon).size}:${statSync(icon).mtimeMs}` : ''
  if (
    existsSync(plist) &&
    version &&
    (!existsSync(stamp) || readFileSync(stamp, 'utf8') !== version)
  ) {
    copyFileSync(icon, join(res, read('CFBundleIconFile') || 'electron.icns'))
    writeFileSync(stamp, version)
    changed = true
  }

  if (changed && existsSync(bundle)) {
    // Info.plist is part of the code signature: re-sign this local dev copy ad hoc so Apple Silicon still runs it
    try {
      execFileSync('codesign', ['--force', '--deep', '--sign', '-', bundle], { stdio: 'ignore' })
    } catch {
      console.log("• could not re-sign the dev app; if it won't start, run: npm rebuild electron")
    }
    try {
      execFileSync(LSREGISTER, ['-f', bundle], { stdio: 'ignore' })
    } catch {
      // not fatal: macOS picks the name up on its own after a moment
    }
    execFileSync('touch', [bundle]) // so Finder and Notification Center notice the new icon
    console.log(
      `▸ dev app named "${name}" with its own icon (menu bar, Dock, ⌘-Tab, notifications)`
    )
  }
}
