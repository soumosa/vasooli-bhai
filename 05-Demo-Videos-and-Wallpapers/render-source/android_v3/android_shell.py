#!/usr/bin/env python3
"""Deterministic Android-inspired system UI for the Vasooli Bhai concept films.

All public render functions return a full-screen RGB PIL Image. There is no
device bezel, external title, or editorial caption. The default output is
1080 x 2160; all touch points are expressed in the logical 430 x 860 space.

Public API:
  render_home(person, time='17:30', date='Mon, 30 Nov', size=SIZE)
  render_notification(person, elapsed, spec=None, time='17:30', ...)
  render_shade(person, spec=None, time='17:30', ...)
  composite_app(screenshot, person='merchant', time='17:30', ...)
  composite_custom_tab(screenshot, person='vinayak', time='17:30', ...)
  map_app_point(point, source_size=(430,850), ..., browser=False)
  app_geometry(browser=False)               # content/status/navigation bounds
  custom_tab_geometry()                     # toolbar bounds and controls
  render_open_transition(person, screenshot, progress, spec=None, ...)
  render_sms_thread(person, spec=None, time='17:30', date='Mon, 30 Nov', ...)
  add_tap(image, point, progress, color=None)  # point: logical coordinates
  notification_geometry(spec=None, person='merchant')
  sms_link_point(person='vinayak')            # logical tap target
  sms_body(person)                           # exact shared Hinglish copy
  sms_url(person)                            # opaque simulated response link
  wallpaper_path(person)                     # local photographic source

"person" is merchant, yn, vinayak, or jaipal. Notification spec can be a
NotificationSpec or a dictionary with its field names. Home wallpapers are
separate photographs supplied in wallpapers/{person}.png, with code-drawn
geometric placeholders only until those assets arrive. The SMS page and links
explicitly say they are a demo.

Existing source app screenshots are 430 x 850. composite_app removes their
28 px status bar and 24 px bottom home indicator, then places the remaining
app between the new 28 px Android status bar and 24 px navigation bar. Use
source_crop=None to keep a source that already has no system chrome, or pass
an explicit four-value crop. Geometry is resized only at final output.

SMS response pages can use composite_custom_tab(), which inserts a 54 px
Chrome-style toolbar after the 28 px Android status bar. No app content is
cropped: its source crop is fitted into logical y=82..836. Use
map_app_point(point,browser=True) to apply the same transformation to taps.
Pass browser=True to render_open_transition() for that destination.

The initial clock/date are 17:30 and Mon, 30 Nov. The follow-up clock/date are
18:00 and Fri, 4 Dec. Calendar icon labels are derived from the supplied date,
and the Clock icon hands use the supplied time. Photographic backgrounds are
cached by path/mtime; replacing a wallpaper does not require reimporting.

Run this file directly to write android-preview.jpg and four full-size PNGs.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, fields
from functools import lru_cache
from pathlib import Path
from typing import Mapping

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

SIZE = (1080, 2160)
LOGICAL_SIZE = (430, 860)
STATUS_HEIGHT = 28
NAV_HEIGHT = 24
SOURCE_CROP = (0, 28, 430, 826)
ROOT = Path(__file__).resolve().parent
FONT_ROOT = ROOT.parent / 'renderer-fonts'
PAYTM_MARK = ROOT / 'paytm-business-mark.png'
WALLPAPER_ROOT = ROOT / 'wallpapers'
SHOP_NAME = 'Sourabh ke Swadisht Soumose'
DISPLAY_NAMES = {'merchant':'Sourabh','yn':'Y N','vinayak':'Vinayak K','jaipal':'Jaipal'}
INITIAL_TIME = '17:30'
INITIAL_DATE = 'Mon, 30 Nov'
FOLLOWUP_TIME = '18:00'
FOLLOWUP_DATE = 'Fri, 4 Dec'
CUSTOM_TAB_HEIGHT = 54
SCALE = SIZE[0] / LOGICAL_SIZE[0]

PAYTM_NAVY = '#002970'
PAYTM_CYAN = '#00baf2'
INK = '#20242b'
MUTED = '#626b77'

PALETTES = {
    'merchant': ('#183743', '#315d6b', '#86acac'),
    'yn': ('#172a4b', '#3b547e', '#8091b1'),
    'vinayak': ('#352c49', '#695775', '#bda3b4'),
    'jaipal': ('#263e35', '#516c57', '#a2ae8d'),
}


@dataclass(frozen=True)
class NotificationSpec:
    app_name: str = 'Paytm'
    app_key: str = 'paytm'
    title: str = 'Sourabh ke Swadisht Soumose'
    body: str = 'You have an account update. Tap to view and respond.'
    when: str = 'now'
    action: str = 'Open'


def default_notification(person='merchant'):
    person = _person(person)
    if person == 'merchant':
        return NotificationSpec('Paytm for Business', 'business',
            'Your khata is ready',
            'Open Vasooli Bhai to review your customer tabs.')
    if person in ('vinayak', 'jaipal'):
        return NotificationSpec('Messages', 'messages')
    return NotificationSpec()


def _person(person):
    person = str(person).lower().strip()
    aliases={'sourabh':'merchant','y n':'yn','y_n':'yn','vinayak k':'vinayak'}
    person=aliases.get(person,person)
    if person not in PALETTES:
        raise ValueError(f'Unknown phone owner {person!r}; use merchant, yn, vinayak, or jaipal.')
    return person


def _spec(spec, person='merchant'):
    if spec is None:
        return default_notification(person)
    if isinstance(spec, NotificationSpec):
        return spec
    names = {f.name for f in fields(NotificationSpec)}
    values = {f.name: getattr(default_notification(person), f.name)
              for f in fields(NotificationSpec)}
    values.update({k: v for k, v in dict(spec).items() if k in names})
    return NotificationSpec(**values)


def _px(v):
    return int(round(v * SCALE))


def _box(values):
    return tuple(_px(v) for v in values)


def _rgb(color):
    if isinstance(color, tuple):
        return color
    color = color.lstrip('#')
    return tuple(int(color[i:i+2], 16) for i in (0, 2, 4))


@lru_cache(maxsize=100)
def _font(size, bold=False):
    path = FONT_ROOT / ('Inter-SemiBold.ttf' if bold else 'Inter-Regular.ttf')
    if not path.exists():
        path = Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
                    if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
    return ImageFont.truetype(str(path), _px(size))


@lru_cache(maxsize=20)
def _devanagari_font(size):
    return ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf',
                             _px(size), layout_engine=ImageFont.Layout.RAQM)


@lru_cache(maxsize=2)
def _paytm_mark(key):
    """The project's actual SVG, rendered by Inkscape into the adjacent PNG."""
    logo = Image.open(PAYTM_MARK).convert('RGBA')
    if key == 'paytm':
        logo = logo.crop((0,0,logo.width,round(logo.height*22/45)))
    bbox = logo.getbbox()
    return logo.crop(bbox) if bbox else logo


