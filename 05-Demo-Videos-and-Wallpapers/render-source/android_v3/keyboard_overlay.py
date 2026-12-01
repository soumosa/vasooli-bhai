#!/usr/bin/env python3
"""A native-looking Android keyboard overlay for the concept-film renderer.

The keyboard is a deterministic, code-drawn visual. It does not alter form
values or reflow screenshots. Coordinates use the shell's 430 x 860 logical
canvas; the returned RGB image is always 1080 x 2160. It occupies y=566..836
and leaves the existing Android navigation bar at y=836..860 untouched.

Renderer integration::

    frame = shell.composite_app(screenshot, person=person)
    frame = apply_keyboard(frame, scene.get('keyboard'), person=person)

``keyboard`` accepts ``'text'``, ``'numeric'`` or a dictionary containing
``mode``, ``progress`` and ``key``. ``progress`` means reveal amount: zero is
hidden and one is fully visible. A one-second typing insert can use
``progress=min(elapsed / .18, 1.0)`` and successive short ``key`` highlights.
No typing sound is synthesized here. Add any tap after this overlay using
``key_center(key, mode)`` for a logical, untransformed keyboard target.

The toolbar intentionally has no predictions, personal suggestions, copied
text, or invented chat content. English (India) is the only language label.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any, Mapping

from PIL import Image, ImageDraw, ImageFont

SIZE = (1080, 2160)
LOGICAL_SIZE = (430, 860)
SCALE = SIZE[0] / LOGICAL_SIZE[0]
TOP = 566
BOTTOM = 836
FONT_ROOT = Path(__file__).resolve().parent.parent / 'renderer-fonts'

BACKGROUND = '#e8ecef'
KEY_FACE = '#fafbfc'
KEY_EDGE = '#d5dadd'
UTILITY_FACE = '#d9e0e6'
PRESSED_FACE = '#c4d9eb'
INK = '#30363b'
MUTED = '#637078'
ACTION_FACE = '#c3d9e9'


def _px(value):
    return int(round(value * SCALE))


def _box(box):
    return (_px(box[0]), _px(box[1]) - _px(TOP),
            _px(box[2]), _px(box[3]) - _px(TOP))


def _point(point):
    return (_px(point[0]), _px(point[1]) - _px(TOP))


@lru_cache(maxsize=24)
def _font(size, bold=False):
    path = FONT_ROOT / ('Inter-SemiBold.ttf' if bold else 'Inter-Regular.ttf')
    if not path.exists():
        path = Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
                    if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
    return ImageFont.truetype(str(path), _px(size))


def _text(draw, center, text, size=21, fill=INK, bold=False):
    draw.text(_point(center), text, anchor='mm', fill=fill,
              font=_font(size, bold))


def _line(draw, points, fill=INK, width=1.6):
    draw.line([_point(p) for p in points], fill=fill,
              width=max(1, _px(width)), joint='curve')


def _round(draw, box, radius=7, fill=KEY_FACE, outline=None, width=.7):
    draw.rounded_rectangle(_box(box), radius=_px(radius), fill=fill,
                           outline=outline, width=max(1, _px(width)))


def _ellipse(draw, box, fill=None, outline=None, width=1.5):
    draw.ellipse(_box(box), fill=fill, outline=outline,
                 width=max(1, _px(width)))


def _mode(mode):
    value = str(mode or 'text').lower()
    if value in ('number', 'amount', 'decimal', 'rupee'):
        value = 'numeric'
    if value not in ('text', 'numeric'):
        raise ValueError("Keyboard mode must be 'text' or 'numeric'.")
    return value


def _canonical_key(key, mode='text'):
    if key is None:
        return None
    value = str(key).lower()
    aliases = {'enter':'return', 'done':'return', 'delete':'backspace',
               'del':'backspace', 'spacebar':'space', ' ':'space',
               'microphone':'mic', '?123':'numeric', '123':'numeric',
               'globe':'language', ',':'comma'}
    if value == '.':
        return 'decimal' if mode == 'numeric' else 'period'
    return aliases.get(value, value)


@lru_cache(maxsize=2)
def _keys(mode):
    """Immutable (id, label, box, utility) records in logical coordinates."""
    records = []
    rows = [(614, 660), (668, 714), (722, 768), (776, 826)]
    if mode == 'text':
        for row, letters, start in [(0, 'qwertyuiop', 8), (1, 'asdfghjkl', 29),
                                    (2, 'zxcvbnm', 65)]:
            for i, letter in enumerate(letters):
                x = start + 42 * i
                records.append((letter, letter, (x, rows[row][0], x+36, rows[row][1]), False))
        records.extend([
            ('shift', '', (8, 722, 56, 768), True),
            ('backspace', '', (366, 722, 422, 768), True),
            ('numeric', '?123', (8, 776, 66, 826), True),
            ('comma', ',', (73, 776, 108, 826), False),
            ('language', '', (115, 776, 150, 826), True),
            ('space', 'English (India)', (157, 776, 319, 826), False),
            ('period', '.', (326, 776, 361, 826), False),
            ('return', '', (368, 776, 422, 826), True),
        ])
    else:
        for index, number in enumerate('123456789'):
            row, col = divmod(index, 3)
            x = 8 + 106 * col
            records.append((number, number, (x, rows[row][0], x+98, rows[row][1]), False))
        records.extend([
            ('abc', 'ABC', (8, 776, 106, 826), True),
            ('0', '0', (114, 776, 212, 826), False),
            ('decimal', '.', (220, 776, 318, 826), False),
            ('backspace', '', (326, 614, 422, 714), True),
            ('return', '', (326, 722, 422, 826), True),
        ])
    return tuple(records)


def keyboard_geometry(mode='text'):
    """Return bounds and key centers for taps in the shell's logical space."""
    mode = _mode(mode)
    keys = {}
    for name, label, box, _ in _keys(mode):
        keys[name] = {'bounds': list(box),
                      'center': [(box[0]+box[2])/2, (box[1]+box[3])/2],
                      'label': label}
    keys['mic'] = {'bounds':[382, 572, 420, 608], 'center':[401, 590], 'label':''}
    return {'mode': mode, 'logical_size': list(LOGICAL_SIZE),
            'output_size': list(SIZE), 'bounds':[0, TOP, 430, BOTTOM],
            'nav_bounds':[0, BOTTOM, 430, 860], 'keys': keys}


