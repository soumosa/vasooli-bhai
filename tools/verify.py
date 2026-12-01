"""Verify the local workspace inventory and optional media metadata (no network)."""
from pathlib import Path
import json, hashlib, shutil, subprocess, zipfile
ROOT = Path(__file__).resolve().parent.parent
REQUIRED = [
 'README.md','index.html','package.json',
 '01-Product-Vision-and-Requirements/Current-PRD.md',
 '02-Paytm-Branding-and-Design-System/Design-System.md',
 '03-Interactive-App-Prototype/studio/dist/index.html',
 '03-Interactive-App-Prototype/studio/dist/capture.html',
 '03-Interactive-App-Prototype/studio/dist/mobile-engine.js',
 '03-Interactive-App-Prototype/studio/dist/mobile-ui.js',
 '03-Interactive-App-Prototype/Original-Source.zip',
 '04-Merchant-and-Customer-Journeys/Journeys.md',
 '05-Demo-Videos-and-Wallpapers/Walkthrough-Guide.html',
 '05-Demo-Videos-and-Wallpapers/Phone-Lineup.jpg',
 '06-On-Device-AI-and-Model-Development/intent-contract.json',
 '06-On-Device-AI-and-Model-Development/seed-evaluation.jsonl',
 '07-Technical-Architecture-and-Integrations/Architecture.md',
 '08-Testing-and-Edge-Cases/mobile-engine.test.cjs',
 '08-Testing-and-Edge-Cases/Edge-Case-Matrix.md',
 '09-Development-Roadmap/Roadmap.md',
 '10-Pitch-and-Presentation-Materials/Current-Pitch.pptx',
 '10-Pitch-and-Presentation-Materials/Presenter-Guide.md'
]
for f in REQUIRED:
 p=ROOT/f
 assert p.is_file() and p.stat().st_size>0, f'Missing/empty: {f}'
for role in ['Merchant','YN','Vinayak-K','Jaipal']:
 p=ROOT/'05-Demo-Videos-and-Wallpapers'/f'Vasooli-Bhai-{role}.mp4'
 assert p.is_file() and p.stat().st_size>0, f'Missing/empty: {p}'
 record={'video':p.name,'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
 if shutil.which('ffprobe'):
  data=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)], text=True))
  v=next(s for s in data['streams'] if s['codec_type']=='video')
  a=next(s for s in data['streams'] if s['codec_type']=='audio')
  assert v['width']==1080 and v['height']==2160 and v['codec_name']=='h264' and a['codec_name']=='aac'
  record.update(duration_seconds=round(float(data['format']['duration']),2),video_codec=v['codec_name'],audio_codec=a['codec_name'],resolution=f"{v['width']}x{v['height']}")
 print(json.dumps(record))
for p in (ROOT/'03-Interactive-App-Prototype'/'Original-Source.zip', ROOT/'10-Pitch-and-Presentation-Materials'/'Current-Pitch.pptx'):
 with zipfile.ZipFile(p) as z: assert z.testzip() is None, f'Corrupt archive: {p}'
print(f'PASS: {len(REQUIRED)} required files, 4 walkthrough MP4s, and archive integrity. Media metadata checked if ffprobe is available.')
