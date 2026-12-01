#!/usr/bin/env python3
"""Manifest-driven Android phone recordings with original AOSP system audio.

CLI:
  python render_android_video.py --manifest manifests/merchant.json --output out.mp4
  python render_android_video.py --person yn --dry-run

Manifest: {person,title,intro?,sms_intro?,clock?,date?,comments?,scenes:[...]}
Capture scenes: {image,duration,note,tap?,kind?,transition?,clock?,date?,browser?}
  kind='app' is the default. kind='scroll'/'fade'/'modal'/'navigate'/'cut'
  is shorthand for an app capture with that OUTGOING transition.
Virtual scenes: kind='native_sms', 'notification', 'home', or 'shade'.
  A notification scene returns to Android home, plays a heads-up notification,
  and opens the next screen. Its optional `image` overrides that target.
  `notification` contains fields accepted by android_shell.NotificationSpec.
  `native_sms` uses the shared Hinglish template and an automatic link tap.

Top-level intro defaults on; set false to disable or supply timing fields:
  duration=6.8, notification_at=1.8, tap_at=5.65, open_at=5.98.
  `sms_intro` defaults true for vinayak/jaipal and inserts a 4.8s native SMS
  before the first app capture if no native_sms scene was supplied.

Taps use screenshot coordinates by default. A sidecar image.json supplies its
tap when the manifest omits tap; explicit null disables it. `space:'logical'`
uses 430x860 Android coordinates. `space:'keyboard',key:'1'` uses the optional
keyboard module. `tap_at` is an optional local timestamp. `keyboard:'text'`
or 'numeric' (or an options object) enables keyboard_overlay.apply_keyboard.

browser=true uses the Chrome custom-tab toolbar and matching tap transform.
All screenshots, clocks, dates, and transitions are driven by the manifest;
no screenshot filename or ledger scenario is hardcoded. Soft subtitles are
hidden by default. No audio is synthesized: AOSP WAV assets from v2 are reused.
"""

from __future__ import annotations

import argparse
import importlib
import json
import math
import subprocess
import tempfile
import time
import wave
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

import android_shell as shell

ROOT=Path(__file__).resolve().parent
BASE=ROOT.parent
AUDIO_ROOT=BASE/'android_v2'
W,H=shell.SIZE
RATE=48000
SCALE=W/430
STATUS=round(28*SCALE)
NAV=round(836*SCALE)
PERSONS=('merchant','yn','vinayak','jaipal')
TRANSITIONS={'scroll','fade','modal','navigate','back','cut','none','open','open_sms'}


@dataclass
class Screen:
    name:str
    image:Image.Image
    base_image:Image.Image
    duration:float
    note:str=''
    kind:str='app'
    clock:str=shell.INITIAL_TIME
    date:str=shell.INITIAL_DATE
    browser:bool=False
    tap:tuple|None=None
    transition:str='auto'
    transition_duration:float|None=None
    tap_at:float|None=None
    tap_duration:float=.30
    source_path:str|None=None
    source_size:tuple=(430,850)
    source_crop:tuple|None=shell.SOURCE_CROP
    scroll_region:tuple|None=None
    scroll_delta:float|None=None
    keyboard:Any=None
    subtitle:str|None=None
    comment:str=''
    audio_events:list=field(default_factory=list)


@dataclass
class Notice:
    name:str
    person:str
    duration:float=6.8
    note:str='Android home screen → notification → account update'
    clock:str=shell.INITIAL_TIME
    date:str=shell.INITIAL_DATE
    spec:dict|None=None
    notification_at:float=1.8
    tap_at:float=5.65
    open_at:float=5.98
    target:Image.Image|None=None
    subtitle:str|None=None
    comment:str=''
    audio_events:list=field(default_factory=list)


def ease(p):
    p=max(0.,min(1.,float(p)))
    return 1-(1-p)**3


def keyboard_module():
    try:
        return importlib.import_module('keyboard_overlay')
    except ImportError as exc:
        raise RuntimeError('A keyboard scene requires android_v3/keyboard_overlay.py.') from exc


def keyboard_mode(options):
    return options if isinstance(options,str) else (options or {}).get('mode','text')


def apply_keyboard(image,options,person,progress=None,local_time=None):
    if not options:
        return image
    cfg={'mode':options} if isinstance(options,str) else dict(options)
    if progress is not None:
        cfg['progress']=progress
    if cfg.get('key') and 'key_at' in cfg and local_time is not None:
        if not float(cfg['key_at'])<=local_time<float(cfg['key_at'])+float(cfg.get('key_duration',.14)):
            cfg.pop('key',None)
    return keyboard_module().apply_keyboard(image,cfg,person=person).convert('RGB')


