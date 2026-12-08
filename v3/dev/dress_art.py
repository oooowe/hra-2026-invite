# Builds the dress-code illustrations (4 variants) as inline SVG for v3/index.html.
INK="#141210"; PAPER="#f3efe7"

def grads(p):
    g=lambda i,a,b: f'<linearGradient id="{p}{i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{a}"/><stop offset=".55" stop-color="{b}"/><stop offset="1" stop-color="{a}"/></linearGradient>'
    return ("<defs>"+g("k","#141414","#2c2b2a")+g("w","#e4e0d8","#ffffff")+g("c","#2b2b2e","#4a4a4f")
            +g("b","#c9bda8","#e6dccc")+g("n","#151a26","#2a3246")+"</defs>")

class Pen:
    def __init__(s, p, line=False): s.p=p; s.line=line
    def f(s, key, raw=None):
        if s.line: return f'fill="{PAPER}" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"'
        return f'fill="{raw or f"url(#{s.p}{key})"}"'
    def d(s, col="#000", w=2, op=None):  # a detail line
        if s.line: return f'fill="none" stroke="{INK}" stroke-width="{w*0.9}" stroke-linecap="round"'
        return f'fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round"' + (f' opacity="{op}"' if op else "")

def hanger(cx, y, P, clamp=False):
    hk=f'<path d="M{cx} {y+16} q0-14 10-14 q9 0 9 8" fill="none" stroke="{INK}" stroke-width="2.6" stroke-linecap="round"/>'
    if clamp: return hk+f'<rect x="{cx-46}" y="{y+16}" width="92" height="9" rx="3" fill="{INK}"/>'
    return hk+f'<path d="M{cx-54} {y+48} L{cx} {y+18} L{cx+54} {y+48}" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'

def blazer(cx, y, P, key="k", tie=True, accent=False):
    t=y+30
    out=[f'<path d="M{cx-16} {t+4} L{cx} {t+74} L{cx+16} {t+4} Z" {P.f("w")}/>']
    if tie: out.append(f'<path d="M{cx-5} {t+12} L{cx+5} {t+12} L{cx+8} {t+66} L{cx} {t+78} L{cx-8} {t+66} Z" fill="{"#a3202a" if accent else (INK if not P.line else "#a3202a")}"/>')
    # body halves
    out.append(f'<path d="M{cx-58} {t+16} L{cx-18} {t} L{cx} {t+92} L{cx+2} {t+232} L{cx-62} {t+232} Q{cx-66} {t+120} {cx-58} {t+16} Z" {P.f(key)}/>')
    out.append(f'<path d="M{cx+58} {t+16} L{cx+18} {t} L{cx} {t+92} L{cx-2} {t+232} L{cx+62} {t+232} Q{cx+66} {t+120} {cx+58} {t+16} Z" {P.f(key)}/>')
    # sleeves
    out.append(f'<path d="M{cx-58} {t+16} Q{cx-72} {t+60} {cx-76} {t+218} L{cx-58} {t+222} L{cx-48} {t+80} Z" {P.f(key)}/>')
    out.append(f'<path d="M{cx+58} {t+16} Q{cx+72} {t+60} {cx+76} {t+218} L{cx+58} {t+222} L{cx+48} {t+80} Z" {P.f(key)}/>')
    # lapels (notched)
    lap="#3a3937" if not P.line else PAPER
    out.append(f'<path d="M{cx-18} {t} L{cx} {t+92} L{cx-14} {t+70} L{cx-34} {t+30} L{cx-26} {t+22} L{cx-30} {t+10} Z" fill="{lap}" {"stroke=\"%s\" stroke-width=\"2\"" % INK if P.line else ""}/>')
    out.append(f'<path d="M{cx+18} {t} L{cx} {t+92} L{cx+14} {t+70} L{cx+34} {t+30} L{cx+26} {t+22} L{cx+30} {t+10} Z" fill="{lap}" {"stroke=\"%s\" stroke-width=\"2\"" % INK if P.line else ""}/>')
    # pockets, pocket square, buttons
    out.append(f'<path d="M{cx-48} {t+160} h26 M{cx+22} {t+160} h26" {P.d("#000",3)}/>')
    out.append(f'<path d="M{cx-46} {t+82} h22" {P.d("#000",2.5)}/>')
    out.append(f'<path d="M{cx-44} {t+82} l5 -8 l5 6 l5 -9 l5 11 Z" fill="{"#a3202a" if (P.line or accent) else "#f4f1ea"}"/>')
    for by in (t+124, t+152): out.append(f'<circle cx="{cx+1}" cy="{by}" r="3.5" fill="{"#5a5753" if not P.line else INK}"/>')
    return "".join(out)

