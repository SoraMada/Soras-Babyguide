// Erzeugt alle PNG-Icons aus public/icon.svg: PWA und, falls vorhanden, Android.
import { existsSync, readFileSync } from 'node:fs'
import sharp from 'sharp'

const svg = readFileSync('public/icon.svg')
const BG = '#23614f'
const png = (size) => sharp(svg, { density: 600 }).resize(size, size)
// Das Motiv ohne abgerundete Fläche, auf dem inneren Teil einer randlosen Fläche
const glyph = Buffer.from(String(svg).replace(/<rect[^>]*data-bg[^>]*\/>/, ''))
const padded = async (size, scale, background) => {
  const inner = Math.round(size * scale)
  const input = await sharp(glyph, { density: 600 }).resize(inner, inner).png().toBuffer()
  return sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input }]).png()
}

await png(192).png().toFile('public/icon-192.png')
await png(512).png().toFile('public/icon-512.png')
await (await padded(512, 0.8, BG)).toFile('public/icon-maskable-512.png')
await (await padded(180, 0.95, BG)).toFile('public/apple-touch-icon.png')

const res = 'android/app/src/main/res'
if (existsSync(res)) {
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
  for (const [name, f] of Object.entries(densities)) {
    const dir = `${res}/mipmap-${name}`
    await png(48 * f).png().toFile(`${dir}/ic_launcher.png`)
    await png(48 * f).png().toFile(`${dir}/ic_launcher_round.png`)
    await (await padded(108 * f, 0.66, '#00000000')).toFile(`${dir}/ic_launcher_foreground.png`)
  }
}
console.log('Icons erstellt.')
