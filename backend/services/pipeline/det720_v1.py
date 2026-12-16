"""DET720 V1: standalone port of the two original pilot notebooks.
Only trusted local checkpoints. Research prototype, not a clinical diagnostic tool.
"""
from pathlib import Path
import math, json, hashlib
from time import perf_counter
import numpy as np
import cv2
from PIL import Image, ImageOps, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_WEIGHT = ROOT / "models" / "detection" / "best.pt"
WEIGHT_SHA256 = "9da48636fb6f7f88d967dacbb3f3d8b59deda73d208d335e602346b63f255feb"
DEVICE = "cpu"
IMGSZ = 640
CONF = 0.25
VERIFY_CONF = 0.05
FINAL_CONF = 0.50
OVERLAP = 0.30
NMS_IOU = 0.30
TILE_SIZES = [360, 480]
CROP_SIZE = 360
MARGIN = 0.15
REF_MEAN = np.array([74.020477, 11.111227, 8.129655], dtype=np.float32)
REF_STD = np.array([17.853174, 10.423256, 10.531222], dtype=np.float32)
REF_IDS = ['pilot_0070', 'pilot_0157', 'pilot_0177', 'pilot_0267', 'pilot_0347', 'pilot_0405', 'pilot_0432', 'seed_0043', 'seed_0165', 'seed_0172']
THRESHOLDS = [0.25, 0.40, 0.50, 0.60, 0.70]
BOX_KEYS = ("x1", "y1", "x2", "y2")

def load_model(weight=DEFAULT_WEIGHT, check_hash=True):
    import torch
    from ultralytics import YOLO
    weight = Path(weight)
    if check_hash and hashlib.sha256(weight.read_bytes()).hexdigest() != WEIGHT_SHA256:
        raise ValueError("Weight hash mismatch: expected archived DET720 Fold 3 best.pt")
    torch.set_num_threads(2)
    cv2.setNumThreads(2)
    m = YOLO(str(weight))
    if m.task != "detect" or len(m.names) != 1:
        raise ValueError("Expected one-class DET720 detection model")
    return m

def suppress(rows):
    if not rows:
        return []
    import torch
    from torchvision.ops import nms
    boxes = torch.tensor([[r[k] for k in BOX_KEYS] for r in rows], dtype=torch.float32)
    scores = torch.tensor([r["confidence"] for r in rows], dtype=torch.float32)
    return [rows[i] for i in nms(boxes, scores, NMS_IOU).tolist()]

# CELL 2 — TIFF reader and per-image setup (does not change original files)
def read_rgb(path, page=0):
    if path.suffix.lower() in ('.tif','.tiff'):
        import tifffile
        with tifffile.TiffFile(path) as tf:
            print('TIFF pages:', len(tf.pages), '| Selected page:', page)
            p = tf.pages[page]
            axes = p.axes
            try:
                a = p.asarray()
            except Exception as e:
                # Pillow fallback for compressed RGB TIFFs supported by Pillow.
                print('tifffile decode failed:', e)
                with Image.open(path) as im:
                    im.seek(page)
                    if im.mode != 'RGB':
                        raise RuntimeError('Install imagecodecs for this TIFF or inspect its format first.') from e
                    a = np.array(im)
                axes = 'YXS'
            print('Original TIFF array:', a.shape, a.dtype, '| axes:', axes)
            if axes in ('SYX','CYX'):
                a = np.moveaxis(a, 0, -1)
            if a.ndim != 3 or a.shape[-1] != 3:
                raise ValueError('Expected RGB TIFF with 3 channels. Inspect grayscale, alpha, or multidimensional data before conversion.')
            if a.dtype == np.uint16:
                print('16-bit RGB: converting full 0–65535 range to 8-bit; inspect brightness before inference.')
                a = np.rint(a.astype(np.float32) * (255/65535)).astype(np.uint8)
            elif a.dtype != np.uint8:
                raise ValueError(f'Unsupported RGB dtype: {a.dtype}. Inspect intensity range first.')
            return np.ascontiguousarray(a)
    with Image.open(path) as im:
        return np.array(ImageOps.exif_transpose(im).convert('RGB'))
def final_crop(img, box):
    x1,y1,x2,y2 = box
    side = max(1, math.ceil(max(x2-x1,y2-y1)*(1+2*MARGIN)))
    cx,cy = (x1+x2)/2,(y1+y2)/2
    left,top = math.floor(cx-side/2),math.floor(cy-side/2)
    # Preserve square geometry at image borders with edge replication.
    a = np.asarray(img)
    right,bottom = left+side,top+side
    clipped = a[max(0,top):min(img.height,bottom),max(0,left):min(img.width,right)]
    if clipped.size == 0:
        raise ValueError('Box outside image')
    padded = np.pad(clipped, ((max(0,-top),max(0,bottom-img.height)),
                             (max(0,-left),max(0,right-img.width)),(0,0)), mode='edge')
    return Image.fromarray(padded).resize((CROP_SIZE,CROP_SIZE),Image.Resampling.LANCZOS)
