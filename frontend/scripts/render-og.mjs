// Draws the home page's link-preview image and the home-screen icon. Needs `npm run dev` running and Chrome.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = new URL('../', import.meta.url)
const file = (p) => new URL(p, root)
const b64 = (p, type) => `data:${type};base64,${readFileSync(fileURLToPath(file(p))).toString('base64')}`
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const card = `<!doctype html><style>
@font-face{font-family:A;src:url(${b64('public/fonts/albert-sans.woff2', 'font/woff2')});font-weight:100 900}
@font-face{font-family:S;src:url(${b64('public/fonts/shantell-sans.woff2', 'font/woff2')});font-weight:300 800}
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;display:grid;grid-template-columns:660px 1fr;background:#f9fafd;overflow:hidden;font-family:A}
.l{padding:56px 56px 48px 64px;display:grid;grid-template-rows:auto 1fr auto}
.w{font:750 30px S;color:#044bd0}h1{margin:0;align-self:center;font:800 88px/0.98 A;letter-spacing:-0.03em;color:#101a33}
.s{font:400 30px/1.35 A;color:#45506b}
.r{background:#044bd0;position:relative}.r img{position:absolute;left:34px;top:56px;width:470px;border-radius:3px;box-shadow:0 20px 50px rgba(0,20,80,.45)}
.n{position:absolute;width:160px;font:600 21px/1.22 S;color:#044bd0;rotate:-2deg}
</style><div class=l><div class=w>Roast My Resume</div><h1>A comedian marks up your resume.</h1><div class=s>Five jokes, read out loud. Then fix every line.</div></div>
<div class=r><img src="${b64('public/sample/resume.webp', 'image/webp')}"><div class=n style="top:268px;left:334px">As specific as a weather forecast for the Sahara.</div></div>`

const browser = await puppeteer.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage()
await page.setViewport({ width: 1200, height: 630 })
await page.setContent(card)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: fileURLToPath(file('public/og.png')) })

await page.setViewport({ width: 180, height: 180 })
await page.setContent(`<body style="margin:0"><img src="${b64('public/favicon.svg', 'image/svg+xml')}" width="180" height="180">`)
await page.screenshot({ path: fileURLToPath(file('public/apple-touch-icon.png')) })
await browser.close()
console.log('wrote public/og.png and public/apple-touch-icon.png')