def shirt(cx, y, P):
    t=y+30
    o=[f'<path d="M{cx-52} {t+16} L{cx-14} {t} L{cx+14} {t} L{cx+52} {t+16} L{cx+50} {t+206} Q{cx} {t+218} {cx-50} {t+206} Z" {P.f("w")} {"" if P.line else "stroke=\"#d3cec4\" stroke-width=\"1.5\""}/>',
       f'<path d="M{cx-52} {t+16} Q{cx-66} {t+60} {cx-70} {t+192} L{cx-54} {t+196} L{cx-44} {t+70} Z M{cx+52} {t+16} Q{cx+66} {t+60} {cx+70} {t+192} L{cx+54} {t+196} L{cx+44} {t+70} Z" {P.f("w")} {"" if P.line else "stroke=\"#d3cec4\" stroke-width=\"1.5\""}/>',
       f'<path d="M{cx-70} {t+180} L{cx-54} {t+184} M{cx+70} {t+180} L{cx+54} {t+184}" {P.d("#cfc9bf",5)}/>',
       f'<path d="M{cx-14} {t} L{cx} {t+20} L{cx-24} {t+18} Z M{cx+14} {t} L{cx} {t+20} L{cx+24} {t+18} Z" fill="#fff" stroke="{INK if P.line else "#cfc9bf"}" stroke-width="1.8" stroke-linejoin="round"/>',
       f'<path d="M{cx} {t+20} V{t+212}" {P.d("#d3cec4",1.8)}/>']
    o+= [f'<circle cx="{cx+4}" cy="{yy}" r="2.6" fill="{"#bdb6aa" if not P.line else INK}"/>' for yy in range(t+40, t+200, 32)]
    return "".join(o)

def slacks(cx, y, P, key="c"):
    t=y+25
    return (f'<path d="M{cx-42} {t} L{cx+42} {t} L{cx+48} {t+360} L{cx+8} {t+360} L{cx} {t+78} L{cx-8} {t+360} L{cx-48} {t+360} Z" {P.f(key)}/>'
            f'<rect x="{cx-42}" y="{t}" width="84" height="14" fill="{"#222225" if not P.line else PAPER}" {"stroke=\"%s\" stroke-width=\"2\"" % INK if P.line else ""}/>'
            f'<path d="M{cx-26} {t+16} L{cx-28} {t+354} M{cx+26} {t+16} L{cx+28} {t+354}" {P.d("#1c1c1f",2,.8)}/>'
            f'<path d="M{cx-30} {t} v14 M{cx} {t} v14 M{cx+30} {t} v14" {P.d("#555",2)}/>'
            f'<path d="M{cx-36} {t+30} q8 14 0 30 M{cx+36} {t+30} q-8 14 0 30" {P.d("#1c1c1f",2,.8)}/>')

def dress(cx, y, P, key="k"):
    t=y+20
    return (f'<path d="M{cx-20} {t} L{cx-26} {t+34} M{cx+20} {t} L{cx+26} {t+34}" stroke="{INK}" stroke-width="4"/>'
            f'<path d="M{cx-30} {t+32} Q{cx} {t+52} {cx+30} {t+32} L{cx+34} {t+120} Q{cx} {t+130} {cx-34} {t+120} Z" {P.f(key)}/>'
            f'<path d="M{cx-34} {t+120} Q{cx} {t+130} {cx+34} {t+120} L{cx+74} {t+352} Q{cx} {t+370} {cx-74} {t+352} Z" {P.f(key)}/>'
            f'<path d="M{cx-34} {t+120} Q{cx} {t+130} {cx+34} {t+120}" {P.d("#45423f",4)}/>'
            f'<path d="M{cx-10} {t+132} L{cx-24} {t+356} M{cx+12} {t+132} L{cx+30} {t+354} M{cx+30} {t+128} L{cx+56} {t+346} M{cx-30} {t+128} L{cx-52} {t+348}" {P.d("#0e0e0e",2,.7)}/>'
            f'<path d="M{cx-18} {t+52} Q{cx-10} {t+82} {cx-14} {t+112}" {P.d("#3d3a37",3,.8)}/>')

