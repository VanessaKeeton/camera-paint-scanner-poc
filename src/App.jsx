import { useState } from 'react'
import CameraPreview from './components/CameraPreview.jsx'
import ScanButton from './components/ScanButton.jsx'
import Tesseract from 'tesseract.js'

// 🧩 Helper: preprocess each image for OCR
function preprocessImage(dataUrl) {
  const image = new Image()
  return new Promise((resolve) => {
    image.onload = () => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      const cropY = image.height * 0.25
      const cropHeight = image.height * 0.5
      const cropX = image.width * 0.25
      const cropWidth = image.width * 0.5
      canvas.width = cropWidth
      canvas.height = cropHeight

      // draw cropped region (center)
      ctx.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight)

      const imageData = ctx.getImageData(0, 0, cropWidth, cropHeight)
      const data = imageData.data
      // grayscale + contrast
      for (let i = 0; i < data.length; i += 4) {
        const avg = (data[i] + data[i + 1] + data[i + 2]) / 3
        const contrasted = Math.min(255, Math.max(0, (avg - 128) * 1.6 + 128))
        data[i] = data[i + 1] = data[i + 2] = contrasted
      }
      ctx.putImageData(imageData, 0, 0)
      resolve(canvas.toDataURL('image/png'))
    }
    image.src = dataUrl
  })
}

// 🧩 Helper: extract structured info from OCR text
function extractPaintInfo(text) {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const result = {
    brand: null,
    colorName: null,
    code: null,
  }

  const brands = ['Vallejo', 'Citadel', 'Army Painter', 'Reaper', 'Scale75']
  const brandLine = lines.find((l) =>
    brands.some((b) => l.toLowerCase().includes(b.toLowerCase())),
  )
  if (brandLine)
    result.brand = brandLine.match(/Vallejo|Citadel|Army Painter|Reaper|Scale75/i)?.[0]

  const codeLine = lines.find((l) => /\d{2,3}\.\d{2,3}/.test(l))
  if (codeLine) result.code = codeLine.match(/\d{2,3}\.\d{2,3}/)?.[0]

  const colorCandidates = lines.filter(
    (l) =>
      !brands.some((b) => l.toLowerCase().includes(b.toLowerCase())) &&
      !/\d{2,3}\.\d{2,3}/.test(l) &&
      l.length > 3,
  )
  if (colorCandidates.length) result.colorName = colorCandidates.join(' ')

  return result
}

export default function App() {
  const [status, setStatus] = useState('idle') // idle | scanning | processing
  const [progress, setProgress] = useState(0)
  const [ocrText, setOcrText] = useState('')
  const [framesCount, setFramesCount] = useState(0)
  const [result, setResult] = useState(null)

  const handleScan = async (frames) => {
    setStatus('processing')
    setFramesCount(frames.length)
    setProgress(0)
    setOcrText('')
    setResult(null)

    const processedFrames = await Promise.all(frames.map(preprocessImage))
    let combinedText = ''

    for (let i = 0; i < processedFrames.length; i++) {
      const frame = processedFrames[i]
      const { data: { text } } = await Tesseract.recognize(frame, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            const perFrame = (i / processedFrames.length) * 100
            const frameProgress = (m.progress || 0) * (100 / processedFrames.length)
            setProgress(Math.min(100, perFrame + frameProgress * 100))
          }
        },
      })
      combinedText += text + '\n'
      setOcrText((prev) => prev + `Frame ${i + 1}:\n${text}\n`)
    }

    setStatus('idle')
    console.log('Combined OCR text:', combinedText)
    const paintInfo = extractPaintInfo(combinedText)
    setResult(paintInfo)
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 text-gray-800 p-4">
      <div className="max-w-sm w-full bg-white rounded-2xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-semibold text-center">Scan your paint bottle</h1>
        <p className="text-sm text-gray-600 text-center">
          Hold your bottle in front of the camera and slowly rotate it while scanning.
        </p>

        <div className="border-2 border-dashed border-gray-300 rounded-xl h-64 flex items-center justify-center overflow-hidden">
          <CameraPreview
            active={status === 'scanning'}
            duration={5000}
            interval={500}
            onCaptureSeries={handleScan}
          />
        </div>

        <ScanButton status={status} onClick={() => setStatus('scanning')} />

        {status === 'processing' && (
          <div className="space-y-2 mt-4">
            <div className="text-sm text-gray-600 text-center">
              Processing {framesCount} frames...
            </div>
            <div className="w-full bg-gray-200 h-3 rounded-lg overflow-hidden">
              <div
                className="bg-purple-600 h-3 transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>
        )}

        {ocrText && (
          <div className="mt-4 p-3 rounded-lg bg-blue-50 text-xs font-mono whitespace-pre-wrap h-40 overflow-auto">
            {ocrText}
          </div>
        )}

        {result && (
          <div className="mt-4 p-3 rounded-lg bg-green-50 text-sm">
            <strong>Extracted:</strong>
            <div>Brand: {result.brand || '—'}</div>
            <div>Code: {result.code || '—'}</div>
            <div>Color: {result.colorName || '—'}</div>
          </div>
        )}
      </div>
    </div>
  )
}
