import type { EvaluationReport, EvaluationMetrics } from '../../types/evaluation';
import { EVALUATION_METRIC_LABELS, formatEvaluationMetric } from '../../types/evaluation';
import type { AnalysisModule } from '../../types/results';
import './PerformanceMetricCards.css';
const keys: Record<AnalysisModule, (keyof EvaluationMetrics)[]> = {
 Detection: ['precision','recall','map50','map50_95'],
 Classification: ['accuracy','macro_precision','macro_recall','macro_f1'],
 Segmentation: ['box_map50','box_map50_95','mask_map50','mask_map50_95'],
 'Auto Annotation': ['precision','recall','acceptance_rate','correction_rate'],
};
export default function PerformanceMetricCards({module,report}:{module:AnalysisModule;report:EvaluationReport|null}) {
 const active = report?.module === module ? report : null;
 return <section className="ev-panel"><h2>Performance Overview</h2><p>{active ? `${active.model.model_name} · ${active.protocol.dataset_split}` : 'Awaiting evaluation data'}</p><div className="ev-metrics">{keys[module].map(key=>{const v=active?.metrics[key];return <div className="ev-metric" key={key}><small>{EVALUATION_METRIC_LABELS[key]}</small><strong>{formatEvaluationMetric(key,v)}</strong><div className="ev-track"><div style={{width:typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1?`${v*100}%`:'0%'}}/></div></div>})}</div></section>;
}