def key_center(key, mode='text'):
    """Logical key center; do not pass this through shell.map_app_point()."""
    mode = _mode(mode)
    canonical = _canonical_key(key, mode)
    keys = keyboard_geometry(mode)['keys']
    if canonical not in keys:
        raise KeyError(f'No {key!r} key in the {mode} keyboard.')
    return tuple(keys[canonical]['center'])


def _icon(draw, kind, cx, cy, color=INK):
    if kind == 'shift':
        points = [(cx, cy-9), (cx-10, cy+1), (cx-5, cy+1), (cx-5, cy+9),
                  (cx+5, cy+9), (cx+5, cy+1), (cx+10, cy+1), (cx, cy-9)]
        _line(draw, points, color, 1.7)
    elif kind == 'backspace':
        _line(draw, [(cx-12,cy), (cx-5,cy-8), (cx+11,cy-8),
                     (cx+11,cy+8), (cx-5,cy+8), (cx-12,cy)], color, 1.6)
        _line(draw, [(cx-2,cy-3),(cx+5,cy+3)], color, 1.5)
        _line(draw, [(cx+5,cy-3),(cx-2,cy+3)], color, 1.5)
    elif kind == 'return':
        _line(draw, [(cx+9,cy-8), (cx+9,cy+1), (cx-9,cy+1)], color, 1.9)
        _line(draw, [(cx-3,cy-5), (cx-9,cy+1), (cx-3,cy+7)], color, 1.9)
    elif kind == 'language':
        _ellipse(draw, (cx-8,cy-8,cx+8,cy+8), outline=color, width=1.4)
        _ellipse(draw, (cx-3.8,cy-8,cx+3.8,cy+8), outline=color, width=1.1)
        _line(draw, [(cx-7,cy),(cx+7,cy)], color, 1.1)
    elif kind == 'mic':
        _round(draw, (cx-3.5,cy-9,cx+3.5,cy+3), 3.5, fill=color)
        draw.arc(_box((cx-7,cy-4,cx+7,cy+7)), start=0, end=180,
                 fill=color, width=_px(1.5))
        _line(draw, [(cx,cy+7),(cx,cy+11)], color, 1.5)
        _line(draw, [(cx-4,cy+11),(cx+4,cy+11)], color, 1.5)
    elif kind == 'clipboard':
        _round(draw, (cx-6.5,cy-8,cx+6.5,cy+9), 2, fill=None, outline=color, width=1.4)
        _round(draw, (cx-3.5,cy-10,cx+3.5,cy-6), 1.4, fill=BACKGROUND,
               outline=color, width=1.3)
        _line(draw, [(cx-3,cy-1),(cx+3,cy-1)], color, 1.1)
        _line(draw, [(cx-3,cy+3),(cx+2,cy+3)], color, 1.1)
    elif kind == 'settings':
        import math
        _ellipse(draw, (cx-6,cy-6,cx+6,cy+6), outline=color, width=1.5)
        _ellipse(draw, (cx-2,cy-2,cx+2,cy+2), outline=color, width=1.4)
        for angle in range(0, 360, 45):
            rad=math.radians(angle)
            _line(draw, [(cx+6*math.cos(rad),cy+6*math.sin(rad)),
                         (cx+9*math.cos(rad),cy+9*math.sin(rad))], color, 2)