def resolve_path(value,manifest_dir):
    p=Path(value).expanduser()
    return p if p.is_absolute() else manifest_dir/p


def _subtitle(row,note):
    value=row.get('subtitle',note)
    return None if value is False or value is None else str(value)


def _duration(value,fps):
    seconds=float(value)
    if not math.isfinite(seconds) or seconds<=0:
        raise ValueError('Every segment duration must be positive and finite.')
    return max(1,round(seconds*fps))/fps


def make_notice(row,person,clock,date,fps,name):
    duration=_duration(row.get('duration',6.8),fps)
    scale=duration/6.8
    notice_at=float(row.get('notification_at',row.get('notice_at',1.8*scale)))
    tap_at=float(row.get('tap_at',5.65*scale))
    open_at=float(row.get('open_at',5.98*scale))
    if not 0<=notice_at<tap_at<open_at<duration:
        raise ValueError(f'{name}: require 0 <= notification_at < tap_at < open_at < duration.')
    note=str(row.get('note',row.get('caption','Android home screen → notification → account update')))
    return Notice(name,person,duration,note,clock,date,row.get('notification',row.get('spec')),
                  notice_at,tap_at,open_at,subtitle=_subtitle(row,note),
                  comment=str(row.get('comment','')),audio_events=list(row.get('audio_events',[])))


def build_screen(row,person,clock,date,manifest_dir,fps,index):
    raw_kind=str(row.get('kind','app')).lower().replace('-','_')
    kind={'sms':'native_sms','screen':'app','image':'app','capture':'app','web':'app','browser':'app'}.get(raw_kind,raw_kind)
    transition=str(row.get('transition',raw_kind if raw_kind in TRANSITIONS else 'auto')).lower()
    if kind in TRANSITIONS:
        kind='app'
    if kind not in ('app','native_sms','home','shade'):
        raise ValueError(f'Unknown scene kind {raw_kind!r}.')
    browser=bool(row.get('browser',raw_kind in ('web','browser')))
    path=resolve_path(row['image'],manifest_dir) if row.get('image') else None
    name=str(row.get('name',row.get('id',path.stem if path else f'{kind}-{index:02}')))
    note=str(row.get('note',row.get('caption','')))
    duration=_duration(row.get('duration',5),fps)
    source_crop=row.get('source_crop',shell.SOURCE_CROP)
    source_crop=tuple(source_crop) if source_crop is not None else None
    raw=None
    sidecar={}
    if kind=='app':
        if not path:
            raise ValueError(f'{name}: an app capture requires image.')
        with Image.open(path) as opened:
            raw=opened.convert('RGB')
        image=shell.composite_app(raw,person,time=clock,source_crop=source_crop,browser=browser)
        if row.get('use_sidecar',True) and path.with_suffix('.json').exists():
            sidecar=json.loads(path.with_suffix('.json').read_text())
    elif kind=='native_sms':
        image=shell.render_sms_thread(person,time=clock,date=date,spec=row.get('notification'))
    elif kind=='home':
        image=shell.render_home(person,time=clock,date=date)
    else:
        image=shell.render_shade(person,time=clock,date=date,spec=row.get('notification'))
    source_size=raw.size if raw is not None else (430,850)
    tap=row.get('tap',sidecar.get('tap'))
    if kind=='native_sms' and 'tap' not in row:
        tap={'x':shell.sms_link_point(person)[0],'y':shell.sms_link_point(person)[1],'space':'logical'}
    point=None
    if tap:
        if isinstance(tap,(list,tuple)):
            tap={'x':tap[0],'y':tap[1]}
        space=tap.get('space',row.get('tap_space','source' if kind=='app' else 'logical'))
        if space=='keyboard':
            point=keyboard_module().key_center(tap['key'],mode=keyboard_mode(row.get('keyboard')))
        elif space=='logical':
            point=(float(tap['x']),float(tap['y']))
        elif space=='output':
            point=(float(tap['x'])/SCALE,float(tap['y'])/SCALE)
        elif space=='source':
            point=shell.map_app_point(tap,source_size,source_crop,browser)
        else:
            raise ValueError(f'{name}: unsupported tap space {space!r}.')
        if not (0<=point[0]<=430 and 0<=point[1]<=860):
            raise ValueError(f'{name}: tap is outside the screen after mapping: {point}.')
    keyboard=row.get('keyboard')
    base_image=image
    if keyboard:
        image=apply_keyboard(base_image,keyboard,person,local_time=duration/2)
    tap_at=row.get('tap_at',tap.get('at') if isinstance(tap,dict) else None)
    return Screen(name,image,base_image,duration,note,kind,clock,date,browser,point,
                  transition,float(row['transition_duration']) if 'transition_duration' in row else None,
                  float(tap_at) if tap_at is not None else None,float(row.get('tap_duration',.30)),
                  str(path) if path else None,source_size,source_crop,
                  tuple(row['scroll_region']) if row.get('scroll_region') else None,
                  float(row['scroll_delta']) if 'scroll_delta' in row else None,keyboard,
                  _subtitle(row,note),str(row.get('comment','')),list(row.get('audio_events',[])))


