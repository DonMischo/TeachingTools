"""Post-process Unlimited-SVG output for sprites: drop the white/grey backgrounds (main canvas and the detail-patch layers).
The detail patches are drawn on their own opaque background and blended in through a blurred mask, which paints a soft
white halo over the main drawing (fade-out at the hat tip etc.). Without the backgrounds the patches only add creature strokes."""
import re, sys
def strip_backgrounds(svg: str) -> str:
    def cut(s, gid):
        out = []; i = 0
        pat = re.compile(r'<g id="%s"[^>]*>' % gid)
        while True:
            m = pat.search(s, i)
            if not m: out.append(s[i:]); break
            out.append(s[i:m.start()]); j = m.end(); depth = 1
            for t in re.finditer(r'<g\b|</g>', s[j:]):
                depth += 1 if t.group() != '</g>' else -1
                if depth == 0: j += t.end(); break
            i = j
        return ''.join(out)
    svg = cut(svg, r'r\d+_background')
    svg = cut(svg, 'background')
    return svg
if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    s = strip_backgrounds(open(src, encoding="utf-8").read())
    open(dst, "w", encoding="utf-8").write(s)