@lru_cache(maxsize=100)
def _render_keyboard(mode, key):
    height = _px(BOTTOM) - _px(TOP)
    layer = Image.new('RGBA', (SIZE[0], height), BACKGROUND)
    draw = ImageDraw.Draw(layer)
    _line(draw, [(0, TOP), (430, TOP)], '#cbd2d7', .7)

    # Quiet toolbar: utility icons only, with no fabricated word predictions.
    _ellipse(draw, (11,574,43,606), fill='#d7dee4')
    for x in (21, 29):
        for y in (584, 592):
            _round(draw, (x,y,x+4,y+4), 1, fill=MUTED)
    _icon(draw, 'clipboard', 78, 590, MUTED)
    _icon(draw, 'settings', 120, 590, MUTED)
    if key == 'mic':
        _ellipse(draw, (383,572,419,608), fill=PRESSED_FACE)
    _icon(draw, 'mic', 401, 589, MUTED)

    selected = None
    for name, label, box, utility in _keys(mode):
        selected_now = name == key
        fill = PRESSED_FACE if selected_now else (
            ACTION_FACE if name == 'return' else UTILITY_FACE if utility else KEY_FACE)
        _round(draw, (box[0],box[1]+1,box[2],box[3]+1), 7, KEY_EDGE)
        _round(draw, box, 7, fill)
        cx, cy = (box[0]+box[2])/2, (box[1]+box[3])/2
        if label:
            size = 12.3 if name == 'space' else 13.5 if name in ('numeric','abc') else 22
            _text(draw, (cx,cy), label, size)
        else:
            _icon(draw, name, cx, cy)
        if selected_now and mode == 'text' and len(name) == 1 and name.isalpha():
            selected = (label, cx, box[1])

    # A brief Android-style character preview above a depressed alphabet key.
    if selected:
        label, cx, y = selected
        popup = (max(3,cx-23), y-37, min(427,cx+23), y+12)
        _round(draw, (popup[0],popup[1]+1.5,popup[2],popup[3]+1.5), 8, '#becbd4')
        _round(draw, popup, 8, '#d6e6f1')
        _text(draw, (cx, y-13), label, 29)
    return layer


def overlay_keyboard(image: Image.Image, progress=1.0, key=None, mode='text') -> Image.Image:
    """Return a new full-size RGB frame, preserving all pixels below y=836.

    ``progress`` is a clamped 0..1 reveal amount with a short ease-out slide.
    Unknown keys are ignored; invalid modes and non-numeric progress raise a
    descriptive error. The input image and cached keyboard images are never
    modified. The keyboard is an overlay; it does not change screenshot text.
    """
    if not isinstance(image, Image.Image):
        raise TypeError('image must be a PIL.Image.Image')
    mode = _mode(mode)
    try:
        progress = max(0.0, min(1.0, float(progress)))
    except (TypeError, ValueError) as exc:
        raise ValueError('Keyboard progress must be a number from 0 to 1.') from exc
    output = image.convert('RGB')
    if output.size != SIZE:
        output = output.resize(SIZE, Image.Resampling.LANCZOS)
    else:
        output = output.copy()
    if progress == 0:
        return output
    layer = _render_keyboard(mode, _canonical_key(key, mode))
    visible_height = round(layer.height * (1 - (1-progress)**3))
    if visible_height:
        visible = layer.crop((0, 0, layer.width, visible_height))
        output.paste(visible, (0, _px(BOTTOM)-visible_height), visible)
    return output


def apply_keyboard(image: Image.Image, keyboard: str | Mapping[str, Any] | None,
                   *, person='merchant') -> Image.Image:
    """Adapter for an optional renderer scene ``keyboard`` field.

    ``None``/``False`` leaves the frame visually unchanged. ``person`` is
    accepted for renderer symmetry; every phone uses the same keyboard style.
    """
    if not keyboard:
        return overlay_keyboard(image, progress=0)
    if isinstance(keyboard, str):
        return overlay_keyboard(image, mode=keyboard)
    if isinstance(keyboard, Mapping):
        return overlay_keyboard(image, mode=keyboard.get('mode', 'text'),
                                progress=keyboard.get('progress', 1.0),
                                key=keyboard.get('key'))
    raise TypeError('keyboard must be text, numeric, a mapping, or None.')


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, help='Existing full-size Android app frame')
    parser.add_argument('--output', type=Path,
                        default=Path(__file__).resolve().parent / 'keyboard-preview.jpg')
    args = parser.parse_args()
    if args.source:
        base = Image.open(args.source).convert('RGB')
    else:
        base = Image.new('RGB', SIZE, '#f6f8fb')
    variants = [overlay_keyboard(base, key='h'),
                overlay_keyboard(base, mode='numeric', key='4')]
    thumb = (430, 860)
    preview = Image.new('RGB', (thumb[0]*2+24, thumb[1]+24), '#d8dde4')
    for index, frame in enumerate(variants):
        preview.paste(frame.resize(thumb, Image.Resampling.LANCZOS), (8+index*(thumb[0]+8), 12))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    preview.save(args.output, quality=94)
    print(args.output)
