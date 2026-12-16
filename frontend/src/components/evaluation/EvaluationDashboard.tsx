import {useState,useEffect,useCallback,useRef} from 'react';
import type {AnalysisModule} from '../../types/results';
import {getEvaluationReports} from '../../services/evaluationApi';
import type {EvaluationResponse} from '../../services/evaluationApi';
import PerformanceMetricCards from './PerformanceMetricCards';
import ConfusionMatrix from './ConfusionMatrix';
import PerClassPerformance from './PerClassPerformance';
import TrainingCurves from './TrainingCurves';
import PerformanceCurves from './PerformanceCurves';
import ModelComparison from './ModelComparison';
import DatasetInformation from './DatasetInformation';
import EvaluationDataManager from './EvaluationDataManager';
import {demoReports} from './demoReports';
import './EvaluationDashboard.css';
const modules:AnalysisModule[]=['Detection','Classification','Segmentation','Auto Annotation'];
const tabs=['Overview','Training','Comparison','Dataset','Data Management'] as const;
export default function EvaluationDashboard(){
 const [module,setModule]=useState<AnalysisModule>('Detection');
 const [tab,setTab]=useState<typeof tabs[number]>('Overview');
 const [preview,setPreview]=useState(false);
 const [id,setId]=useState('');
 const [data,setData]=useState<EvaluationResponse|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const request=useRef(0);
 const refresh=useCallback(async()=>{const seq=++request.current;setLoading(true);setError('');try{const result=await getEvaluationReports();if(seq===request.current)setData(result);}catch(e){if(seq===request.current)setError(e instanceof Error?e.message:'Unable to load reports');}finally{if(seq===request.current)setLoading(false);}},[]);
 useEffect(()=>{void refresh();return()=>{request.current++;};},[refresh]);
 const real=data?.reports.filter(r=>r.data_source==='real')??[];
 const reports=preview?demoReports(module):real.filter(r=>r.module===module);
 const report=reports.find(r=>r.report_id===id)??reports[0]??null;
 const key=`${module}-${preview}-${report?.report_id??'empty'}`;
 return <div className="ev-dashboard"><section className="ev-panel"><h1>Model Evaluation</h1><p>Model performance, dataset statistics and research results</p><div className="ev-controls"><label>Module<select value={module} onChange={e=>{setModule(e.target.value as AnalysisModule);setId('');}}>{modules.map(m=><option key={m}>{m}</option>)}</select></label><label>Model report<select value={report?.report_id??''} onChange={e=>setId(e.target.value)} disabled={!reports.length}>{!reports.length&&<option value="">Awaiting reports</option>}{reports.map(r=><option key={r.report_id} value={r.report_id}>{r.model.model_name} · {r.model.version} · {r.report_id}</option>)}</select></label><button onClick={()=>void refresh()} disabled={loading}>{loading?'Loading…':'Refresh data'}</button><button onClick={()=>{setPreview(!preview);setId('');}}>{preview?'Exit preview':'Preview example results'}</button></div><p role="status">{loading?'Loading registry…':`${real.length} reported results available`}</p>{error&&<p role="alert">Registry error: {error}. Previously loaded data may be stale.</p>}{!!data?.invalid_reports&&<details><summary>{data.invalid_reports} invalid report(s)</summary>{data.errors.map((e,i)=><p key={i}>{e.module} / {e.file}: {e.error}</p>)}</details>}{preview&&<div className="ev-demo">DEMO MODE — Synthetic example data, not actual research results.</div>}<nav className="ev-tabs" aria-label="Evaluation sections">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav></section>
 {tab==='Overview'&&<><PerformanceMetricCards module={module} report={report}/><ConfusionMatrix key={key} data={report?.confusion_matrix??null}/><PerClassPerformance key={key} report={report}/></>}
 {tab==='Training'&&<><TrainingCurves key={key} report={report}/><PerformanceCurves key={key} report={report}/></>}
 {tab==='Comparison'&&<ModelComparison key={`${module}-${preview}-${JSON.stringify(reports)}`} module={module} reports={reports}/>}
 {tab==='Dataset'&&<DatasetInformation key={key} report={report}/>}
 {tab==='Data Management'&&(preview?<section className="ev-panel">Exit preview to import or export real reports.</section>:<EvaluationDataManager reports={real} selectedReport={report} onImported={refresh}/>)}
 </div>;
}
