"""Read-only diagnostics on the screen pairs in the consolidated report.
Pillow grayscale comparisons here explain location and movement only.
The unmodified RGB comparisons remain authoritative for every image.
"""
import json
from pathlib import Path
from PIL import Image, ImageChops

root = Path(__file__).parent/'node_modules/.runtime/results/phase4/phase34'
report = json.loads((root/'consolidated.json').read_text())
diagnostics = {}


def error(left, right):
    return sum(count*i for i,count in enumerate(ImageChops.difference(left,right).histogram()))


for row in report['images']:
    if row['identical']:
        continue
    name = row['file']
    region = row['pixels']['box']
    if not region:
        diagnostics[name] = {'area':'below threshold'}
        continue
    if region[3] <= 125:
        diagnostics[name] = {'area':'top 126 pixels'}
        continue
    baseline = Path(report['reference'])/name
    actual = root/Path(row['source']).parent/name
    with Image.open(baseline) as left, Image.open(actual) as right:
        reference, preview = left.convert('L'), right.convert('L')
    # Compare corresponding blocks at the small vertical offsets used by
    # hover CSS. No adjusted comparison contributes to pass/fail.
    w,h = reference.size
    differences = ImageChops.difference(reference,preview)
    totals = [0]*7
    moving = 0
    total = 0
    for y in range(3,h-3,96):
        for x in range(0,w,160):
            limits = x,y,min(x+160,w),min(y+96,h-3)
            block = differences.crop(limits)
            if block.getextrema()[1] <= 16:
                continue
            total += 1
            sample = reference.crop(limits)
            scores = [error(sample,preview.crop((x,y+dy,limits[2],limits[3]+dy))) for dy in range(-3,4)]
            best = min(scores)
            totals[scores.index(best)] += scores[3]
            if best < scores[3]*0.4:
                moving += scores[3]
    diagnostics[name]={'area':'body or mixed','blocks':total,
                       'dominantVerticalOffset':totals.index(max(totals))-3 if total else None,
                       'verticalMatchShare':round(moving/(sum(totals) or 1),4)}
(root/'regions.json').write_text(json.dumps(diagnostics,indent=2)+'\n')
