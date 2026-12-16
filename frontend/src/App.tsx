
import { useState, useEffect, useRef } from 'react'
import EvaluationDashboard from './components/evaluation/EvaluationDashboard'
import AnalysisWorkspace from './components/AnalysisWorkspace'
import { getHealth, getModels } from './services/api'
import type { ModelStatus } from './services/api'
import './App.css'

const modules = [
  {
    name: 'Detection',
    icon: '◎',
    description: 'Locate and count blood cells',
  },
  {
    name: 'Classification',
    icon: '▦',
    description: 'Identify blood cell types',
  },
  {
    name: 'Segmentation',
    icon: '◉',
    description: 'Generate individual cell masks',
  },
  {
    name: 'Auto Annotation',
    icon: '▤',
    description: 'Detect, classify and annotate blood cells',
  },
]

const navigation = [
  { name: 'Overview', icon: '▣' },
  ...modules,
  { name: 'Evaluation', icon: '▥' },
]

function App() {
  const [page, setPage] = useState('Overview')

  const [backendStatus, setBackendStatus] =
    useState<'checking' | 'online' | 'offline'>(
      'checking'
    )

  const [models, setModels] =
    useState<ModelStatus[]>([])

  const [modelsAvailable, setModelsAvailable] =
    useState(false)

  const [refreshing, setRefreshing] =
    useState(false)

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(null)

  const refreshRef = useRef<() => void>(() => {})

  useEffect(() => {
    let active = true
    let busy = false

    async function checkBackend() {
      if (busy || !active) return

      busy = true
      setRefreshing(true)

      try {
        const health = await getHealth()

        if (
          health.status !== 'healthy' ||
          health.backend !== 'online'
        ) {
          throw new Error('Backend unhealthy')
        }

        if (!active) return

        setBackendStatus('online')

        try {
          const result = await getModels()

          if (active) {
            setModels(result.models)
            setModelsAvailable(true)

            setLastUpdated(
              new Date().toLocaleTimeString()
            )
          }
        } catch {
          if (active) {
            setModels([])
            setModelsAvailable(false)
            setLastUpdated(null)
          }
        }
      } catch {
        if (active) {
          setBackendStatus('offline')
          setModels([])
          setModelsAvailable(false)
          setLastUpdated(null)
        }
      } finally {
        busy = false

        if (active) {
          setRefreshing(false)
        }
      }
    }

    refreshRef.current = () => {
      void checkBackend()
    }

    void checkBackend()

    const interval = window.setInterval(
      checkBackend,
      5000
    )

    return () => {
      active = false
      window.clearInterval(interval)
      refreshRef.current = () => {}
    }
  }, [])

  const connectedModels = models.filter(
    (model) => model.ready
  ).length

  const totalModelFiles = models.reduce(
    (total, model) =>
      total + (model.file_count ?? 0),
    0
  )

  const statusText =
    backendStatus === 'online'
      ? 'Online'
      : backendStatus === 'offline'
        ? 'Offline'
        : 'Checking...'

  const statusColor =
    backendStatus === 'online'
      ? '#15803d'
      : backendStatus === 'offline'
        ? '#dc2626'
        : '#d97706'

  return (
    <div className="app-layout">

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">H</div>

          <div>
            <h2>HemaVision AI</h2>
            <p>Research Platform</p>
          </div>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav>
          {navigation.map((item) => (
            <button
              key={item.name}
              className={
                page === item.name
                  ? 'nav-item active'
                  : 'nav-item'
              }
              onClick={() => setPage(item.name)}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <p>KASETSART UNIVERSITY</p>
          <strong>Electrical Engineering</strong>
          <small>Senior Project</small>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">

        <header className="topbar">
          <h2>{page}</h2>

          <span
            className="status"
            style={{ color: statusColor }}
          >
            ● Backend {statusText}
          </span>
        </header>

        {/* Overview */}
        {page === 'Overview' && (
          <>
            <section className="hero">
              <p className="eyebrow">
                BLOOD CELL RESEARCH
              </p>

              <h1>Automated Blood Cell Analysis</h1>

              <p>
                An integrated AI platform for blood
                cell detection, classification,
                segmentation and auto annotation.
              </p>

              <button
                className="primary-button"
                onClick={() => setPage('Detection')}
              >
                Start Analysis →
              </button>
            </section>

            <section style={{ background: '#fff', border: '1px solid #dce4e8', borderRadius: 14, padding: 20, marginTop: 24 }}>
              <h3>Explore the HemaVision AI platform</h3>
              <p>Each workspace includes a clearly labeled synthetic example. Real predictions require a loaded model; example results do not affect model readiness.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                {modules.map(module => <button key={module.name} className="secondary-button" onClick={() => setPage(module.name)}>Explore {module.name}</button>)}
              </div>
            </section>
            {/* Dashboard Statistics */}
            <section className="stats-grid">

              <div className="stat-card">
                <p>Classification Classes</p>
                <h2>12</h2>
              </div>

              <div className="stat-card">
                <p>AI Modules</p>
                <h2>{modules.length}</h2>
              </div>

              <div className="stat-card">
                <p>Model Files</p>
                <h2>
                  {modelsAvailable
                    ? totalModelFiles
                    : '—'}
                </h2>
              </div>

              <div className="stat-card">
                <p>Ready Workspaces</p>
                <h2>
                  {modelsAvailable
                    ? `${connectedModels}/${modules.length}`
                    : '—'}
                </h2>
              </div>

            </section>

            {/* Model Status Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                marginTop: '24px',
                marginBottom: '16px'
              }}
            >
              <h2
                className="section-title"
                style={{ margin: 0 }}
              >
                Analysis Modules
              </h2>

              <button
                className="secondary-button"
                disabled={refreshing}
                onClick={() => refreshRef.current()}
                style={{
                  opacity: refreshing ? 0.6 : 1,
                  cursor: refreshing
                    ? 'not-allowed'
                    : 'pointer'
                }}
              >
                {refreshing
                  ? 'Checking Models...'
                  : '↻ Refresh Model Status'}
              </button>
            </div>

            {/* Model Cards */}
            <section className="module-grid">

              {modules.map((module) => {
                const model = models.find(
                  (item) =>
                    item.name === module.name
                )

                const available =
                  modelsAvailable && !!model

                const ready =
                  available && model?.ready === true

                const fileCount =
                  model?.file_count ?? 0

                const modelFiles =
                  model?.files_found ?? []

                const modelStatus =
                  backendStatus === 'checking'
                    ? 'Checking status...'
                    : !available
                      ? 'Status unavailable'
                      : ready
                        ? module.name === 'Auto Annotation'
                          ? 'Shared pipeline ready'
                          : 'Model ready'
                        : fileCount > 0
                          ? 'Files found — integration pending'
                          : 'Awaiting model files'

                const modelColor =
                  !available
                    ? '#64748b'
                    : ready
                      ? '#15803d'
                      : fileCount > 0
                        ? '#d97706'
                        : '#64748b'

                return (
                  <button
                    className="module-card"
                    key={module.name}
                    onClick={() =>
                      setPage(module.name)
                    }
                  >
                    <div className="module-icon">
                      {module.icon}
                    </div>

                    <h3>{module.name}</h3>

                    <p>{module.description}</p>

                    {/* Model File Information */}
                    <div
                      style={{
                        borderTop: '1px solid #e2e8f0',
                        marginTop: '16px',
                        paddingTop: '14px',
                        width: '100%',
                        textAlign: 'left'
                      }}
                    >

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          marginBottom: '10px',
                          fontSize: '13px'
                        }}
                      >
                        <span>Model files</span>

                        <strong>
                          {available
                            ? fileCount
                            : '—'}
                        </strong>
                      </div>

                      {available &&
                        modelFiles.length > 0 && (
                          <div
                            style={{
                              background: '#f1f5f9',
                              borderRadius: '8px',
                              padding: '10px',
                              marginBottom: '12px'
                            }}
                          >
                            {modelFiles.map((filename) => (
                              <div
                                key={filename}
                                style={{
                                  fontSize: '12px',
                                  color: '#475569',
                                  overflowWrap: 'anywhere',
                                  marginBottom: '4px'
                                }}
                              >
                                ▸ {filename}
                              </div>
                            ))}
                          </div>
                        )}

                      <span
                        className="pending"
                        style={{
                          color: modelColor,
                          fontSize: '12px',
                          whiteSpace: 'normal'
                        }}
                      >
                        ● {modelStatus}
                      </span>

                    </div>
                  </button>
                )
              })}

            </section>

            {/* Backend Status Panel */}
            <section
              style={{
                background: '#ffffff',
                border: '1px solid #dce4e8',
                borderRadius: '14px',
                padding: '20px',
                marginTop: '24px'
              }}
            >
              <h3>System Status</h3>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: '20px',
                  marginTop: '16px'
                }}
              >

                <div>
                  <small>Backend Connection</small>

                  <p
                    style={{
                      color: statusColor,
                      fontWeight: 600
                    }}
                  >
                    ● {statusText}
                  </p>
                </div>

                <div>
                  <small>Model Registry</small>

                  <p
                    style={{
                      color: modelsAvailable
                        ? '#15803d'
                        : '#64748b',
                      fontWeight: 600
                    }}
                  >
                    {modelsAvailable
                      ? 'Available'
                      : 'Unavailable'}
                  </p>
                </div>

                <div>
                  <small>Last Model Update</small>

                  <p style={{ fontWeight: 600 }}>
                    {lastUpdated ?? '—'}
                  </p>
                </div>

                <div>
                  <small>Auto Refresh</small>

                  <p style={{ fontWeight: 600 }}>
                    Every 5 seconds
                  </p>
                </div>

              </div>
            </section>
          </>
        )}

        {page === 'Evaluation' && <EvaluationDashboard />}

        {/* Analysis Workspaces */}
        {page !== 'Overview' &&
          page !== 'Evaluation' && (
            <AnalysisWorkspace
              key={page}
              moduleName={page}
              model={modelsAvailable ? models.find(model => model.name === page) : undefined}
              backendOnline={backendStatus === "online"}
            />
          )}

        <footer className="main-footer">
          Research prototype — Not for clinical diagnosis.
        </footer>

      </main>
    </div>
  )
}

export default App
