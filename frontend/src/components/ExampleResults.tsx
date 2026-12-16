import { useState } from 'react'
import ResultsDashboard from './visualization/ResultsDashboard'
import { makeResponse, mockImage, singleImage } from '../testing/mockResults'
import type { TestCase } from '../testing/mockResults'
import type { ReviewStatus } from '../types/results'

export default function ExampleResults({ moduleName }: { moduleName: string }) {
  const test: TestCase = moduleName === 'Classification' ? 'Classification' : moduleName === 'Segmentation' ? 'Segmentation' : moduleName === 'Auto Annotation' ? 'Auto Annotation' : 'Detection'
  const [open, setOpen] = useState(false)
  const [response, setResponse] = useState(() => makeResponse(test))
  const [revision, setRevision] = useState(0)
  function review(id: number, status: ReviewStatus) {
    setResponse(old => {
      if (old.status !== 'success' || old.results.task !== 'auto_annotation') return old
      const annotations = old.results.annotations.map(a => a.id === id ? {...a, review_status: status} : a)
      return {...old, results: {...old.results, annotations, review_required: annotations.some(a => a.review_status === 'pending')}}
    })
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({demo: true, response}, null, 2)], {type: 'application/json'}))
    const a = document.createElement('a')
    a.href = url
    a.download = 'DEMO-ONLY-result.json'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <section style={{background: '#fff', border: '1px solid #dce4e8', borderRadius: 14, padding: 20, marginTop: 20}}>
    <h3>Example Results — {moduleName}</h3>
    <p>Explore the interface using a synthetic image and predefined results. No AI inference is performed. This is separate from your uploaded image.</p>
    <div style={{display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14}}>
      <button className="secondary-button" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? 'Hide Example Results' : 'Preview Example Results'}</button>
      {open && <><button className="secondary-button" onClick={() => {setResponse(makeResponse(test)); setRevision(n => n+1)}}>Reset Example</button><button className="secondary-button" onClick={download}>Download Demo JSON</button></>}
    </div>
    {open && <div style={{marginTop: 20}}><ResultsDashboard key={revision} response={response} imageUrl={test === 'Classification' ? singleImage : mockImage} isDemo onReviewChange={review}/></div>}
  </section>
}