def lab_normalize(a):
    # Identical E8 transform to the previous diagnostic notebook.
    lab = cv2.cvtColor(np.asarray(a,dtype=np.float32)/255,cv2.COLOR_RGB2LAB)
    mean = lab.mean(axis=(0,1))
    std = lab.std(axis=(0,1))
    out = (lab-mean)*(REF_STD/np.maximum(std,1e-3))+REF_MEAN
    out[:,:,0] = np.clip(out[:,:,0],0,100)
    out[:,:,1:] = np.clip(out[:,:,1:],-127,127)
    return np.rint(np.clip(cv2.cvtColor(out.astype(np.float32),cv2.COLOR_LAB2RGB),0,1)*255).astype(np.uint8)

def starts(length, side):
    if length <= side:
        return [0]
    stride = max(1,round(side*(1-OVERLAP)))
    vals = list(range(0,length-side+1,stride))
    if vals[-1]!=length-side:
        vals.append(length-side)
    return vals

def tile_rects(w,h,side):
    if side is None:
        return [(0,0,w,h)]
    return [(x,y,min(x+side,w),min(y+side,h)) for y in starts(h,side) for x in starts(w,side)]

def draw_boxes(img, rows, title=None):
    vis=img.copy()
    d=ImageDraw.Draw(vis)
    for i,r in enumerate(rows,1):
        box=(r['x1'],r['y1'],r['x2'],r['y2'])
        color='orange' if r['tile_edge'] else 'lime'
        d.rectangle(box,outline=color,width=3)
        d.text((box[0],max(0,box[1]-13)),f'{i}: {r["confidence"]:.2f}',fill=color,stroke_width=1,stroke_fill='black')
    return vis


# Cell 3 — Recenter each candidate, normalize, verify in 360/480 windows.
def box_iou(a,b):
    ax,ay,ar,ab=a; bx,by,br,bb=b
    inter=max(0,min(ar,br)-max(ax,bx))*max(0,min(ab,bb)-max(ay,by))
    union=(ar-ax)*(ab-ay)+(br-bx)*(bb-by)-inter
    return inter/union if union>0 else 0.

def center(b):
    return np.array([(b[0]+b[2])/2,(b[1]+b[3])/2])

def centered_window(rgb, seed, side):
    # Shift windows inside the image at physical borders; no synthetic pixels.
    cx,cy=center(seed)
    ww,hh=min(side,rgb.width),min(side,rgb.height)
    x=int(np.clip(round(cx-ww/2),0,rgb.width-ww))
    y=int(np.clip(round(cy-hh/2),0,rgb.height-hh))
    return rgb.crop((x,y,x+ww,y+hh)), x,y

def verify_one(model, rgb, seed, seed_id, side, image_name, device=DEVICE):
    window,ox,oy=centered_window(rgb,seed,side)
    inp=Image.fromarray(lab_normalize(np.asarray(window)))
    r=model.predict(source=inp,imgsz=IMGSZ,conf=VERIFY_CONF,device=device,verbose=False)[0]
    records=[]
    for b,score in zip(r.boxes.xyxy.detach().cpu().numpy(),r.boxes.conf.detach().cpu().numpy()):
        if not np.isfinite(b).all() or not np.isfinite(score): continue
        x1,y1,x2,y2=map(float,b)
        x1,x2=np.clip([x1,x2],0,window.width)
        y1,y2=np.clip([y1,y2],0,window.height)
        if x2<=x1 or y2<=y1: continue
        bb=[x1+ox,y1+oy,x2+ox,y2+oy]
        edge=bool((ox>0 and x1<=2) or (oy>0 and y1<=2) or
                  (ox+window.width<rgb.width and x2>=window.width-2) or
                  (oy+window.height<rgb.height and y2>=window.height-2))
        iou=box_iou(seed,bb)
        dist=float(np.linalg.norm(center(seed)-center(bb)))
        matched=bool(dist<=120 and (iou>=0.10 or dist<=60))
        records.append(dict(image=image_name,seed_id=seed_id,window=side,
           x1=bb[0],y1=bb[1],x2=bb[2],y2=bb[3],confidence=float(score),
           tile_edge=edge,seed_iou=iou,center_shift=dist,matched=matched,
           eligible=matched and not edge))
    return records

