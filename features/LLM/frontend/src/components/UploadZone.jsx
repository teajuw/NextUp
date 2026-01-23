import { useState, useRef } from 'react'

export default function UploadZone({ onUpload, isUploading }) {
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef(null)

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDragIn = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragOut = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const files = [...e.dataTransfer.files].filter((f) =>
      f.type.startsWith('audio/')
    )
    if (files.length > 0) {
      onUpload(files)
    }
  }

  const handleFileSelect = (e) => {
    const files = [...e.target.files]
    if (files.length > 0) {
      onUpload(files)
    }
    e.target.value = ''
  }

  return (
    <div
      className={`
        border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
        transition-colors duration-200
        ${isDragging
          ? 'border-green-500 bg-green-500/10'
          : 'border-neutral-700 hover:border-neutral-600 hover:bg-neutral-900/50'
        }
        ${isUploading ? 'opacity-50 pointer-events-none' : ''}
      `}
      onDragEnter={handleDragIn}
      onDragLeave={handleDragOut}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={handleFileSelect}
      />

      {isUploading ? (
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-neutral-400">Analyzing track...</p>
        </div>
      ) : (
        <>
          <div className="text-4xl mb-3">
            {isDragging ? '📀' : '🎵'}
          </div>
          <p className="text-neutral-300 font-medium">
            {isDragging ? 'Drop it like it\'s hot' : 'Drop tracks here'}
          </p>
          <p className="text-neutral-500 text-sm mt-1">
            or click to browse
          </p>
        </>
      )}
    </div>
  )
}
