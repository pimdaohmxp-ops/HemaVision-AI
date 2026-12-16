
import { useState, useEffect, useRef } from 'react'
import type { ModelStatus } from '../services/api'
import ExampleResults from './ExampleResults'
import { analyzeImage, getImagePreview } from '../services/api'
import type { AnalysisResponse, ReviewStatus } from '../types/results'
import ResultsDashboard from './visualization/ResultsDashboard'
import AnnotationExportPanel from './AnnotationExportPanel'

type Props = {
  moduleName: string
  model?: ModelStatus
  backendOnline: boolean
}

function AnalysisWorkspace({ moduleName, model, backendOnline }: Props) {
  const ready = backendOnline && model?.ready === true
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [confidence, setConfidence] = useState(0.20)
  const [iou, setIou] = useState(0.30)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] =
    useState<AnalysisResponse | null>(null)

  function updateReview(id: number, status: ReviewStatus) {
    setResult(previous => {
      if (!previous || previous.status !== 'success' || previous.results.task !== 'auto_annotation') return previous
      const annotations = previous.results.annotations.map(item =>
        item.id === id ? { ...item, review_status: status } : item
      )
      return { ...previous, results: { ...previous.results, annotations, review_required: annotations.some(item => item.review_status === 'pending') } }
    })
  }

  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {

    setPreview('')
    setPreviewError('')
    setPreviewLoading(false)

    if (!file) return

    const isTiff =
      /\\.tiff?$/i.test(file.name) ||
      ['image/tiff', 'image/x-tiff'].includes(file.type)

    if (!isTiff) {
      const url = URL.createObjectURL(file)
      setPreview(url)

      return () => URL.revokeObjectURL(url)
    }

    const controller = new AbortController()

    setPreviewLoading(true)

    getImagePreview(file, controller.signal)
      .then(response => {
        if (!controller.signal.aborted) {
          setPreview(response.preview.data_url)
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setPreviewError(
            error instanceof Error
              ? error.message
              : 'Unable to generate TIFF preview.'
          )
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPreviewLoading(false)
        }
      })

    return () => controller.abort()

  }, [file])

  function selectFile(selected: File | undefined) {
    if (!selected || loading) return

    setError('')
    setResult(null)

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/tiff',
      'image/x-tiff'
    ]

    const allowedExtension =
      /\\.(jpe?g|png|webp|tiff?)$/i.test(selected.name)

    if (
      !allowedTypes.includes(selected.type) &&
      !allowedExtension
    ) {
      setError('Please select a JPG, PNG, WEBP or TIFF image.')
      return
    }

    if (selected.size > 20 * 1024 * 1024) {
      setError('Image must not exceed 20 MB.')
      return
    }

    setFile(selected)
  }

  function clearImage() {
    if (loading) return
    setFile(null)
    setResult(null)
    setError('')

    if (fileInput.current) {
      fileInput.current.value = ''
    }
  }

  async function runAnalysis() {
    if (!file || loading || previewLoading || !backendOnline) return

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const response = await analyzeImage(
        file,
        moduleName,
        confidence,
        iou
      )

      if (response.module !== moduleName) throw new Error('Unexpected analysis module.')
      setResult(response)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Analysis request failed.'
      )
    } finally {
      setLoading(false)
    }
  }

  const panelStyle = {
    background: '#ffffff',
    border: '1px solid #dce4e8',
    borderRadius: '14px',
    padding: '24px',
    minWidth: 0
  }

  return (
    <section className="workspace">

      <h1>{moduleName} Workspace</h1>

      <p>
        {moduleName === "Classification" ? "Upload a single-cell image." : "Upload a blood smear image."}
      </p>

      <div style={{ ...panelStyle, marginTop: 20, borderLeft: `4px solid ${ready ? '#15803d' : '#d97706'}` }}>
        <h3>{ready ? 'Model ready' : !backendOnline ? 'Backend unavailable' : !model ? 'Model status unavailable' : model.file_count > 0 ? 'Model files found — integration pending' : 'Awaiting model files'}</h3>
        <p>{ready ? 'Real AI analysis is available.' : 'Explore example results below. Uploaded images can be validated when the backend is online; no predictions are generated until the model is ready.'}</p>
        <small>Model files: {model?.file_count ?? 'Unknown'}</small>
      </div>
      <ExampleResults moduleName={moduleName} />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
          gap: '20px',
          marginTop: '24px'
        }}
      >

        {/* Input Image */}
        <div style={panelStyle}>
          <h3>Input Image</h3>

          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/tiff,.tif,.tiff"
            hidden
            disabled={loading}
            onChange={(e) => {
              selectFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              selectFile(e.dataTransfer.files[0])
            }}
            style={{
              minHeight: '300px',
              border: '2px dashed #b9cdd3',
              borderRadius: '12px',
              background: '#f5f8fa',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              marginTop: '16px',
              textAlign: 'center'
            }}
          >

            {previewLoading ? (
              <p>Generating image preview...</p>
            ) : previewError ? (
              <p style={{ color: '#b91c1c' }}>
                {previewError}
              </p>
            ) : preview ? (
              <img
                src={preview}
                alt="Uploaded image"
                style={{
                  width: '100%',
                  maxHeight: '340px',
                  objectFit: 'contain',
                  borderRadius: '8px'
                }}
              />
            ) : (
              <>
                <div
                  style={{
                    fontSize: '36px',
                    color: '#147d80'
                  }}
                >
                  ↑
                </div>

                <strong>Upload Blood Cell Image</strong>

                <p>Click or drag and drop</p>

                <small>JPG, PNG, WEBP, TIFF · Max 20 MB</small>
              </>
            )}

            <button
              className="secondary-button"
              disabled={loading}
              onClick={() => fileInput.current?.click()}
              style={{ marginTop: '16px' }}
            >
              {file ? 'Change Image' : 'Choose Image'}
            </button>

          </div>

          {file && (
            <div style={{ marginTop: '16px' }}>
              <strong>{file.name}</strong>

              <p>
                {(file.size / 1024).toFixed(2)} KB
              </p>

              <button
                className="secondary-button"
                disabled={loading}
                onClick={clearImage}
              >
                Remove Image
              </button>
            </div>
          )}
        </div>

        {/* Analysis Result */}
        <div style={panelStyle}>
          <h3>Analysis Result</h3>

          <div
            aria-live="polite"
            style={{
              minHeight: '300px',
              borderRadius: '12px',
              background: '#eef3f7',
              padding: '24px',
              marginTop: '16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              textAlign: 'center'
            }}
          >

            {loading ? (
              <>
                <h2>Processing...</h2>
                <p>Sending image to Python backend.</p>
              </>
            ) : result ? (
              <>
                <h2 style={{ color: '#15803d' }}>
                  ✓ Image Validated
                </h2>

                <p>{result.message}</p>

                <p>
                  Resolution: {result.image.width}
                  {' × '}
                  {result.image.height} px
                </p>

                <p>Format: {result.image.format}</p>

                <strong>
                  {result.model_ready
                    ? 'Model ready'
                    : 'Awaiting AI model integration'}
                </strong>

                {result.results === null && (
                  <small style={{ marginTop: '12px' }}>
                    AI inference has not been performed.
                  </small>
                )}
              </>
            ) : (
              <>
                <div
                  style={{
                    fontSize: '36px',
                    color: '#147d80'
                  }}
                >
                  ◎
                </div>

                <strong>No analysis result</strong>

                <p>Upload an image to validate it or run analysis when the model is ready.</p>
              </>
            )}

          </div>
        </div>

      </div>

      {/* Analysis Settings */}
      <div
        style={{
          ...panelStyle,
          marginTop: '24px'
        }}
      >
        <h3>Analysis Settings</h3>

        <div style={{ marginTop: '20px' }}>
          <label>
            Confidence Threshold:
            {' '}
            <strong>{confidence.toFixed(2)}</strong>
          </label>

          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={confidence}
            disabled={loading}
            onChange={(e) => {
              setConfidence(Number(e.target.value))
              setResult(null)
            }}
            style={{
              width: '100%',
              accentColor: '#147d80'
            }}
          />

          <small>
            Proposed minimum confidence for predictions.
          </small>
        </div>

        {moduleName !== "Classification" && <div style={{ marginTop: '20px' }}>
          <label>
            IoU Threshold:
            {' '}
            <strong>{iou.toFixed(2)}</strong>
          </label>

          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={iou}
            disabled={loading}
            onChange={(e) => {
              setIou(Number(e.target.value))
              setResult(null)
            }}
            style={{
              width: '100%',
              accentColor: '#147d80'
            }}
          />

          <small>
            Proposed overlap threshold for NMS.
          </small>
        </div>}

        {error && (
          <div
            role="alert"
            style={{
              background: '#fef2f2',
              color: '#b91c1c',
              padding: '14px',
              borderRadius: '8px',
              marginTop: '20px'
            }}
          >
            {error}
          </div>
        )}

        <button
          className="primary-button"
          disabled={!file || loading || previewLoading || !backendOnline}
          onClick={runAnalysis}
          style={{
            width: '100%',
            marginTop: '24px',
            background: !file || loading || !backendOnline
              ? '#cbd5e1'
              : '#147d80',
            color: '#ffffff',
            cursor: !file || loading || !backendOnline
              ? 'not-allowed'
              : 'pointer'
          }}
        >
          {loading
            ? 'Processing Image...'
            : ready ? `Run ${moduleName}` : "Submit Image (Model Pending)"}
        </button>
      </div>

      {result && preview && (
        <div style={{ marginTop: '24px' }}>
          <ResultsDashboard response={result} imageUrl={preview} onReviewChange={updateReview} />
        </div>
      )}

      {/* Dataset Export */}
      {moduleName === 'Auto Annotation' &&
        file &&
        result &&
        result.status === 'success' &&
        result.results.task === 'auto_annotation' && (
          <AnnotationExportPanel
            result={result.results}
            originalImage={file}
          />
      )}

      {/* Image Information */}
      {result && (
        <div
          style={{
            ...panelStyle,
            marginTop: '24px'
          }}
        >
          <h3>Image Information</h3>

          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              marginTop: '16px',
              textAlign: 'left'
            }}
          >
            <tbody>
              {[
                ['Filename', result.image.filename],
                ['Format', result.image.format],
                [
                  'Resolution',
                  `${result.image.width} × ${result.image.height} px`
                ],
                ['Color Mode', result.image.mode],
                [
                  'File Size',
                  `${result.image.size_bytes.toLocaleString()} bytes`
                ],
                [
                  'Confidence',
                  result.settings.confidence.toFixed(2)
                ],
                [
                  'IoU',
                  result.settings.iou.toFixed(2)
                ],
                [
                  'AI Model',
                  result.model_ready
                    ? 'Ready'
                    : 'Not connected'
                ],
                ['API Status', result.status]
              ].map(([label, value]) => (
                <tr
                  key={label}
                  style={{
                    borderBottom: '1px solid #e2e8f0'
                  }}
                >
                  <td style={{ padding: '12px' }}>
                    {label}
                  </td>

                  <td
                    style={{
                      padding: '12px',
                      fontWeight: 600,
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <button
            className="secondary-button"
            style={{ marginTop: '20px' }}
            onClick={() => {
              const blob = new Blob(
                [JSON.stringify(result, null, 2)],
                { type: 'application/json' }
              )

              const url = URL.createObjectURL(blob)
              const link = document.createElement('a')

              link.href = url
              link.download = 'analysis_result.json'
              link.click()

              window.setTimeout(
                () => URL.revokeObjectURL(url),
                1000
              )
            }}
          >
            Download Result JSON (includes local review changes)
          </button>
        </div>
      )}

    </section>
  )
}

export default AnalysisWorkspace

