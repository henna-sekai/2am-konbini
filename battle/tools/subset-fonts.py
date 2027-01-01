"""使っている文字だけのフォントを作る。文言を足したら実行する:
   npm pack @fontsource/zen-maru-gothic @fontsource/dela-gothic-one を展開した node_modules/@fontsource を引数に渡す
   python3 tools/subset-fonts.py <.../node_modules/@fontsource>"""
import sys, glob, os
from fontTools import subset
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); src = sys.argv[1]
text = set("".join(open(f, encoding="utf8").read() for f in glob.glob(root + "/src/**/*.*", recursive=True)))
text |= set(chr(c) for c in range(0x20, 0x7f)) | set(chr(c) for c in range(0x3041, 0x30ff)) | set("0123456789％！？、。「」『』・…―→×")
for pkg, w, out in (("zen-maru-gothic", 900, "zen"), ("dela-gothic-one", 400, "dela")):
    o = subset.Options(); o.flavor = "woff2"; o.layout_features = ["kern", "palt"]
    f = subset.load_font(f"{src}/{pkg}/files/{pkg}-japanese-{w}-normal.woff2", o)
    have = set(f.getBestCmap()); s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in text]); s.subset(f)
    miss = "".join(sorted(c for c in text if ord(c) not in have and ord(c) > 0x2000)); print(out, "ない文字:", miss)
    subset.save_font(f, f"{root}/assets/{out}.woff2", o); print(os.path.getsize(f"{root}/assets/{out}.woff2"))
