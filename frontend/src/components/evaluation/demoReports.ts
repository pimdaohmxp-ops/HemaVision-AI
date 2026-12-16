import type { EvaluationReport } from '../../types/evaluation';
import type { AnalysisModule } from '../../types/results';
const names=['Band Neutrophil','Basophil','Blast cell','Eosinophil','Giant platelet','Lymphocyte','Macrophage','Mast cell','Monocyte','nRBC','Segmented Neutrophil'];
export function demoReports(module:AnalysisModule):EvaluationReport[]{return [0,1].map(i=>{
 const p=.8+i*.04; const r=.76+i*.04;
 return {schema_version:'1.0',report_id:`demo-${module}-${i}`,module,data_source:'demo',evaluation_date:null,
 model:{model_id:`demo-${i}`,model_name:`Example Model ${i+1}`,architecture:'Synthetic example',version:'demo',parameters:2000000+i*100000,gflops:5+i,input_size:[640,640],training_epochs:20,best_epoch:18},
 dataset:{dataset_name:'Synthetic dataset',dataset_version:'demo',total_images:220,train_images:132,validation_images:44,test_images:44,class_names:names,class_distribution:Object.fromEntries(names.map((n,j)=>[n,10+j])),distribution_unit:'instances'},
 protocol:{dataset_split:'test',confidence_threshold:.25,iou_threshold:.5,averaging:'macro',hardware:null,notes:['Synthetic example only']},
 metrics:{precision:p,recall:r,f1_score:2*p*r/(p+r),accuracy:p,macro_precision:p,macro_recall:r,macro_f1:2*p*r/(p+r),map50:p+.05,map50_95:r-.1,box_map50:p,box_map50_95:r-.1,mask_map50:p-.02,mask_map50_95:r-.12,acceptance_rate:p,correction_rate:.1,rejection_rate:1-p-.1},
 class_performance:names.map((n,j)=>({class_id:j,class_name:n,precision:p,recall:r,f1_score:2*p*r/(p+r),support:10})),
 confusion_matrix:{labels:names,matrix:names.map((_,j)=>names.map((_,k)=>j===k?8:k===(j+1)%11?2:0)),orientation:'actual_rows',normalized:false},
 training_history:Array.from({length:20},(_,j)=>({epoch:j+1,train_loss:2/(1+j*.3),validation_loss:2.2/(1+j*.25),train_accuracy:.4+j*.025,validation_accuracy:.38+j*.022,precision:.4+j*.02,recall:.35+j*.02,map50:.45+j*.02,map50_95:.25+j*.02})),
 curves:[{name:'Example PR',curve_type:'precision_recall',points:[{x:0,y:1},{x:.5,y:.9},{x:1,y:.4}]},{name:'Example F1',curve_type:'f1_confidence',points:[{x:0,y:.3},{x:.5,y:.8},{x:1,y:0}]}],source_files:[],notes:['Illustrative values only; not measured or mutually derived.']};
});}