def merge_verified(records, threshold):
    eligible=[r for r in records if r['eligible'] and r['confidence']>=threshold]
    return suppress(eligible)

# Keep one best eligible verification per original candidate (per threshold).
def best_by_seed(records):
    best={}
    for r in records:
        if not r['eligible']: continue
        key=r['seed_id']
        if key not in best or r['confidence']>best[key]['confidence']:
            best[key]=r
    return list(best.values())



def stage1_detect(model, rgb, image_name, device=DEVICE):
    all_boxes = []
    for tid,(ox,oy,ex,ey) in enumerate(tile_rects(rgb.width,rgb.height,480),1):
        tile=rgb.crop((ox,oy,ex,ey))
        inp=Image.fromarray(lab_normalize(np.asarray(tile)))
        r=model.predict(source=inp,imgsz=IMGSZ,conf=CONF,device=device,verbose=False)[0]
        for b,score in zip(r.boxes.xyxy.detach().cpu().numpy(), r.boxes.conf.detach().cpu().numpy()):
            if not np.isfinite(b).all() or not np.isfinite(score): continue
            x1,y1,x2,y2=map(float,b)
            x1,x2=np.clip([x1,x2],0,tile.width).tolist()
            y1,y2=np.clip([y1,y2],0,tile.height).tolist()
            if x2<=x1 or y2<=y1: continue
            edge=bool((ox>0 and x1<=2) or (oy>0 and y1<=2) or
                        (ex<rgb.width and x2>=tile.width-2) or (ey<rgb.height and y2>=tile.height-2))
            all_boxes.append(dict(image=image_name,method="tile_480_lab",tile_id=tid,
                tile_x1=ox,tile_y1=oy,tile_x2=ex,tile_y2=ey,
                x1=x1+ox,y1=y1+oy,x2=x2+ox,y2=y2+oy,confidence=float(score),tile_edge=edge))
    return all_boxes, suppress(all_boxes)

def detect(model, rgb, image_name="input", device=DEVICE):
    """PIL RGB input. Returns original-coordinate boxes and original-color PIL crops.
    Calls must be serialized if the same Ultralytics model instance is shared.
    """
    rgb = rgb.convert("RGB")
    start = perf_counter()
    raw, seeds = stage1_detect(model,rgb,image_name,device)
    stage1_seconds = perf_counter()-start
    records, decisions = [], []
    for i,s in enumerate(seeds,1):
        seed = [float(s[k]) for k in BOX_KEYS]
        candidates = []
        for side in TILE_SIZES:
            candidates.extend(verify_one(model,rgb,seed,i,side,image_name,device))
        records.extend(candidates)
        best = best_by_seed(candidates)
        b = best[0] if best else None
        decisions.append(dict(seed_id=i, stage1=s, best_eligible=b))
    bests=best_by_seed(records)
    final=merge_verified(bests,FINAL_CONF)
    threshold_counts={str(t):len(merge_verified(bests,t)) for t in THRESHOLDS}
    crops=[final_crop(rgb,[r[k] for k in BOX_KEYS]) for r in final]
    return dict(image=image_name,width=rgb.width,height=rgb.height,stage1_raw=raw,stage1=seeds,
                verification=records,decisions=decisions,final=final,crops=crops,
                threshold_counts=threshold_counts,stage1_seconds=stage1_seconds,
                total_seconds=perf_counter()-start)

def detect_path(model, path, device=DEVICE):
    path=Path(path)
    return detect(model,Image.fromarray(read_rgb(path)),path.name,device)

def json_safe(value):
    if isinstance(value, np.generic): return value.item()
    if isinstance(value, dict): return {k:json_safe(v) for k,v in value.items()}
    if isinstance(value, (tuple,list)): return [json_safe(v) for v in value]
    return value

def save_result(rgb, result, folder):
    folder=Path(folder)
    folder.mkdir(parents=True,exist_ok=False)
    (folder/"crops").mkdir()
    for k in ("stage1","final"):
        draw_boxes(rgb,result[k]).save(folder/f"{k}.png")
    for i,crop in enumerate(result["crops"],1):
        crop.save(folder/"crops"/f"cell_{i:03d}.png")
    report={k:v for k,v in result.items() if k!="crops"}
    report["detected_cells"]=len(result["final"])
    (folder/"result.json").write_text(json.dumps(json_safe(report),indent=2,allow_nan=False),encoding="utf-8")
    import csv
    cols=["image","seed_id","window",*BOX_KEYS,"confidence","tile_edge","seed_iou","center_shift","matched","eligible"]
    with (folder/"final_predictions.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=cols)
        w.writeheader()
        w.writerows(result["final"])
    return folder
