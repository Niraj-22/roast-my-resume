// Draws the fictional sample resume once: its picture, its text positions and a PDF to test with.
// Needs `npm run dev` running and Chrome installed. Set CHROME_PATH if it isn't in the usual place.
import { mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const root = new URL('../', import.meta.url)
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const html = `<!doctype html><meta charset="utf-8"><style>
  @page { size: A4; margin: 0 } body { margin: 0; padding: 18mm 84mm 18mm 18mm; font: 12.5pt/1.5 Georgia, serif; color: #1b1f2b }
  h1 { margin: 0; font-size: 25pt; font-weight: 700 } h2 { margin: 9mm 0 2mm; font-size: 14pt }
  p { margin: 0 } ul { margin: 2mm 0 0; padding-left: 5.5mm } li { margin: 0 0 1.6mm } .row { font-weight: 700 }
</style><h1>Dana Whitfield</h1><p>dana.whitfield@example.com</p>
<h2>Objective</h2><p>Hardworking and passionate team player seeking a challenging role in a dynamic company where I can grow.</p>
<h2>Experience</h2><p class="row">Office Assistant, Brightside Supplies<br>2019 - 2023</p>
<ul><li>Responsible for various office tasks</li><li>Helped with emails and phones</li><li>Worked on spreadsheets when needed</li><li>Assisted the manager with different things</li></ul>
<h2>Skills</h2><p>Microsoft Word, Microsoft Excel, internet, email, communication, fast learner</p>
<h2>Education</h2><p>Diploma in Business, Harlow College, 2018</p>`

const browser = await puppeteer.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage()
await page.setContent(html)
mkdirSync(new URL('public/sample/', root), { recursive: true })
const pdf = await page.pdf({ path: new URL('public/sample/resume.pdf', root).pathname.slice(process.platform === 'win32' ? 1 : 0), preferCSSPageSize: true })

await page.goto('http://localhost:5173/')
const { picture, sheet } = await page.evaluate(async (bytes) => {
  const { drawResume } = await import('/src/lib/resume.ts')
  const [first] = await drawResume(new File([new Uint8Array(bytes)], 'sample.pdf'))
  const image = await createImageBitmap(await (await fetch(first.url)).blob())
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
  canvas.getContext('2d').drawImage(image, 0, 0)
  return { picture: canvas.toDataURL('image/webp', 0.9), sheet: first }
}, [...pdf])
writeFileSync(new URL('public/sample/resume.webp', root), Buffer.from(picture.split(',')[1], 'base64'))
const round = (n) => Math.round(n * 10) / 10
const items = sheet.items.filter((i) => i.str.trim()).map((i) => ({ str: i.str, x: round(i.x), y: round(i.y), width: round(i.width), height: round(i.height) }))
writeFileSync(new URL('src/sample-resume.json', root), JSON.stringify([{ url: '/sample/resume.webp', width: round(sheet.width), height: round(sheet.height), items }], null, 1) + '\n')
console.log(`${items.length} pieces of text, picture ${Math.round(picture.length * 0.75 / 1024)} KB`)
await browser.close()