def knit(cx, y, P):
    t=y+30
    rib="#b8ab95" if not P.line else INK
    return (f'<path d="M{cx-56} {t+16} Q{cx-32} {t} {cx-16} {t} Q{cx} {t+16} {cx+16} {t} Q{cx+32} {t} {cx+56} {t+16} L{cx+54} {t+196} L{cx-54} {t+196} Z" {P.f("b")}/>'
            f'<path d="M{cx-56} {t+16} Q{cx-70} {t+60} {cx-74} {t+198} L{cx-54} {t+200} L{cx-46} {t+70} Z M{cx+56} {t+16} Q{cx+70} {t+60} {cx+74} {t+198} L{cx+54} {t+200} L{cx+46} {t+70} Z" {P.f("b")}/>'
            f'<path d="M{cx-16} {t} Q{cx} {t+16} {cx+16} {t}" fill="none" stroke="{rib}" stroke-width="6"/>'
            f'<path d="M{cx-54} {t+184} H{cx+54}" stroke="{rib}" stroke-width="8"/>'
            + "".join(f'<path d="M{x} {t+180} v14" stroke="{"#a99b84" if not P.line else INK}" stroke-width="1.2"/>' for x in range(cx-50, cx+52, 7)))

def oxford(x, y, P, flip=False):
    """a laced oxford in profile, toe to the right (flip: toe to the left), sole on y"""
    up = INK if not P.line else PAPER
    g = (f'<path d="M2 -4 L2 -30 Q4 -37 16 -37 L40 -35 Q56 -33 66 -25 Q86 -19 97 -13 Q104 -8 101 -4 Z" fill="{up}" stroke="{INK}" stroke-width="{2 if P.line else 0}" stroke-linejoin="round"/>'
         f'<rect x="0" y="-5" width="104" height="6" rx="2.5" fill="{"#2a2622" if not P.line else INK}"/>'
         f'<rect x="0" y="-9" width="24" height="10" rx="1.5" fill="{"#2a2622" if not P.line else INK}"/>'
         f'<path d="M44 -31 l12 6 M48 -33 l12 6 M52 -34 l10 5" stroke="{"#8a857d" if not P.line else INK}" stroke-width="1.6" stroke-linecap="round"/>'
         f'<path d="M70 -23 Q76 -12 80 -6" fill="none" stroke="{"#3a3632" if not P.line else INK}" stroke-width="1.6"/>'
         + ("" if P.line else '<path d="M20 -33 Q40 -32 56 -27" fill="none" stroke="#3b3835" stroke-width="2" stroke-linecap="round"/>'))
    tr = f'translate({x} {y}) scale(-1 1)' if flip else f'translate({x} {y})'
    return f'<g transform="{tr}">{g}</g>'

def heel(x, y, P, flip=False):
    """a plain pump with a stiletto heel, toe to the right"""
    up = INK if not P.line else PAPER
    g = (f'<path d="M6 -40 Q4 -46 14 -46 L22 -44 Q36 -22 62 -14 Q86 -10 96 -6 Q100 -2 94 -1 L30 -1 Q22 -16 12 -18 Z" fill="{up}" stroke="{INK}" stroke-width="{2 if P.line else 0}" stroke-linejoin="round"/>'
         f'<path d="M8 -20 L12 0" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
         f'<path d="M30 -1 H96" stroke="{"#2a2622" if not P.line else INK}" stroke-width="2.5"/>'
         + ("" if P.line else '<path d="M24 -40 Q38 -22 58 -17" fill="none" stroke="#3b3835" stroke-width="2" stroke-linecap="round"/>'))
    tr = f'translate({x} {y}) scale(-1 1)' if flip else f'translate({x} {y})'
    return f'<g transform="{tr}">{g}</g>'

def rail(y, w=800):
    return f'<rect x="0" y="{y}" width="{w}" height="6" rx="3" fill="{INK}"/>'

def svg(vb, body, label, cls):
    return f'<svg class="{cls}" viewBox="{vb}" role="img" aria-label="{label}">{body}</svg>'

def item(i, s): return f'<g class="rack__item" style="--i:{i}">{s}</g>'