def build_timeline(manifest_path,person_override=None,fps=30):
    manifest_path=Path(manifest_path).resolve()
    data=json.loads(manifest_path.read_text())
    person=person_override or data.get('person')
    if person not in PERSONS:
        raise ValueError(f'Manifest person must be one of {PERSONS}.')
    rows=data.get('scenes')
    if not isinstance(rows,list) or not rows:
        raise ValueError('Manifest scenes must be a nonempty list.')
    clock=str(data.get('clock',data.get('time',shell.INITIAL_TIME)))
    date=str(data.get('date',shell.INITIAL_DATE))
    timeline=[]
    for index,row in enumerate(rows):
        clock=str(row.get('clock',row.get('time',clock)))
        date=str(row.get('date',date))
        kind=str(row.get('kind','app')).lower().replace('-','_')
        if kind in ('notification','intro','followup','return_home'):
            seg=make_notice(row,person,clock,date,fps,str(row.get('name',f'notification-{index:02}')))
            if row.get('image'):
                target_row=dict(row,kind='app',tap=None,keyboard=row.get('keyboard'))
                seg.target=build_screen(target_row,person,clock,date,manifest_path.parent,fps,index).image
        else:
            seg=build_screen(row,person,clock,date,manifest_path.parent,fps,index)
        timeline.append(seg)
    intro_cfg=data.get('intro',{})
    sms_cfg=data.get('sms_intro',person in ('vinayak','jaipal'))
    if sms_cfg is not False:
        first=next((i for i,s in enumerate(timeline) if isinstance(s,Screen)),None)
        if first is not None and timeline[first].kind=='app':
            target=timeline[first]
            sms_row={'kind':'native_sms','duration':4.8,'note':'Open the customer response page from the shop’s SMS.'}
            if isinstance(sms_cfg,dict):
                sms_row.update(sms_cfg)
            timeline.insert(first,build_screen(sms_row,person,target.clock,target.date,manifest_path.parent,fps,0))
    if intro_cfg is not False and not isinstance(timeline[0],Notice):
        row=dict(intro_cfg) if isinstance(intro_cfg,dict) else {}
        target=timeline[0]
        row.setdefault('note','Android home screen → notification → '+('Messages' if target.kind=='native_sms' else 'Paytm'))
        intro=make_notice(row,person,str(row.get('clock',target.clock)),str(row.get('date',target.date)),fps,'android-intro')
        intro.target=target.base_image if target.keyboard else target.image
        timeline.insert(0,intro)
    for index,seg in enumerate(timeline):
        if isinstance(seg,Notice) and seg.target is None:
            next_screen=next((s for s in timeline[index+1:] if isinstance(s,Screen)),None)
            if next_screen is None:
                raise ValueError(f'{seg.name}: notification needs a following screen or image target.')
            seg.target=next_screen.base_image if next_screen.keyboard else next_screen.image
    return data,person,timeline


def open_window(background,target,p,start):
    if p<=0:
        return background
    if p>=1:
        return target
    u=ease(p)
    end=(0,28,430,836)
    x,y,x1,y1=[round((a+(b-a)*u)*SCALE) for a,b in zip(start,end)]
    tile=ImageOps.fit(target.crop((0,STATUS,W,NAV)),(max(1,x1-x),max(1,y1-y)),
                      Image.Resampling.LANCZOS,centering=(.5,0))
    mask=Image.new('L',tile.size)
    ImageDraw.Draw(mask).rounded_rectangle((0,0,tile.width-1,tile.height-1),
        radius=round(58*(1-u)),fill=round(255*min(1,p*5)))
    im=background.copy()
    im.paste(tile,(x,y),mask)
    for box in ((0,0,W,STATUS),(0,NAV,W,H)):
        im.paste(Image.blend(background.crop(box),target.crop(box),u),(box[0],box[1]))
    return im


