import type { AnalysisModule, AnalysisResponse, AnalysisResult, DetectionItem, Point, SegmentationItem, AnnotationItem } from '../types/results';
export const cases = ['Detection','Classification','Segmentation','Auto Annotation','Rectangle Annotation','Empty Results','Model Pending'] as const;
export type TestCase = typeof cases[number];
const names = ['Band Neutrophil','Basophil','Blast cell','Eosinophil','Giant platelet','Lymphocyte','Macrophage','Mast cell','Monocyte','nRBC','Segmented Neutrophil'];
const detections: DetectionItem[] = [5,8,2,5,10,8].map((class_id,i)=>{const x=60+(i%3)*200,y=80+Math.floor(i/3)*250;return {id:i+1,class_id,class_name:names[class_id],confidence:[.96,.91,.85,.72,.55,.35][i],bbox:{x1:x,y1:y,x2:x+100,y2:y+100}}});
const counts=(items: DetectionItem[])=>items.reduce<Record<string,number>>((a,b)=>{a[b.class_name]=(a[b.class_name]??0)+1;return a},{});
const segments: SegmentationItem[]=detections.slice(0,4).map(d=>{const {x1,y1,x2,y2}=d.bbox;const polygon:Point[]=[[x1+20,y1],[x2-20,y1],[x2,y1+20],[x2,y2-20],[x2-20,y2],[x1+20,y2],[x1,y2-20],[x1,y1+20]];return {...d,polygon,polygon_points:8,mask_area_pixels:9200}});
const probabilities=[.02,.01,.03,.01,.005,.86,.005,.005,.04,.005,.01].map((confidence,class_id)=>({confidence,class_id,class_name:names[class_id]})).sort((a,b)=>b.confidence-a.confidence);
export const mockImage = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"><rect width="640" height="640" fill="#f4e3e8"/>${detections.map(d=>{const {x1,y1}=d.bbox;return `<circle cx="${x1+50}" cy="${y1+50}" r="48" fill="#c9b5df"/><circle cx="${x1+50}" cy="${y1+50}" r="30" fill="#79518f"/>`}).join('')}<text x="20" y="610" font-size="20">SYNTHETIC TEST IMAGE</text></svg>`);
export const singleImage='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640"><rect width="640" height="640" fill="#f4e3e8"/><circle cx="320" cy="320" r="200" fill="#c9b5df"/><circle cx="320" cy="320" r="150" fill="#79518f"/><text x="20" y="610" font-size="20">SYNTHETIC TEST IMAGE</text></svg>');
export function makeResponse(test:TestCase):AnalysisResponse {
 const module:AnalysisModule=test==='Empty Results'||test==='Model Pending'?'Detection':test==='Rectangle Annotation'?'Auto Annotation':test;
 const base={module,message:'Synthetic test fixture only',settings:{confidence:.2,iou:.45},image:{filename:'synthetic-test.svg',format:'SVG',width:640,height:640,mode:'RGB',size_bytes:0,size_mb:0}};
 if(test==='Model Pending')return {...base,status:'image_received',inference_status:'model_pending',model_ready:false,results:null};
 let results:AnalysisResult;
 if(module==='Detection'){const items=test==='Empty Results'?[]:detections;results={task:'detection',total_cells:items.length,class_counts:counts(items),detections:items,coordinate_format:'xyxy',coordinate_unit:'pixels'};}
 else if(module==='Classification')results={task:'classification',...probabilities[0],total_classes:11,top_predictions:probabilities.slice(0,5),class_probabilities:probabilities,confidence_threshold:.2,accepted:true};
 else if(module==='Segmentation')results={task:'segmentation',segmentation_type:'instance',total_cells:segments.length,class_counts:counts(segments),segments,coordinate_format:'xyxy',coordinate_unit:'pixels',mask_format:'polygon'};
 else {const shape=test==='Rectangle Annotation'?'rectangle':'polygon';const annotations:AnnotationItem[]=segments.map(s=>({...s,label:s.class_name,shape_type:shape,points:shape==='polygon'?s.polygon:[[s.bbox.x1,s.bbox.y1],[s.bbox.x2,s.bbox.y2]],review_status:'pending'}));results={task:'auto_annotation',annotation_type:shape,total_annotations:annotations.length,class_counts:counts(annotations),annotations,coordinate_unit:'pixels',review_required:true,image_width:640,image_height:640};}
 return {...base,status:'success',inference_status:'success',model_ready:true,results};
}