def _text(draw, xy, text, size=13, fill=INK, bold=False, anchor='la', **kwargs):
    draw.text((_px(xy[0]), _px(xy[1])), str(text), font=_font(size, bold),
              fill=fill, anchor=anchor, **kwargs)


def _round(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(_box(box), radius=_px(radius), fill=fill,
                           outline=outline, width=max(1, _px(width)))


def _line(draw, xy, fill, width=1):
    draw.line([(_px(x), _px(y)) for x, y in xy], fill=fill,
              width=max(1, _px(width)), joint='curve')


def _ellipse(draw, box, fill, outline=None, width=1):
    draw.ellipse(_box(box), fill=fill, outline=outline, width=max(1, _px(width)))


def _finish(image, size):
    image = image.convert('RGB')
    return image if tuple(size) == SIZE else image.resize(tuple(size), Image.Resampling.LANCZOS)


def _wrap(draw, text, font_size, max_width, max_lines=3, bold=False):
    words = str(text).split()
    lines, current = [], ''
    for word in words:
        candidate = f'{current} {word}'.strip()
        if current and draw.textlength(candidate, font=_font(font_size, bold)) > _px(max_width):
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        last = lines[-1]
        while draw.textlength(last+'…', font=_font(font_size, bold)) > _px(max_width):
            last = last[:-1]
        lines[-1] = last.rstrip()+'…'
    return lines


def wallpaper_path(person):
    """Return the local photographic wallpaper, if supplied by the root task."""
    person=_person(person)
    for suffix in ('.png','.jpg','.jpeg','.webp'):
        path=WALLPAPER_ROOT/(person+suffix)
        if path.exists():
            return path
    return None


def _wallpaper_revision(person):
    path=wallpaper_path(person)
    return (str(path),path.stat().st_mtime_ns,path.stat().st_size) if path else ('',0,0)


def _wallpaper(person):
    return _wallpaper_cached(_person(person),_wallpaper_revision(person))


@lru_cache(maxsize=8)
def _wallpaper_cached(person,revision):
    """Fit supplied photos, with dark edge scrims for legible Android overlays.

    The geometric placeholder is only a fallback while the four separately
    generated photographic files are arriving. Cache keys include file mtime.
    """
    if revision[0]:
        image=ImageOps.fit(Image.open(revision[0]).convert('RGB'),SIZE,
                           Image.Resampling.LANCZOS,centering=(.5,.48)).convert('RGBA')
        scrim=Image.new('RGBA',SIZE,(0,0,0,0))
        d=ImageDraw.Draw(scrim)
        for y in range(SIZE[1]):
            logical_y=y/SCALE
            top=max(0,1-logical_y/320)*90
            bottom=max(0,(logical_y-390)/470)*105
            alpha=round(12+max(top,bottom))
            d.line((0,y,SIZE[0],y),fill=(3,10,17,alpha))
        return Image.alpha_composite(image,scrim).convert('RGB')
    palette = PALETTES[_person(person)]
    c0, c1, c2 = [_rgb(c) for c in palette]
    image = Image.new('RGB', SIZE)
    draw = ImageDraw.Draw(image)
    for y in range(SIZE[1]):
        t = y / (SIZE[1]-1)
        # The low-contrast lower half keeps launcher labels readable.
        u = 0.5 - 0.5 * math.cos(t * math.pi)
        color = tuple(round(a*(1-u)+b*u) for a, b in zip(c0, c1))
        draw.line((0, y, SIZE[0], y), fill=color)
    layer = Image.new('RGBA', SIZE, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    _ellipse(d, (-195, 130, 455, 780), c2+(48,))
    _ellipse(d, (-125, 170, 435, 730), c2+(18,))
    _ellipse(d, (-63, 204, 405, 688), c0+(94,))
    _ellipse(d, (153, -105, 715, 548), c2+(31,))
    _ellipse(d, (229, -76, 698, 481), c0+(85,))
    _ellipse(d, (-130, 662, 780, 1536), c0+(58,))
    image = Image.alpha_composite(image.convert('RGBA'), layer)
    # Very fine texture avoids banding while remaining deterministic.
    return image.convert('RGB')


def _status(image, time='17:30', dark=False, background=None):
    d = ImageDraw.Draw(image)
    fg = '#20242b' if dark else '#ffffff'
    if background:
        d.rectangle(_box((0, 0, 430, 28)), fill=background)
    _text(d, (18, 13.5), time, 12, fg, True, 'lm')
    # Android-style mobile reception, Wi-Fi, and vertical battery.
    for i in range(4):
        h = 3 + 2.8*i
        d.rectangle(_box((365+3.6*i, 20-h, 367.3+3.6*i, 20)), fill=fg)
    for r in (5, 8, 11):
        d.arc(_box((389-r, 19-r, 389+r, 19+r)), 222, 318, fill=fg, width=_px(1.5))
    _ellipse(d, (387.7, 18, 390.3, 20.6), fg)
    _round(d, (405, 8, 414, 21), 1.2, None, fg, 1)
    d.rectangle(_box((408, 6, 411, 8)), fill=fg)
    d.rectangle(_box((407, 10.5, 412, 19)), fill=fg)


def _nav(image, dark=False, background=None):
    d = ImageDraw.Draw(image)
    fg = '#41464e' if dark else '#ffffff'
    if background:
        d.rectangle(_box((0, 836, 430, 860)), fill=background)
    cy = 848
    d.polygon([(_px(116), _px(cy-5)), (_px(106), _px(cy)),
               (_px(116), _px(cy+5))], fill=fg)
    _ellipse(d, (210, cy-5, 220, cy+5), None, fg, 1.6)
    _round(d, (314, cy-4.5, 323, cy+4.5), 1.1, fg)


def _phone_glyph(draw, cx, cy, color='white', scale=1):
    pts = [(cx-10*scale,cy-12*scale), (cx-12*scale,cy-7*scale),
           (cx-7*scale,cy+2*scale), (cx+2*scale,cy+9*scale),
           (cx+8*scale,cy+11*scale), (cx+12*scale,cy+7*scale)]
    _line(draw, pts, color, 4.6*scale)
    _line(draw, [(cx-10*scale,cy-12*scale),(cx-6*scale,cy-6*scale)], color, 5*scale)
    _line(draw, [(cx+12*scale,cy+7*scale),(cx+6*scale,cy+3*scale)], color, 5*scale)


def calendar_date(date=INITIAL_DATE):
    """Calendar icon labels from the same date used by the launcher."""
    match=re.search(r'(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)',str(date),re.I)
    if not match:
        raise ValueError(f'Use a readable launcher date such as {INITIAL_DATE!r}.')
    return match.group(2).upper(),str(int(match.group(1)))


def _icon(image, key, center, radius=27, date=INITIAL_DATE, time=INITIAL_TIME):
    """Code-drawn familiar launcher glyphs, rendered without asset downloads."""
    d = ImageDraw.Draw(image)
    cx, cy = center
    r = radius
    s = r/27
    def b(a, b, c, e):
        return (cx+a*s, cy+b*s, cx+c*s, cy+e*s)
    backgrounds = {'paytm':'#ffffff','business':'#ffffff','messages':'#1a73e8',
        'whatsapp':'#25b75c','phone':'#2d9e63','photos':'#fffdf9',
        'calendar':'#ffffff','calculator':'#d3e3fd','files':'#f8faff',
        'settings':'#dee3eb','youtube':'#ffffff','chrome':'#ffffff','camera':'#f2f4f7',
        'clock':'#e3ecfb','timer':'#e2eadb','training':'#e0e4e4','notes':'#fff3be',
        'music':'#f0deed','maps':'#ffffff','work':'#dfe9f5'}
    _ellipse(d, (cx-r,cy-r,cx+r,cy+r), backgrounds.get(key, '#e4e8ef'))
    if key in ('paytm','business'):
        logo = _paytm_mark(key)
        width = _px(38*s)
        height = round(width*logo.height/logo.width)
        logo = logo.resize((width,height),Image.Resampling.LANCZOS)
        image.paste(logo,(_px(cx)-width//2,_px(cy)-height//2),logo)
    elif key == 'messages':
        _round(d,b(-15,-12,15,10),6*s,'white')
        d.polygon([(_px(cx-12*s),_px(cy+5*s)),(_px(cx-12*s),_px(cy+15*s)),
                   (_px(cx-3*s),_px(cy+8*s))],fill='white')
        for yy, xx in [(-4,9),(3,5)]:
            _line(d,[(cx-8*s,cy+yy*s),(cx+xx*s,cy+yy*s)],'#1a73e8',1.8*s)
    elif key == 'whatsapp':
        _ellipse(d,b(-16,-17,16,15),None,'white',2*s)
        d.polygon([(_px(cx-13*s),_px(cy+8*s)),(_px(cx-17*s),_px(cy+18*s)),
                   (_px(cx-6*s),_px(cy+13*s))],fill='white')
        _phone_glyph(d,cx,cy-1*s,scale=.7*s)
    elif key == 'phone':
        _phone_glyph(d,cx,cy,scale=1.1*s)
    elif key == 'photos':
        for box, color, angles in [((-16,-16,4,4),'#ea4335',(180,360)),
             ((-4,-16,16,4),'#4285f4',(270,450)),
             ((-4,-4,16,16),'#34a853',(0,180)),
             ((-16,-4,4,16),'#fbbc05',(90,270))]:
            d.pieslice(_box(b(*box)),*angles,fill=color)
    elif key == 'calendar':
        month,day=calendar_date(date)
        _round(d,b(-16,-17,16,17),3*s,'#ffffff','#d8dfe8',.7*s)
        _round(d,b(-16,-17,16,-6),2*s,'#4285f4')
        _text(d,(cx,cy-11*s),month,5.2*s,'white',True,'mm')
        _text(d,(cx,cy+5*s),day,16*s,'#325da8',True,'mm')
    elif key == 'calculator':
        _round(d,b(-14,-18,14,18),4*s,'#33599d')
        _round(d,b(-10,-14,10,-6),1.5*s,'#e1ecff')
        for xx in (-7,6):
            for yy in (1,11):
                _ellipse(d,b(xx-3,yy-3,xx+3,yy+3),'#d3e3fd')
    elif key == 'files':
        _round(d,b(-17,-10,4,15),3*s,'#f6c44d')
        _round(d,b(-17,-6,18,16),3*s,'#4285f4')
        _line(d,[(cx-13*s,cy-1*s),(cx+13*s,cy-1*s)],'#7da6ef',1.4*s)
    elif key == 'settings':
        pts=[]
        for i in range(32):
            a=2*math.pi*i/32
            rr=(17 if i%4 in (0,1) else 14)*s
            pts.append((_px(cx+rr*math.cos(a)),_px(cy+rr*math.sin(a))))
        d.polygon(pts,fill='#677589')
        _ellipse(d,b(-7,-7,7,7),'#dee3eb')
    elif key == 'youtube':
        _round(d,b(-18,-13,18,13),7*s,'#ef3333')
        d.polygon([(_px(cx-4*s),_px(cy-7*s)),(_px(cx-4*s),_px(cy+7*s)),
                   (_px(cx+8*s),_px(cy))],fill='white')
    elif key == 'chrome':
        for start,end,color in [(270,390,'#ea4335'),(30,150,'#34a853'),(150,270,'#fbbc05')]:
            d.pieslice(_box(b(-24,-24,24,24)),start,end,fill=color)
        _ellipse(d,b(-12,-12,12,12),'#ffffff')
        _ellipse(d,b(-9.5,-9.5,9.5,9.5),'#4285f4')
    elif key == 'camera':
        _round(d,b(-18,-12,18,13),5*s,'#414955')
        _round(d,b(-9,-17,7,-8),3*s,'#414955')
        _ellipse(d,b(-9,-9,9,9),'#a7c3e5')
        _ellipse(d,b(-5,-5,5,5),'#355782')
        _ellipse(d,b(12,-7,15,-4),'#e8eef5')
    elif key in ('clock','timer'):
        color='#355b95' if key=='clock' else '#45684b'
        _ellipse(d,b(-17,-17,17,17),None,color,2.8*s)
        if key=='clock':
            hour,minute=[int(x) for x in str(time).split(':')]
            a=((hour%12)+minute/60)/12*2*math.pi-math.pi/2
            ma=minute/60*2*math.pi-math.pi/2
            _line(d,[(cx,cy),(cx+9*s*math.cos(a),cy+9*s*math.sin(a))],color,2.5*s)
            _line(d,[(cx,cy),(cx+13*s*math.cos(ma),cy+13*s*math.sin(ma))],color,1.8*s)
        else:
            _round(d,b(-5,-22,5,-18),1.3*s,color)
            _line(d,[(cx,cy),(cx,cy-9*s)],color,2.5*s)
        _ellipse(d,b(-2,-2,2,2),color)
    elif key=='notes':
        _round(d,b(-13,-17,13,17),2*s,'#f5bd35')
        for yy in (-8,0,8):
            _line(d,[(cx-8*s,cy+yy*s),(cx+8*s,cy+yy*s)],'#805b14',1.5*s)
    elif key=='music':
        _line(d,[(cx-5*s,cy+9*s),(cx-5*s,cy-12*s),(cx+12*s,cy-16*s),(cx+12*s,cy+5*s)],'#8c4787',3*s)
        _ellipse(d,b(-14,4,-3,14),'#8c4787')
        _ellipse(d,b(3,1,14,11),'#8c4787')
    elif key=='maps':
        d.polygon([(_px(cx-15*s),_px(cy-13*s)),(_px(cx-3*s),_px(cy-17*s)),
                   (_px(cx+15*s),_px(cy-12*s)),(_px(cx+15*s),_px(cy+15*s)),
                   (_px(cx-2*s),_px(cy+11*s)),(_px(cx-15*s),_px(cy+15*s))],fill='#dbe9d1')
        _line(d,[(cx-14*s,cy+9*s),(cx+14*s,cy-9*s)],'white',4*s)
        _ellipse(d,b(-7,-13,9,3),'#e05047')
        d.polygon([(_px(cx-6*s),_px(cy-3*s)),(_px(cx+1*s),_px(cy+12*s)),
                   (_px(cx+8*s),_px(cy-3*s))],fill='#e05047')
        _ellipse(d,b(-2,-8,4,-2),'white')
    elif key=='work':
        _round(d,b(-17,-10,17,15),4*s,'#476b9c')
        _round(d,b(-7,-17,7,-7),2*s,None,'#476b9c',2.5*s)
        _line(d,[(cx-17*s,cy+1*s),(cx+17*s,cy+1*s)],'#a6c0e3',1.2*s)
        _round(d,b(-3,-2,3,5),1*s,'#dfe9f5')
    elif key=='training':
        _line(d,[(cx-15*s,cy),(cx+15*s,cy)],'#364d4b',4*s)
        for xx,yy in [(-17,8),(-11,13),(11,13),(17,8)]:
            _round(d,b(xx-2,-yy,xx+2,yy),1.5*s,'#364d4b')


def _google_g(d, cx, cy, radius=10):
    box=_box((cx-radius,cy-radius,cx+radius,cy+radius))
    for a,b,c in [(35,135,'#34a853'),(135,205,'#fbbc05'),(205,285,'#ea4335'),(285,335,'#4285f4')]:
        d.arc(box,a,b,fill=c,width=_px(3.6))
    _line(d,[(cx+1,cy),(cx+radius,cy),(cx+radius,cy+6)],'#4285f4',3.6)


def _persona_widget(image,person,date):
    """Small ordinary launcher widgets tailored to each fictional phone owner."""
    d=ImageDraw.Draw(image)
    palettes={'merchant':('#edf4e9','#314d3c'),'yn':('#e8f0fb','#314b6b'),
              'vinayak':('#e8edf7','#354765'),'jaipal':('#e5ebde','#3a503a')}
    bg,fg=palettes[person]
    _round(d,(24,274,406,365),24,bg)
    if person=='merchant':
        _text(d,(43,290),'Shop list',12,fg,True)
        for x,label in [(43,'Stock'),(145,'Prep'),(240,'Orders')]:
            _round(d,(x,326,x+13,339),3,None,fg,1)
            _text(d,(x+22,326),label,12.5,fg)
    elif person=='yn':
        _text(d,(43,290),'My tasks',12,fg,True)
        _round(d,(43,326,56,339),3,None,fg,1)
        _text(d,(65,325),'Local errands',13,fg)
        _text(d,(373,325),'+',21,fg,False,'ra')
    elif person=='vinayak':
        _text(d,(43,290),'Work calendar',12,fg,True)
        _text(d,(43,324),'Shift notes · call follow-ups',13,fg)
        _,day=calendar_date(date)
        _round(d,(343,290,388,346),12,'#c8d7ef')
        _text(d,(365.5,319),day,24,fg,True,'mm')
    else:
        _text(d,(43,290),'Workout timer',12,fg,True)
        _text(d,(43,314),'00:45',31,fg)
        _ellipse(d,(340,294,389,343),'#49644a')
        d.polygon([(_px(360),_px(307)),(_px(360),_px(330)),(_px(376),_px(318.5))],fill='#edf3e7')


PERSONA_APPS={
    'merchant': [[('business','Paytm Business'),('whatsapp','WhatsApp'),('calculator','Calculator'),('camera','Camera')],
                 [('calendar','Calendar'),('notes','Notes'),('files','Files'),('maps','Maps')]],
    'yn': [[('paytm','Paytm'),('whatsapp','WhatsApp'),('maps','Maps'),('youtube','YouTube')],
           [('calendar','Calendar'),('notes','Notes'),('calculator','Calculator'),('music','Music')]],
    'vinayak': [[('paytm','Paytm'),('whatsapp','WhatsApp'),('calendar','Calendar'),('clock','Clock')],
                [('work','Work'),('files','Files'),('notes','Notes'),('music','Music')]],
    'jaipal': [[('paytm','Paytm'),('timer','Timer'),('calendar','Calendar'),('training','Training')],
               [('whatsapp','WhatsApp'),('music','Music'),('camera','Camera'),('photos','Photos')]],
}


@lru_cache(maxsize=16)
def _home_cached(person, time, date, revision):
    image=_wallpaper(person).copy()
    d=ImageDraw.Draw(image)
    _status(image,time)
    _text(d,(28,80),date,15,'#f1f4f5',True)
    _text(d,(25,119),time,77,'#f1f4f5',False)
    _persona_widget(image,person,date)
    for row,cy in zip(PERSONA_APPS[person],(457,561)):
        for (key,label),cx in zip(row,(59,163,267,371)):
            _icon(image,key,(cx,cy),date=date,time=time)
            _text(d,(cx,cy+37),label,11.3,'#ffffff',False,'mt',stroke_width=_px(.45),stroke_fill='#243139')
    fourth={'merchant':'photos','yn':'camera','vinayak':'camera','jaipal':'settings'}[person]
    for key,cx in zip(('phone','messages','chrome',fourth),(59,163,267,371)):
        _icon(image,key,(cx,706),date=date,time=time)
    _round(d,(22,763,408,813),26,'#f5f7f7')
    _google_g(d,49,788,9)
    _text(d,(77,788),'Search',13.5,'#626b72',False,'lm')
    # Microphone and lens-style glyphs in the Android search dock.
    _round(d,(340,779,346,790),3,'#5a6470')
    d.arc(_box((336,781,350,795)),0,180,fill='#5a6470',width=_px(1.6))
    _line(d,[(343,794),(343,798)],'#5a6470',1.7)
    _line(d,[(339,798),(347,798)],'#5a6470',1.7)
    _round(d,(372,779,389,796),4,None,'#5a6470',1.7)
    _ellipse(d,(377,784,384,791),None,'#5a6470',1.5)
    _ellipse(d,(387,793,390,796),'#5a6470')
    _nav(image)
    return image


def render_home(person='merchant', time='17:30', date='Mon, 30 Nov', size=SIZE):
    person=_person(person)
    return _finish(_home_cached(person,str(time),str(date),_wallpaper_revision(person)).copy(),size)


def _notification_layout(spec):
    d=ImageDraw.Draw(Image.new('RGB',(1,1)))
    # Keep the exact four-word shop name intact, in a deliberate two-line
    # hierarchy. Other titles wrap by measured width without truncation.
    title_lines=(['Sourabh ke Swadisht','Soumose'] if spec.title==SHOP_NAME else
                 _wrap(d,spec.title,15,370,3,True))
    body_lines=_wrap(d,spec.body,13,370,4)
    body_y=48+20*len(title_lines)+5
    action_y=body_y+18*len(body_lines)+15
    height=action_y+33 if spec.action else action_y+4
    return {'title_lines':title_lines,'body_lines':body_lines,'body_y':body_y,
            'action_y':action_y,'height':height}


def notification_geometry(spec=None,person='merchant'):
    """Card bounds and tap target, in 430 x 860 coordinates."""
    layout=_notification_layout(_spec(spec,person))
    return {'bounds':(9,42,421,42+layout['height']),
            'tap':(215,42+layout['body_y']+8),'action':(45,42+layout['action_y']+9)}


def _notification_card(spec, top=42, alpha=255):
    layout=_notification_layout(spec)
    height=layout['height']
    card=Image.new('RGBA',SIZE,(0,0,0,0))
    shadow=Image.new('RGBA',SIZE,(0,0,0,0))
    ds=ImageDraw.Draw(shadow)
    _round(ds,(9,top+3,421,top+height+3),24,(0,0,0,75))
    card=Image.alpha_composite(card,shadow.filter(ImageFilter.GaussianBlur(_px(5))))
    d=ImageDraw.Draw(card)
    _round(d,(9,top,421,top+height),23,'#f3f5f8')
    _icon(card,spec.app_key,(31,top+25),10.5)
    d=ImageDraw.Draw(card)
    _text(d,(49,top+25),spec.app_name,11.5,'#535c68',True,'lm')
    namew=d.textlength(spec.app_name,font=_font(11.5,True))/SCALE
    _text(d,(55+namew,top+25),'· '+spec.when,10.5,'#737c88',False,'lm')
    _line(d,[(393,top+22),(397,top+26),(401,top+22)],'#68717b',1.4)
    for i,line in enumerate(layout['title_lines']):
        _text(d,(24,top+48+i*20),line,15,INK,True)
    for i,line in enumerate(layout['body_lines']):
        _text(d,(24,top+layout['body_y']+i*18),line,13,'#414951')
    if spec.action:
        _text(d,(26,top+layout['action_y']),spec.action,12.5,'#2860ac',True)
    if alpha < 255:
        card.putalpha(card.getchannel('A').point(lambda a:round(a*alpha/255)))
    return card


def render_notification(person='merchant', elapsed=1., spec=None,
                        time='17:30', date='Mon, 30 Nov', size=SIZE):
    """Notification enters from the top over 0.42 seconds, then holds."""
    person=_person(person)
    spec=_spec(spec,person)
    height=_notification_layout(spec)['height']
    p=min(1,max(0,float(elapsed)/.42))
    eased=1-(1-p)**3
    top=-(height+20)+(height+62)*eased
    image=_home_cached(person,str(time),str(date),_wallpaper_revision(person)).convert('RGBA')
    image=Image.alpha_composite(image,_notification_card(spec,top,round(255*min(1,p*4))))
    # System bar remains above an entering heads-up card.
    _status(image,time)
    return _finish(image,size)


def render_shade(person='merchant', spec=None, time='17:30',
                 date='Mon, 30 Nov', size=SIZE):
    """Expanded Android-inspired notification shade with inert system controls."""
    person=_person(person)
    image=_wallpaper(person).filter(ImageFilter.GaussianBlur(_px(20))).convert('RGBA')
    image=Image.alpha_composite(image,Image.new('RGBA',SIZE,(13,24,33,215)))
    d=ImageDraw.Draw(image)
    _status(image,time)
    _text(d,(24,63),date,14,'#e8edf1',False)
    # Quick setting tiles are part of the noninteractive operating-system shell.
    for box,title,sub,on in [((20,104,210,172),'Internet','Wi-Fi',True),
        ((220,104,410,172),'Bluetooth','Off',False),
        ((20,183,210,251),'Do Not Disturb','Off',False),
        ((220,183,410,251),'Torch','Off',False)]:
        _round(d,box,27,'#c2ddf2' if on else '#344653')
        x,y=box[0],box[1]
        _ellipse(d,(x+19,y+24,x+35,y+40),None,'#1d3547' if on else '#e0e7ed',2)
        _text(d,(x+48,y+17),title,12.2,'#183346' if on else '#f0f3f6',True)
        _text(d,(x+48,y+36),sub,11,'#445f72' if on else '#c4cfd7')
    _round(d,(20,270,410,307),20,'#344653')
    _round(d,(20,270,289,307),20,'#d4e9fa')
    _ellipse(d,(40,281,54,295),None,'#36546a',1.6)
    _text(d,(24,337),'Notifications',13,'#e6edf2',True)
    image=Image.alpha_composite(image,_notification_card(_spec(spec,person),369))
    d=ImageDraw.Draw(image)
    _text(d,(393,399+_notification_layout(_spec(spec,person))['height']),'Clear all',12,'#d7e8f6',True,'ra')
    _nav(image)
    return _finish(image,size)


def app_geometry(browser=False):
    """Logical Android/app bounds, also used by map_app_point()."""
    top=STATUS_HEIGHT+(CUSTOM_TAB_HEIGHT if browser else 0)
    return {'status':(0,0,430,STATUS_HEIGHT),'content':(0,top,430,860-NAV_HEIGHT),
            'navigation':(0,860-NAV_HEIGHT,430,860),
            'browser':(0,STATUS_HEIGHT,430,STATUS_HEIGHT+CUSTOM_TAB_HEIGHT) if browser else None}


def custom_tab_geometry():
    return {'bounds':app_geometry(True)['browser'],'close':(24,55),'site_info':(53,55),
            'share':(369,55),'menu':(407,55)}


def map_app_point(point,source_size=(430,850),source_crop=SOURCE_CROP,browser=False):
    """Map a source screenshot tap to the logical 430 x 860 output.

    For SMS web response scenes, use browser=True alongside
    composite_custom_tab(). All app content is retained below the toolbar.
    """
    x,y=(point['x'],point['y']) if isinstance(point,Mapping) else point
    if source_crop is None:
        crop=(0,0,*source_size)
    elif tuple(source_crop)==SOURCE_CROP and tuple(source_size)!=(430,850):
        sx,sy=source_size[0]/430,source_size[1]/850
        crop=tuple(v*(sx if i%2==0 else sy) for i,v in enumerate(source_crop))
    else:
        crop=source_crop
    dest=app_geometry(browser)['content']
    return (dest[0]+(x-crop[0])/(crop[2]-crop[0])*(dest[2]-dest[0]),
            dest[1]+(y-crop[1])/(crop[3]-crop[1])*(dest[3]-dest[1]))


def _chrome_bar(image,title='Khata response · demo',host='paytm.example'):
    d=ImageDraw.Draw(image)
    top=STATUS_HEIGHT
    d.rectangle(_box((0,top,430,top+CUSTOM_TAB_HEIGHT)),fill='#fafbfc')
    _line(d,[(18,49),(30,61)],'#454d58',1.8)
    _line(d,[(30,49),(18,61)],'#454d58',1.8)
    # Chrome's site-information sliders avoid implying a real verified domain.
    _line(d,[(46,51),(61,51)],'#5a6572',1.3)
    _line(d,[(46,59),(61,59)],'#5a6572',1.3)
    _ellipse(d,(49,48.5,54,53.5),'#fafbfc','#5a6572',1.2)
    _ellipse(d,(55,56.5,60,61.5),'#fafbfc','#5a6572',1.2)
    _text(d,(74,36),title,12.2,'#303a46',True)
    _text(d,(74,57),host,11.5,'#697481')
    _line(d,[(365,55),(376,48)],'#4c5968',1.4)
    _line(d,[(365,55),(376,63)],'#4c5968',1.4)
    for cx,cy in ((363,55),(377,47),(377,64)):
        _ellipse(d,(cx-2.5,cy-2.5,cx+2.5,cy+2.5),None,'#4c5968',1.3)
    for yy in (48,55,62):
        _ellipse(d,(406,yy-1.4,409,yy+1.4),'#4c5968')
    _line(d,[(0,top+CUSTOM_TAB_HEIGHT),(430,top+CUSTOM_TAB_HEIGHT)],'#d9dee5',.7)


def composite_app(screenshot, person='merchant', time='17:30',
                  size=SIZE, source_crop=SOURCE_CROP, status_color='#ffffff',
                  nav_color='#ffffff',browser=False):
    """Replace old screenshot system chrome, retaining all application content."""
    source=screenshot.copy() if isinstance(screenshot,Image.Image) else Image.open(screenshot)
    source=source.convert('RGB')
    if source_crop is not None:
        # The default crop is proportional if screenshots were captured larger.
        if tuple(source_crop)==SOURCE_CROP and source.size!=(430,850):
            sx,sy=source.width/430,source.height/850
            source_crop=tuple(round(v*(sx if i%2==0 else sy)) for i,v in enumerate(SOURCE_CROP))
        source=source.crop(tuple(source_crop))
    image=Image.new('RGB',SIZE,'white')
    content_box=_box(app_geometry(browser)['content'])
    content=source.resize((content_box[2],content_box[3]-content_box[1]),Image.Resampling.LANCZOS)
    image.paste(content,(0,content_box[1]))
    _status(image,time,True,status_color)
    _nav(image,True,nav_color)
    if browser:
        _chrome_bar(image)
    return _finish(image,size)


def composite_custom_tab(screenshot,person='vinayak',time='17:30',size=SIZE,
                         source_crop=SOURCE_CROP):
    """SMS response page with a native-looking Chrome custom-tab toolbar."""
    return composite_app(screenshot,person,time,size,source_crop,browser=True)


def add_tap(image, point, progress, color=None):
    """Add an Android-like touch ripple. Progress 0..1 is its full lifetime."""
    p=max(0,min(1,float(progress)))
    if p>=1:
        return image.copy()
    original_size=image.size
    base=image.resize(SIZE,Image.Resampling.LANCZOS).convert('RGBA') if image.size!=SIZE else image.convert('RGBA')
    overlay=Image.new('RGBA',SIZE,(0,0,0,0))
    d=ImageDraw.Draw(overlay)
    x,y=point
    r=8+24*(1-(1-p)**2)
    rgb=_rgb(color or '#4775b4')
    a=round(65*(1-p))
    _ellipse(d,(x-r,y-r,x+r,y+r),rgb+(a,))
    _ellipse(d,(x-r,y-r,x+r,y+r),None,rgb+(round(100*(1-p)),),1)
    return _finish(Image.alpha_composite(base,overlay),original_size)


def render_open_transition(person, screenshot, progress, spec=None,
                           time='17:30',date='Mon, 30 Nov',size=SIZE,
                           source_crop=SOURCE_CROP,from_sms=False,browser=False):
    """Reveal the app from the tapped heads-up card over ~0.35 s.

    progress is normalized 0..1. At 1 the result is exactly composite_app.
    Set from_sms=True to open the app over the native simulated SMS thread.
    """
    p=max(0,min(1,float(progress)))
    app=composite_app(screenshot,person,time,SIZE,source_crop,browser=browser)
    if p>=1:
        return _finish(app,size)
    bg=(render_sms_thread(person,spec,time,date,SIZE) if from_sms else
        render_notification(person,1,spec,time,date,SIZE)).convert('RGBA')
    eased=1-(1-p)**3
    start=(24,165,406,_sms_layout(person)['bottom']) if from_sms else notification_geometry(spec,person)['bounds']
    # The Android status and navigation bars belong to the system and should
    # not appear a second time inside the expanding application window.
    target=(0,STATUS_HEIGHT,430,860-NAV_HEIGHT)
    box=tuple(a+(b-a)*eased for a,b in zip(start,target))
    pixel_box=_box(box)
    w,h=pixel_box[2]-pixel_box[0],pixel_box[3]-pixel_box[1]
    # Preserve screenshot proportions: growing window reveals content vertically.
    app_content=app.crop(_box(target))
    content=ImageOps.fit(app_content,(w,h),Image.Resampling.LANCZOS,centering=(.5,0)).convert('RGBA')
    mask=Image.new('L',(w,h),0)
    dm=ImageDraw.Draw(mask)
    dm.rounded_rectangle((0,0,w-1,h-1),radius=_px(23*(1-eased)),fill=round(255*min(1,p*5)))
    bg.paste(content,(pixel_box[0],pixel_box[1]),mask)
    # The system bars switch colors in place as the application opens.
    for system_box in ((0,0,430,STATUS_HEIGHT),(0,860-NAV_HEIGHT,430,860)):
        sb=_box(system_box)
        system_strip=app.crop(sb).convert('RGBA')
        bg.paste(system_strip,(sb[0],sb[1]),Image.new('L',system_strip.size,round(255*eased)))
    return _finish(bg,size)


def sms_body(person):
    """Exact shared Hinglish copy for the native SMS and prototype message."""
    person=_person(person)
    return (f'Namaste, {SHOP_NAME} se aapke khate ka update hai. '
            'Apna balance dekhne, jawab dene ya reminders band karne ke liye '
            'customer page kholen. Is SMS sender ko reply na karein. Demo message.')


def sms_url(person):
    """No customer name or balance is exposed in the visible SMS URL."""
    token={'merchant':'2C8R5','yn':'6H3T8','vinayak':'7Q4N2','jaipal':'9M6P1'}[_person(person)]
    return 'https://paytm.example/r/'+token


@lru_cache(maxsize=4)
def _sms_layout(person):
    person = _person(person)
    body = sms_body(person)
    d=ImageDraw.Draw(Image.new('RGB',(1,1)))
    def text_width(text):
        words=text.split(' ')
        return sum(d.textlength(word,font=_sms_word_font(word)) for word in words) + \
               (len(words)-1)*d.textlength(' ',font=_font(14.5))
    lines=[]
    current=''
    for word in body.split():
        candidate=(current+' '+word).strip()
        if current and text_width(candidate)>_px(350):
            lines.append(current)
            current=word
        else:
            current=candidate
    if current:
        lines.append(current)
    title_lines=['Sourabh ke Swadisht','Soumose']
    body_y=183+20*len(title_lines)+12
    link_y=body_y+25*len(lines)+18
    return {'lines':lines,'title_lines':title_lines,'body_y':body_y,'link_y':link_y,
            'bottom':link_y+68,'note_y':link_y+102}


def _sms_word_font(word):
    # This system Noto font has Devanagari but no Latin alphabet. Keep whole
    # Devanagari words shaped together, and use Inter for Latin brand/SMS text.
    return _devanagari_font(14.5) if any('\u0900'<=c<='\u097f' for c in word) else _font(14.5)


def _sms_body_line(draw,line,y):
    x=_px(34)
    space=draw.textlength(' ',font=_font(14.5))
    for word in line.split(' '):
        font=_sms_word_font(word)
        draw.text((round(x),_px(y+15)),word,font=font,fill='#2e3845',anchor='ls')
        x+=draw.textlength(word,font=font)+space


def sms_link_point(person='vinayak'):
    return (174,_sms_layout(person)['link_y']+11)


def render_sms_thread(person='vinayak',spec=None,time='17:30',date='Mon, 30 Nov',size=SIZE):
    """Native-looking Messages thread, with an explicitly simulated SMS link.

    The link's tap target is sms_link_point(). Customer replies belong on the
    response page; the compose field is disabled for this branded sender.
    """
    person=_person(person)
    spec=_spec(spec,person)
    layout=_sms_layout(person)
    image=Image.new('RGB',SIZE,'#ffffff')
    d=ImageDraw.Draw(image)
    _status(image,time,True,'#ffffff')
    # App bar.
    _line(d,[(27,56),(18,64),(27,72)],'#39434f',2)
    _line(d,[(18,64),(36,64)],'#39434f',2)
    _ellipse(d,(50,45,88,83),'#d7e6fa')
    _text(d,(69,64),'P',19,'#315d9b',True,'mm')
    _text(d,(102,47),'VM-PAYTM',16,'#252c35',True)
    _text(d,(102,70),'SMS · simulated',11.5,'#717986')
    for yy in (57,63,69):
        _ellipse(d,(400,yy,403,yy+3),'#4c5867')
    _line(d,[(0,98),(430,98)],'#edf0f3',.6)
    _text(d,(215,124),f'{date} · {time}',11.5,'#727b86',False,'mt')
    _round(d,(18,165,402,layout['bottom']),18,'#eef1f6')
    for i,line in enumerate(layout['title_lines']):
        _text(d,(34,183+i*20),line,14,'#25334a',True)
    yy=layout['body_y']
    for line in layout['lines']:
        _sms_body_line(d,line,yy)
        yy+=25
    link_y=layout['link_y']
    _text(d,(34,link_y),sms_url(person),13.4,'#1c63ad')
    linkw=d.textlength(sms_url(person),font=_font(13.4))/SCALE
    _line(d,[(34,link_y+19),(34+linkw,link_y+19)],'#1c63ad',.6)
    _text(d,(382,layout['bottom']-25),time,10.5,'#78818e',False,'ra')
    _text(d,(215,layout['note_y']),'Replies are made on the customer page.',11.5,'#737e8c',False,'mt')
    # Disabled branded-sender composer makes the route unambiguous.
    _round(d,(17,770,413,821),26,'#f0f2f6')
    _text(d,(37,796),'Cannot reply to this sender',13,'#9098a3',False,'lm')
    _ellipse(d,(372,783,398,809),'#dfe4eb')
    _line(d,[(382,789),(389,796),(382,803)],'#a8b0ba',1.8)
    _nav(image,True,'#ffffff')
    return _finish(image,size)


def make_preview(output=None):
    output=Path(output or ROOT/'android-preview.jpg')
    items=[]
    for person in ('merchant','yn','vinayak','jaipal'):
        home=render_home(person)
        notice=render_notification(person,1)
        home.save(ROOT/f'{person}-android-home.png')
        notice.save(ROOT/f'{person}-android-notification.png')
        items.extend([(DISPLAY_NAMES[person]+' · home',home),(DISPLAY_NAMES[person]+' · notification',notice)])
    items.extend([('Vinayak K · SMS',render_sms_thread('vinayak')),
                  ('Jaipal · SMS',render_sms_thread('jaipal')),
                  ('Sourabh · notification shade',render_shade('merchant'))])
    cellw,cellh=270,560
    sheet=Image.new('RGB',(cellw*4,cellh*3),'#e6ebf1')
    d=ImageDraw.Draw(sheet)
    label_font=ImageFont.truetype(str(FONT_ROOT/'Inter-SemiBold.ttf'),12)
    for i,(label,im) in enumerate(items):
        x=(i%4)*cellw
        y=(i//4)*cellh
        sheet.paste(im.resize((270,540),Image.Resampling.LANCZOS),(x,y+20))
        d.text((x+6,y+3),label,font=label_font,fill='#263c54')
    sheet.save(output,quality=94)
    return output


if __name__=='__main__':
    print(make_preview())