def scroll_bounds(seg,person):
    source_top,source_bottom=seg.scroll_region or (110,764 if person=='merchant' else 826)
    top=shell.map_app_point((0,source_top),seg.source_size,seg.source_crop,seg.browser)[1]
    bottom=shell.map_app_point((0,source_bottom),seg.source_size,seg.source_crop,seg.browser)[1]
    return round(top*SCALE),min(round(bottom*SCALE),NAV)


def detect_scroll(a,b,seg,person):
    """Animate only real overlapping capture rows; otherwise request a fade."""
    top,bottom=scroll_bounds(seg,person)
    height=bottom-top
    if height<=0:
        return None
    if seg.scroll_delta is not None:
        source_height=(seg.source_crop[3]-seg.source_crop[1]) if seg.source_crop else seg.source_size[1]
        app_height=shell.app_geometry(seg.browser)['content'][3]-shell.app_geometry(seg.browser)['content'][1]
        shift=round(seg.scroll_delta*app_height/source_height*SCALE)
    else:
        aa=np.asarray(a.crop((35,top,W-35,bottom)).resize((90,300)).convert('L')).astype(np.float32)
        bb=np.asarray(b.crop((35,top,W-35,bottom)).resize((90,300)).convert('L')).astype(np.float32)
        best=None
        for direction in (1,-1):
            for delta in range(8,235):
                overlap=300-delta
                left,right=(aa[delta:],bb[:overlap]) if direction>0 else (aa[:overlap],bb[delta:])
                if np.std(left)<8:
                    continue
                score=float(np.mean(np.abs(left-right)))+2*(1-overlap/300)
                if best is None or score<best[0]:
                    best=(score,direction*delta)
        if best is None or best[0]>=10:
            return None
        shift=round(best[1]*height/300)
    if abs(shift)<2 or abs(shift)>=height:
        return None
    strip=Image.new('RGB',(W,height+abs(shift)),'#f4f7fd')
    if shift>0:
        strip.paste(a.crop((0,top,W,bottom)),(0,0))
        strip.paste(b.crop((0,top,W,bottom)),(0,shift))
    else:
        strip.paste(b.crop((0,top,W,bottom)),(0,0))
        strip.paste(a.crop((0,top,W,bottom)),(0,-shift))
    return top,bottom,shift,strip


def transition_frame(a,b,p,kind,scroll=None):
    u=ease(p)
    if kind in ('cut','none'):
        return b if p>=1 else a
    if kind=='scroll' and scroll:
        top,bottom,shift,strip=scroll
        y=round(shift*u) if shift>0 else round(-shift*(1-u))
        im=a.copy()
        im.paste(strip.crop((0,y,W,y+bottom-top)),(0,top))
        return b if p>=1 else im
    if kind in ('fade','scroll'):
        return Image.blend(a,b,u)
    if kind=='modal':
        moved=a.copy()
        offset=round(28*(1-u))
        body=b.crop((0,STATUS,W,NAV-offset))
        moved.paste(body,(0,STATUS+offset))
        moved.paste(b.crop((0,NAV,W,H)),(0,NAV))
        return Image.blend(a,moved,u)
    im=a.copy()
    direction=-1 if kind=='back' else 1
    offset=round(W*(1-u))*direction
    im.paste(a.crop((0,STATUS,W,NAV)),(round(-W*.16*u)*direction,STATUS))
    im.paste(b.crop((0,STATUS,W,NAV)),(offset,STATUS))
    im.paste(b.crop((0,0,W,STATUS)),(0,0))
    im.paste(b.crop((0,NAV,W,H)),(0,NAV))
    return im


