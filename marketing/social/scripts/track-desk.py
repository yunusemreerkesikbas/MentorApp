"""Cut a 1080x1920 clip out of 4K footage whose camera moves, so that the desk stands still.

  python scripts/track-desk.py IN.mp4 OUT.mp4 FFMPEG --frames 48 190 --ref 146 --left 1200 --top 120 --desk 900 1300 2300 2160

--ref is the frame the others are lined up with, --left/--top the crop in it, --desk x0 y0 x1 y1 the part of it that must
hold still (keep the hand out of it). One source frame becomes one 30 fps frame, so 24 fps footage runs 1.25 times faster
and never repeats a frame. Prints how far the desk still moves, in output pixels. Needs opencv-python.
"""
import argparse, os, subprocess
import cv2, numpy as np

a = argparse.ArgumentParser()
a.add_argument("src"); a.add_argument("out"); a.add_argument("ffmpeg")
a.add_argument("--frames", type=int, nargs=2, required=True); a.add_argument("--ref", type=int, required=True)
a.add_argument("--left", type=int, required=True); a.add_argument("--top", type=int, required=True)
a.add_argument("--desk", type=int, nargs=4, required=True)
o = a.parse_args()
W, H = 1080, 1920
clip = cv2.VideoCapture(o.src)
clip.set(cv2.CAP_PROP_POS_FRAMES, min(o.frames[0], o.ref))
first = min(o.frames[0], o.ref)
frames = {}
for i in range(first, max(o.frames[1], o.ref) + 1):
    ok, f = clip.read(); assert ok, i
    frames[i] = f
x0, y0, x1, y1 = o.desk
sift = cv2.SIFT_create(2500)

def points(img, x, y, r, b):
    """Features of the part x..r, y..b, found at half size (four times faster, still exact to a fraction of a pixel)."""
    x, y = max(0, x), max(0, y)
    k, d = sift.detectAndCompute(cv2.resize(cv2.cvtColor(img[y:b, x:r], cv2.COLOR_BGR2GRAY), None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA), None)
    return np.float32([q.pt for q in k]) * 2 + 0.5 + (x, y), d

pr, dr = points(frames[o.ref], x0, y0, x1, y1)

def match(img, *part):
    """Matching points (reference, other frame) on the desk."""
    p, d = points(img, *part)
    good = [a for a, b in cv2.BFMatcher().knnMatch(dr, d, k=2) if a.distance < 0.75 * b.distance]
    return pr[[g.queryIdx for g in good]], p[[g.trainIdx for g in good]]

ids = list(range(o.frames[0], o.frames[1] + 1)); params = []
for i in ids:
    r, p = match(frames[i], x0 - 700, y0 - 200, x1 + 700, y1 + 200)
    m, inl = cv2.estimateAffinePartial2D(r, p, method=cv2.RANSAC, ransacReprojThreshold=4)  # desk -> frame
    assert inl.sum() >= 12, f"frame {i}: only {inl.sum()} points on the desk"
    params.append(m.ravel())
params = np.array(params)
# Single-frame jitter of the fit is noise: smooth it over seven frames, straight lines kept straight at both ends.
pad = np.pad(params, ((3, 3), (0, 0)), mode="reflect", reflect_type="odd")
smooth = np.stack([np.convolve(pad[:, c], np.array([1, 2, 3, 4, 3, 2, 1]) / 16, "valid") for c in range(6)], 1)

# JPEG at full quality on the way in: Remotion's own ffmpeg reads no raw video.
enc = subprocess.Popen([os.path.abspath(o.ffmpeg), "-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", "30", "-i", "-",
    "-vf", "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", o.out], stdin=subprocess.PIPE)
drift = []
for i, m in zip(ids, smooth):
    m = m.reshape(2, 3); m[:, 2] += m[:, :2] @ (o.left, o.top)
    for x, y in ((0, 0), (W, 0), (0, H), (W, H)):
        px, py = m @ (x, y, 1); assert -1 <= px <= 3841 and -1 <= py <= 2161, f"frame {i}: the crop leaves the picture at {px:.0f},{py:.0f}"
    cut = cv2.warpAffine(frames[i], m, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    enc.stdin.write(cv2.imencode(".jpg", cut, [cv2.IMWRITE_JPEG_QUALITY, 100])[1].tobytes())
    if (i - ids[0]) % 6 == 0:
        r, p = match(cut, x0 - o.left, y0 - o.top, min(W, x1 - o.left), min(H, y1 - o.top)); d = p - (r - (o.left, o.top)); d = d[np.linalg.norm(d, axis=1) < 15]
        drift.append(np.median(d, axis=0))
enc.stdin.close(); assert enc.wait() == 0
drift = np.array(drift)
print(f"{len(ids)} frames; desk drift max x {np.abs(drift[:, 0]).max():.1f} y {np.abs(drift[:, 1]).max():.1f} px; scale {np.hypot(params[:, 0], params[:, 3]).min():.3f}-{np.hypot(params[:, 0], params[:, 3]).max():.3f}")
