import { useState } from 'react';
import ResultsDashboard from '../components/visualization/ResultsDashboard';
import type { ReviewStatus } from '../types/results';
import { cases, makeResponse, mockImage, singleImage } from './mockResults';
import type { TestCase } from './mockResults';
import './VisualizationTest.css';
export default function VisualizationTest(){
 const [test,setTest]=useState<TestCase>('Detection');
 const [response,setResponse]=useState(()=>makeResponse('Detection'));
 const [revision,setRevision]=useState(0);
 function select(next:TestCase){setTest(next);setResponse(makeResponse(next));setRevision(n=>n+1);}
 function review(id:number,status:ReviewStatus){setResponse(old=>{if(old.status!=='success'||old.results.task!=='auto_annotation')return old;return {...old,results:{...old.results,annotations:old.results.annotations.map(a=>a.id===id?{...a,review_status:status}:a)}}});}
 function download(){const url=URL.createObjectURL(new Blob([JSON.stringify({demo:true,response},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='DEMO-ONLY-result.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <main className="hv-test"><h1>Visualization Test Lab</h1><p className="hv-test-warning">DEVELOPER MODE — Synthetic data only. No API inference or patient data.</p><div className="hv-test-toolbar"><label>Test case <select value={test} onChange={e=>select(e.target.value as TestCase)}>{cases.map(c=><option key={c}>{c}</option>)}</select></label><button onClick={()=>select(test)}>Reset fixture</button><button onClick={download}>Download demo JSON</button><a href="/">Return to app</a></div><ResultsDashboard key={revision} response={response} imageUrl={test==='Classification'?singleImage:mockImage} isDemo onReviewChange={review}/></main>;
}