def plan_transition(seg,nxt,person,fps):
    if nxt is None:
        return {'kind':'none','duration':0.,'frames':0,'target':None,'scroll':None}
    if isinstance(nxt,Notice):
        target=shell.render_home(person,time=nxt.clock,date=nxt.date)
    else:
        # The keyboard starts its own short slide-in after navigation ends;
        # do not reveal it fully in the preceding transition and then reset it.
        target=nxt.base_image if nxt.keyboard and not seg.keyboard else nxt.image
    kind=seg.transition
    if kind=='auto':
        if isinstance(nxt,Notice):
            kind='fade'
        elif seg.kind=='native_sms':
            kind='open_sms'
        elif seg.keyboard or (isinstance(nxt,Screen) and nxt.keyboard):
            kind='fade'
        else:
            kind='navigate'
    if kind not in TRANSITIONS:
        raise ValueError(f'{seg.name}: unknown transition {kind!r}.')
    default=.6 if kind=='scroll' else (.55 if kind in ('open','open_sms') else .35)
    duration=seg.transition_duration if seg.transition_duration is not None else default
    if kind in ('cut','none'):
        duration=0
    frames=max(0,min(round(duration*fps),round(seg.duration*fps)-1))
    scroll=detect_scroll(seg.image,target,seg,person) if kind=='scroll' else None
    return {'kind':kind,'duration':frames/fps,'frames':frames,'target':target,'scroll':scroll,
            'scroll_fallback':kind=='scroll' and scroll is None}


def tap_timing(seg,plan,has_next):
    if seg.tap is None or (not has_next and seg.tap_at is None):
        return None
    at=seg.tap_at if seg.tap_at is not None else max(0,seg.duration-plan['duration']-seg.tap_duration)
    return at,min(seg.tap_duration,max(0,seg.duration-plan['duration']-at))


def wav_samples(path):
    with wave.open(str(path),'rb') as w:
        if w.getframerate()!=RATE or w.getnchannels()!=2 or w.getsampwidth()!=2:
            raise ValueError(f'Expected original 48k stereo PCM derivative: {path}')
        return np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').reshape(-1,2).astype(np.float32)/32768


