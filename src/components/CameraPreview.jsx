import { useRef, useEffect, useState } from 'react'

export default function CameraPreview({ active, duration = 5000, interval = 500, onCaptureSeries }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    if (!active) return
    let captureTimer
    const frames = []
    setIsVisible(true)

    ;(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        })
        streamRef.current = stream
        videoRef.current.srcObject = stream
        await videoRef.current.play()

        const captureFrame = () => {
          const canvas = document.createElement('canvas')
          canvas.width = videoRef.current.videoWidth
          canvas.height = videoRef.current.videoHeight
          const ctx = canvas.getContext('2d')
          ctx.drawImage(videoRef.current, 0, 0)
          frames.push(canvas.toDataURL('image/jpeg', 0.7))
        }

        captureTimer = setInterval(captureFrame, interval)
        setTimeout(() => {
          clearInterval(captureTimer)
          // 🧹 stop tracks cleanly so Safari doesn't show "black player"
          stream.getTracks().forEach((t) => t.stop())
          videoRef.current.srcObject = null
          setIsVisible(false)
          onCaptureSeries(frames)
        }, duration)
      } catch (err) {
        console.error('Camera error:', err)
      }
    })()

    return () => {
      clearInterval(captureTimer)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
      if (videoRef.current) videoRef.current.srcObject = null
      setIsVisible(false)
    }
  }, [active, duration, interval, onCaptureSeries])

  // 👇 hide the <video> element entirely when not in use
  return (
    <div className="relative w-full h-full">
      {isVisible && (
        <video
          ref={videoRef}
          className="w-full h-full object-cover rounded-lg"
          autoPlay
          playsInline
          muted
        />
      )}
      {!isVisible && (
        <div className="flex items-center justify-center w-full h-full text-gray-400">
          <span>Camera ready</span>
        </div>
      )}
    </div>
  )
}
