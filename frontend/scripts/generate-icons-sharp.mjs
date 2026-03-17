import sharp from 'sharp'
import { mkdirSync } from 'fs'

mkdirSync('public/icons', { recursive: true })

for (const size of [192, 512]) {
  const radius = Math.round(size * 0.2)
  const fontSize = Math.round(size * 0.55)

  const svg = `
    <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#6366f1"/>
      <text x="50%" y="53%" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="bold"
        fill="white" text-anchor="middle" dominant-baseline="middle">P</text>
    </svg>
  `

  await sharp(Buffer.from(svg))
    .png()
    .toFile(`public/icons/icon-${size}.png`)
  console.log(`Created icon-${size}.png`)
}