def make_audio(events,duration,path):
    audio=np.zeros((math.ceil(duration*RATE),2),dtype=np.float32)
    assets={'notification':AUDIO_ROOT/'audio/aosp_default_pixiedust.wav',
            'tap':AUDIO_ROOT/'audio/aosp_touch_tick.wav'}
    sounds={key:wav_samples(value) for key,value in assets.items()}
    for event in events:
        if event['sound'] not in sounds:
            raise ValueError(f'Unsupported audio event {event["sound"]!r}; only original notification/tap sounds are used.')
        src=sounds[event['sound']]
        start=round(event['time']*RATE)
        if start<0:
            continue
        n=min(len(src),len(audio)-start)
        if n>0:
            audio[start:start+n]+=src[:n]*float(event.get('gain',1.))
    peak=float(np.max(np.abs(audio))) if len(audio) else 0.
    gain=min(1,.96/peak) if peak else 1.
    audio*=gain
    with wave.open(str(path),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(RATE)
        w.writeframes(np.round(np.clip(audio,-1,1)*32767).astype('<i2').tobytes())
    return {'peak_dbfs':round(20*math.log10(max(peak*gain,1e-12)),2),'mix_gain':gain,
            'events':events,'assets':{k:str(v) for k,v in assets.items()},
            'notification_tone':'AOSP Pixie Dust','touch_effect':'AOSP Effect_Tick_48k',
            'synthesized_audio':False}


def srt_time(seconds):
    ms=round(max(0,seconds)*1000)
    h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'


def make_contact(items,path):
    cols=4;cw=270;ch=575
    sheet=Image.new('RGB',(cols*cw,max(1,math.ceil(len(items)/cols))*ch),'#e9eff5')
    d=ImageDraw.Draw(sheet)
    font=ImageFont.truetype(str(BASE/'renderer-fonts/Inter-Regular.ttf'),13)
    for i,(label,im) in enumerate(items):
        x,y=i%cols*cw,i//cols*ch
        sheet.paste(im.resize((cw,540),Image.Resampling.LANCZOS),(x,y+30))
        d.text((x+8,y+6),label[:34],font=font,fill='#203048')
    sheet.save(path,quality=94)


def disable_subtitle_autoselection(path):
    """Keep selectable subtitles while clearing their MP4 track-enabled bit.

    FFmpeg 7.1's MOV muxer enables the only subtitle track even when its
    requested disposition is zero. The MP4 tkhd full-box flags control this;
    clearing bit 0 leaves all media, timestamps, offsets and track data intact.
    FFmpeg's reader maps that bit to AV_DISPOSITION_DEFAULT:
    https://ffmpeg.org/doxygen/trunk/mov_8c_source.html (mov_read_tkhd).
    """
    path=Path(path)
    data=bytearray(path.read_bytes())
    def boxes(start,end):
        pos=start
        while pos+8<=end:
            size=int.from_bytes(data[pos:pos+4],'big')
            kind=bytes(data[pos+4:pos+8]);header=8
            if size==1:
                if pos+16>end:
                    raise ValueError('Incomplete extended MP4 box.')
                size=int.from_bytes(data[pos+8:pos+16],'big');header=16
            elif size==0:
                size=end-pos
            if size<header or pos+size>end:
                raise ValueError(f'Invalid MP4 box {kind!r}.')
            yield kind,pos+header,pos+size
            pos+=size
    changed=[]
    for kind,start,end in boxes(0,len(data)):
        if kind!=b'moov':
            continue
        for kind,tstart,tend in boxes(start,end):
            if kind!=b'trak':
                continue
            children=list(boxes(tstart,tend))
            tkhd=next(((s,e) for k,s,e in children if k==b'tkhd'),None)
            mdia=next(((s,e) for k,s,e in children if k==b'mdia'),None)
            if not tkhd or not mdia:
                continue
            hdlr=next(((s,e) for k,s,e in boxes(*mdia) if k==b'hdlr'),None)
            handler=bytes(data[hdlr[0]+8:hdlr[0]+12]) if hdlr else b''
            if handler not in (b'sbtl',b'subt',b'text',b'clcp'):
                continue
            offset=tkhd[0]+1
            flags=int.from_bytes(data[offset:offset+3],'big')
            data[offset:offset+3]=(flags&~1).to_bytes(3,'big')
            changed.append({'handler':handler.decode('ascii'),'flags_before':flags,'flags_after':flags&~1})
    if not changed:
        raise ValueError('Expected a selectable subtitle track in the MP4.')
    path.write_bytes(data)
    return changed


def render(manifest_path,output,*,person_override=None,dry_run=False,max_seconds=None,
           fps=30,crf=19,preset='veryfast',threads=2,qa_dir=None):
    started=time.monotonic()
    data,person,timeline=build_timeline(manifest_path,person_override,fps)
    output=Path(output).resolve()
    qa_dir=Path(qa_dir or ROOT).resolve();qa_dir.mkdir(parents=True,exist_ok=True)
    total_frames=sum(round(s.duration*fps) for s in timeline)
    if max_seconds is not None:
        total_frames=min(total_frames,max(1,round(float(max_seconds)*fps)))
    total=total_frames/fps
    plans={i:plan_transition(seg,timeline[i+1] if i+1<len(timeline) else None,person,fps)
           for i,seg in enumerate(timeline) if isinstance(seg,Screen)}
    events=[];subtitles=[];cursor=0.;qa=[];segments=[]
    audio_cfg=data.get('audio',{}) if isinstance(data.get('audio',{}),dict) else {}
    for index,seg in enumerate(timeline):
        if isinstance(seg,Notice):
            events.extend([{'time':cursor+seg.notification_at,'sound':'notification','gain':float(audio_cfg.get('notification_gain',.9))},
                           {'time':cursor+seg.tap_at+.08,'sound':'tap','gain':float(audio_cfg.get('tap_gain',1.))}])
            qa.extend([(seg.name+' · home',shell.render_home(person,time=seg.clock,date=seg.date)),
                       (seg.name+' · notification',shell.render_notification(person,1,seg.spec,seg.clock,seg.date))])
            entry={'kind':'notification','name':seg.name,'notification':seg.spec,
                   'notification_at':seg.notification_at,'tap_at':seg.tap_at,'open_at':seg.open_at}
        else:
            qa.append((seg.name,seg.image))
            tap=tap_timing(seg,plans[index],index<len(timeline)-1)
            if tap and tap[1]>0:
                events.append({'time':cursor+tap[0]+min(.08,tap[1]/2),'sound':'tap','gain':float(audio_cfg.get('tap_gain',1.))})
            entry={'kind':seg.kind,'name':seg.name,'source':seg.source_path,'browser':seg.browser,
                   'tap_logical':seg.tap,'transition':plans[index]['kind'],
                   'transition_seconds':plans[index]['duration'],'keyboard':seg.keyboard}
            if plans[index].get('scroll_fallback'):
                entry['scroll_fallback']='fade: no reliable capture overlap'
        for event in seg.audio_events:
            events.append({'time':cursor+float(event.get('at',0)),'sound':event['sound'],
                           'gain':float(event.get('gain',1.))})
        end=min(total,cursor+seg.duration)
        if cursor<total and seg.subtitle:
            subtitles.append(f'{len(subtitles)+1}\n{srt_time(cursor)} --> {srt_time(max(cursor+.03,end-.05))}\n{seg.subtitle}\n')
        entry.update(start_seconds=cursor,duration_seconds=seg.duration,clock=seg.clock,date=seg.date,note=seg.note,comment=seg.comment)
        segments.append(entry)
        cursor+=seg.duration
    events=sorted((e for e in events if 0<=e['time']<total),key=lambda e:e['time'])
    qa_path=qa_dir/f'{person}-android-contact.jpg';make_contact(qa,qa_path)
    first=timeline[0]
    poster=qa_dir/f'{person}-android-poster.jpg'
    shell.render_home(person,time=first.clock,date=first.date).save(poster,quality=94)
    srt=qa_dir/f'{person}-captions.srt'
    srt.write_text('\n'.join(subtitles),encoding='utf-8')
    wav=qa_dir/f'{person}-system-audio.wav'
    audio_info=make_audio(events,total,wav)
    report={'person':person,'display_name':shell.DISPLAY_NAMES[person],'shop':shell.SHOP_NAME,
            'manifest':str(Path(manifest_path).resolve()),'output':str(output),'duration_seconds':total,
            'width':W,'height':H,'fps':fps,'audio':audio_info,'frames':total_frames,
            'captions':'Selectable English subtitle track; hidden by default' if subtitles else 'No subtitles requested',
            'contact_sheet':str(qa_path),'poster':str(poster),'segments':segments,
            'comments':data.get('comments',data.get('comment','')),'fictional_demo':True,'dry_run':dry_run}
    report_path=qa_dir/f'{person}-android-report.json'
    if dry_run:
        report['render_seconds']=round(time.monotonic()-started,2)
        report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2))
        return report
    output.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(prefix=f'.{person}-render-',dir=output.parent) as temp:
        silent=Path(temp)/'picture.mp4'
        cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24',
             '-video_size',f'{W}x{H}','-framerate',str(fps),'-i','pipe:0','-an','-c:v','libx264',
             '-preset',preset,'-crf',str(crf),'-threads',str(threads),'-pix_fmt','yuv420p',str(silent)]
        process=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=subprocess.PIPE)
        written=0
        try:
            for index,seg in enumerate(timeline):
                if written>=total_frames:
                    break
                frames=round(seg.duration*fps)
                if isinstance(seg,Notice):
                    home=shell.render_home(person,time=seg.clock,date=seg.date)
                    notice=shell.render_notification(person,1,seg.spec,seg.clock,seg.date)
                    home_bytes,notice_bytes=home.tobytes(),notice.tobytes()
                    geometry=shell.notification_geometry(seg.spec,person)
                    for f in range(frames):
                        if written>=total_frames:
                            break
                        t=f/fps
                        if t<seg.notification_at:
                            raw=home_bytes
                        elif t<seg.notification_at+.42:
                            raw=shell.render_notification(person,t-seg.notification_at,seg.spec,seg.clock,seg.date).tobytes()
                        elif t<seg.tap_at:
                            raw=notice_bytes
                        elif t<seg.open_at:
                            raw=shell.add_tap(notice,geometry['tap'],(t-seg.tap_at)/(seg.open_at-seg.tap_at)).tobytes()
                        else:
                            raw=open_window(notice,seg.target,(t-seg.open_at)/(seg.duration-seg.open_at),geometry['bounds']).tobytes()
                        process.stdin.write(raw);written+=1
                else:
                    plan=plans[index]
                    tf=plan['frames']
                    tap=tap_timing(seg,plan,index<len(timeline)-1)
                    prev=timeline[index-1] if index else None
                    keyboard_enters=bool(seg.keyboard and not (isinstance(prev,Screen) and prev.keyboard))
                    static=seg.image.tobytes()
                    for f in range(frames):
                        if written>=total_frames:
                            break
                        t=f/fps
                        if tf and f>=frames-tf:
                            p=(f-(frames-tf)+1)/tf
                            if plan['kind'] in ('open','open_sms'):
                                sms_bottom=shell._sms_layout(person)['bottom'] if seg.kind=='native_sms' else 457
                                frame=open_window(seg.image,plan['target'],p,(18,165,402,sms_bottom))
                            else:
                                frame=transition_frame(seg.image,plan['target'],p,plan['kind'],plan['scroll'])
                            raw=frame.tobytes()
                        elif tap and tap[1]>0 and tap[0]<=t<tap[0]+tap[1]:
                            frame=seg.image
                            if seg.keyboard:
                                frame=apply_keyboard(seg.base_image,seg.keyboard,person,local_time=t)
                            raw=shell.add_tap(frame,seg.tap,(t-tap[0])/tap[1]).tobytes()
                        elif keyboard_enters and t<.18:
                            raw=apply_keyboard(seg.base_image,seg.keyboard,person,progress=t/.18,local_time=t).tobytes()
                        elif isinstance(seg.keyboard,dict) and 'key_at' in seg.keyboard:
                            raw=apply_keyboard(seg.base_image,seg.keyboard,person,local_time=t).tobytes()
                        else:
                            raw=static
                        process.stdin.write(raw);written+=1
                print(json.dumps({'person':person,'segment':index+1,'of':len(timeline),'name':seg.name}),flush=True)
            process.stdin.close()
            err=process.stderr.read().decode(errors='replace')
            if process.wait():
                raise RuntimeError(err)
        except BaseException:
            if process.poll() is None:
                process.kill()
            raise
        attribution=(AUDIO_ROOT/'AUDIO_ATTRIBUTION.txt').read_text()+'\n\n'+(AUDIO_ROOT/'LICENSE-AOSP-APACHE-2.0.txt').read_text()
        comments='Fictional concept demo. Simulated Android UI, messages and payments.\n'+str(report['comments'])+'\n\n'+attribution
        mux=['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(silent),'-i',str(wav)]
        if subtitles:
            mux+=['-i',str(srt)]
        mux+=['-map','0:v:0','-map','1:a:0']
        if subtitles:
            mux+=['-map','2:0','-c:s','mov_text','-metadata:s:s:0','language=eng','-disposition:s:0','0']
        mux+=['-c:v','copy','-c:a','aac','-b:a','192k',
              '-metadata','title='+str(data.get('title',shell.DISPLAY_NAMES[person]+' · Android walkthrough')),
              '-metadata','comment='+comments,
              '-metadata','copyright=Android audio: Android Open Source Project, Apache License 2.0. See embedded comment.',
              '-t',str(total),'-movflags','+faststart',str(output)]
        subprocess.run(mux,check=True)
    if subtitles:
        report['subtitle_track_flags']=disable_subtitle_autoselection(output)
    probe=subprocess.run(['ffprobe','-v','error','-show_entries',
        'stream=codec_name,codec_type,width,height,r_frame_rate,sample_rate,channels:stream_disposition=default:format=duration,size',
        '-of','json',str(output)],capture_output=True,text=True,check=True)
    report['probe']=json.loads(probe.stdout)
    if any(s.get('disposition',{}).get('default') for s in report['probe']['streams'] if s.get('codec_type')=='subtitle'):
        raise RuntimeError('Subtitle track is still selected by default; refusing to mark the render complete.')
    report['frames']=written
    report['render_seconds']=round(time.monotonic()-started,2)
    report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2))
    return report