def v1():   # rail, five pieces, shaded
    P=Pen("d1"); y=22
    parts=[(92, lambda c: hanger(c,y,P)+blazer(c,y,P)), (240, lambda c: hanger(c,y,P)+shirt(c,y,P)),
           (400, lambda c: hanger(c,y,P,True)+slacks(c,y,P)), (560, lambda c: hanger(c,y,P)+dress(c,y,P)),
           (708, lambda c: hanger(c,y,P)+knit(c,y,P))]
    return svg("0 0 800 420", grads("d1")+rail(y+8)+"".join(item(i,fn(cx)) for i,(cx,fn) in enumerate(parts)),
               "봉에 걸린 단정한 옷들: 검은 재킷, 흰 셔츠, 슬랙스, 검은 원피스, 니트", "dress__art")

def v2():   # two full outfits, shoes standing on one floor line
    P=Pen("d2"); y=22; floor=600
    suit = item(0, hanger(270,y,P)+slacks(270,y+118,P,"n")+blazer(270,y,P,"n"))
    gown = item(1, hanger(530,y,P)+dress(530,y,P))
    # each pair: the far shoe a little up and to the side, the near one in front
    shoes = (item(2, f'<g opacity=".8">{oxford(236,floor-8,P)}</g>'+oxford(204,floor,P))
             + item(3, f'<g opacity=".8">{heel(500,floor-8,P)}</g>'+heel(470,floor,P)))
    ground = f'<path d="M60 {floor+1} H740" stroke="{INK}" stroke-width="1.5" opacity=".35"/>'
    return svg("0 0 800 612", grads("d2")+rail(y+8)+ground+suit+gown+shoes,
               "정장 한 벌과 검은 원피스, 그리고 구두", "dress__art")

def v3():   # ink line drawing, red accents
    P=Pen("d3", line=True); y=22
    parts=[(92, lambda c: hanger(c,y,P)+blazer(c,y,P)), (240, lambda c: hanger(c,y,P)+shirt(c,y,P)),
           (400, lambda c: hanger(c,y,P,True)+slacks(c,y,P)), (560, lambda c: hanger(c,y,P)+dress(c,y,P)),
           (708, lambda c: hanger(c,y,P)+knit(c,y,P))]
    return svg("0 0 800 420", rail(y+8)+"".join(item(i,fn(cx)) for i,(cx,fn) in enumerate(parts)),
               "선으로 그린 단정한 옷들: 재킷, 셔츠, 슬랙스, 원피스, 니트", "dress__art")

def v4():   # flat lay on an even 3x2 grid, labels below each piece
    P=Pen("d4")
    def lab(x, y, t): return f'<text x="{x}" y="{y}" text-anchor="middle" font-family="Noto Sans KR, sans-serif" font-weight="700" font-size="20" fill="{INK}" letter-spacing="2">{t}</text>'
    # item drawers and their bounds relative to (cx, y): (x0, y0, x1, y1)
    pieces=[("재킷", lambda c,y: blazer(c,y,P), (-78,30,78,262)), ("셔츠", lambda c,y: shirt(c,y,P), (-72,30,72,250)),
            ("원피스", lambda c,y: dress(c,y,P), (-76,20,76,392)), ("슬랙스", lambda c,y: slacks(c,y,P), (-50,25,50,387)),
            ("니트", lambda c,y: knit(c,y,P), (-76,30,76,232)), ("구두", lambda c,y: oxford(c-108,y+60,P)+heel(c+6,y+60,P), (-110,10,104,62))]
    CW, CH, LABEL = 266, 300, 40
    body=grads("d4")
    for i,(t,fn,(x0,y0,x1,y1)) in enumerate(pieces):
        col, row = i % 3, i // 3
        cx0, cy0 = col*CW + CW/2, row*(CH+LABEL) + 10
        sc = min((CW-44)/(x1-x0), (CH-24)/(y1-y0))
        # place so the piece's bounds are centred in the cell
        tx = cx0 - sc*((x0+x1)/2); ty = cy0 + (CH - sc*(y1-y0))/2 - sc*y0
        body+=item(i, f'<g transform="translate({tx:.1f} {ty:.1f}) scale({sc:.3f})">{fn(0,0)}</g>' + lab(cx0, cy0 + CH + 24, t))
    return svg(f"0 0 {3*CW} {2*(CH+LABEL)+10}", body, "평평하게 펼친 단정한 옷들: 재킷, 셔츠, 원피스, 슬랙스, 니트, 구두", "dress__art")

if __name__ == "__main__":
    import sys
    figs="".join(f'\n      <div class="dress__v" data-v="{n}">{fn()}</div>' for n,fn in ((1,v1),(2,v2),(3,v3),(4,v4)))
    print(figs)
