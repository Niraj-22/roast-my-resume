import sample from '../sample-resume.json'
import type { TextItem } from './locate'

export interface ResumePage {
  /** A picture of the page. */
  url: string
  width: number
  height: number
  items: TextItem[]
}

/** The sample was drawn ahead of time, so it never needs the PDF engine. */
export type ResumeSource = File | 'sample'

const drawn = new WeakMap<File, Promise<ResumePage[]>>()
const SHARPNESS = 2

/** Draws the visitor's own file, in their browser. Nothing here is uploaded. */
async function draw(file: File): Promise<ResumePage[]> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const loading = pdfjs.getDocument({ data: await file.arrayBuffer() })
  const document_ = await loading.promise
  const pages: ResumePage[] = []
  for (let number = 1; number <= Math.min(2, document_.numPages); number++) {
    const page = await document_.getPage(number)
    const view = page.getViewport({ scale: 1 })
    const sharp = page.getViewport({ scale: SHARPNESS })
    const canvas = document.createElement('canvas')
    canvas.width = sharp.width
    canvas.height = sharp.height
    await page.render({ canvas, viewport: sharp }).promise
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done))
    if (!blob) throw new Error('The page could not be drawn')

    const { items } = await page.getTextContent()
    pages.push({
      url: URL.createObjectURL(blob),
      width: view.width,
      height: view.height,
      items: items.flatMap((item) => {
        if (!('str' in item) || !item.str) return []
        const height = Math.hypot(item.transform[2], item.transform[3])
        const [x, baseline] = view.convertToViewportPoint(item.transform[4], item.transform[5])
        return [{ str: item.str, x, y: baseline - height, width: item.width, height: height * 1.2 }]
      }),
    })
  }
  await loading.destroy()
  return pages
}

export function drawResume(source: ResumeSource): Promise<ResumePage[]> {
  if (source === 'sample') return Promise.resolve(sample)
  let pages = drawn.get(source)
  if (!pages) {
    pages = draw(source)
    drawn.set(source, pages)
  }
  return pages
}
