import { render } from './render.js'

self.onmessage = ({ data: { id, job } }) => {
  try {
    const images = render(job).map((c) => c.transferToImageBitmap())
    self.postMessage({ id, images }, images)
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