def main():
    parser=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--manifest',type=Path)
    parser.add_argument('--person',choices=PERSONS)
    parser.add_argument('--output',type=Path)
    parser.add_argument('--dry-run',action='store_true')
    parser.add_argument('--max-seconds',type=float)
    parser.add_argument('--fps',type=int,default=30,choices=[24,25,30,60])
    parser.add_argument('--crf',type=int,default=19)
    parser.add_argument('--preset',default='veryfast')
    parser.add_argument('--threads',type=int,default=2)
    parser.add_argument('--qa-dir',type=Path)
    args=parser.parse_args()
    if not args.manifest and not args.person:
        parser.error('Supply --manifest or --person.')
    manifest=args.manifest or ROOT/'manifests'/f'{args.person}.json'
    data=json.loads(manifest.read_text())
    person=args.person or data.get('person')
    output=args.output or ROOT/f'Vasooli-Bhai-{person}.mp4'
    result=render(manifest,output,person_override=args.person,dry_run=args.dry_run,
                  max_seconds=args.max_seconds,fps=args.fps,crf=args.crf,preset=args.preset,
                  threads=args.threads,qa_dir=args.qa_dir)
    print(json.dumps({k:v for k,v in result.items() if k not in ('segments','audio')},ensure_ascii=False,indent=2))


if __name__=='__main__':
    main()
