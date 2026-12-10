"""A depth map for a photo with Depth Anything V2 (Apache-2.0 small model), saved as a 16-bit PNG where white is near.

    uv run --with torch --with transformers --with pillow --with numpy python depth.py photo.jpg photo-depth-raw.png

--model small (default, about 100 MB, Apache-2.0) | base (about 390 MB, CC-BY-NC-4.0: not for commercial use) |
large (about 1.3 GB, CC-BY-NC-4.0). Runs on Apple's GPU (mps), CUDA or the CPU. The first run downloads the model to the
Hugging Face cache. The model predicts relative inverse depth (bigger is nearer); it is stretched to 0..65535 over the
frame. Run scripts/depth_prep.py on the result before a page uses it."""
import sys
import numpy as np
from PIL import Image
import torch
from transformers import AutoImageProcessor, AutoModelForDepthEstimation

a = sys.argv[1:]
if len(a) < 2:
    sys.exit(__doc__)
src, out = a[0], a[1]
size = a[a.index('--model') + 1] if '--model' in a else 'small'
name = {'small': 'depth-anything/Depth-Anything-V2-Small-hf', 'base': 'depth-anything/Depth-Anything-V2-Base-hf',
        'large': 'depth-anything/Depth-Anything-V2-Large-hf'}[size]
dev = 'mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu'
proc = AutoImageProcessor.from_pretrained(name)
model = AutoModelForDepthEstimation.from_pretrained(name).to(dev).eval()
im = Image.open(src)
if im.mode in ('RGBA', 'LA', 'P'):                     # a cut-out: judge its depth on mid grey, not on black
    im = im.convert('RGBA')
    bg = Image.new('RGBA', im.size, (128, 128, 128, 255))
    im = Image.alpha_composite(bg, im)
im = im.convert('RGB')
# a larger input than the default 518 px keeps edges crisper (a multiple of 14 on each side)
w, h = im.size
s = 1036 / max(w, h)
inputs = proc(images=im, return_tensors='pt', size={'height': max(14, round(h * s / 14) * 14), 'width': max(14, round(w * s / 14) * 14)},
              keep_aspect_ratio=False, do_resize=True)
with torch.no_grad():
    pred = model(**{k: v.to(dev) for k, v in inputs.items()}).predicted_depth
pred = torch.nn.functional.interpolate(pred.unsqueeze(1), size=(h, w), mode='bicubic', align_corners=False).squeeze().cpu().numpy()
d = (pred - pred.min()) / (pred.max() - pred.min() + 1e-9)
Image.fromarray((d * 65535).astype(np.uint16)).save(out)
print(out, f'{w}x{h}', name, dev)
