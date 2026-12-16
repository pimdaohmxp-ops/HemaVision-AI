from collections import Counter
from io import BytesIO
import base64
from .det720_v1 import BOX_KEYS, json_safe

def detection_payload(result, model):
    assert len(result['final']) == len(result['crops'])
    rows=[]
    for i,(row,crop) in enumerate(zip(result['final'],result['crops']),1):
        buf=BytesIO(); crop.save(buf,format='PNG')
        rows.append(dict(id=i,class_id=0,class_name=str(model.names[0]),confidence=float(row['confidence']),bbox={k:float(row[k]) for k in BOX_KEYS},crop_png_base64=base64.b64encode(buf.getvalue()).decode('ascii')))
    return json_safe(dict(task='detection',total_cells=len(rows),class_counts=dict(Counter(r['class_name'] for r in rows)),detections=rows,coordinate_format='xyxy',coordinate_unit='pixels',image_width=result['width'],image_height=result['height'],pipeline='DET720_V1',stage1_count=len(result['stage1']),settings=dict(confidence=0.5,iou=0.3,tile_size=480,overlap=0.3),seconds=result['total_seconds']))
