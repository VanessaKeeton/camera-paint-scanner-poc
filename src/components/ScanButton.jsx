export default function ScanButton({ status, onClick }) {
  const label =
    status === 'idle'
      ? 'Scan'
      : status === 'scanning'
      ? 'Processing…'
      : status === 'processing'
      ? 'Analyzing…'
      : 'Scan'

  return (
    <button
      disabled={status !== 'idle'}
      onClick={onClick}
      className={`w-full py-2 rounded-lg text-white font-medium transition-colors ${
        status === 'idle' ? 'bg-purple-600 hover:bg-purple-700' : 'bg-gray-400'
      }`}
    >
      {label}
    </button>
  )
}
