"""Turns the downloads of flood.py into maps/<city>/flood.json. Usage: python3 tools/flood_pack.py <work folder>"""
import json,sys,os,glob
from shapely.geometry import shape,box,mapping
from shapely.ops import unary_union
from shapely import make_valid,set_precision
W=sys.argv[1]; R=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","maps")
CITY={"toronto":(-79.80,43.40,-78.90,44.10),"dallas":(-97.55,32.50,-96.38,33.25)}
SRC={"toronto":json.load(open(f"{W}/trca.json")),"dallas":[]}; seen=set()
for f in glob.glob(f"{W}/f_*.json"):
    for q in json.load(open(f)):
        i=q["properties"]["OBJECTID"]
        if i not in seen: seen.add(i); SRC["dallas"].append(q)
for c,b in CITY.items():
    g=[make_valid(shape(q["geometry"])).buffer(0) for q in SRC[c] if q.get("geometry")]
    raw=unary_union(g); out=[]; n=12; w=(b[2]-b[0])/n; h=(b[3]-b[1])/n; area=0
    for i in range(n):
        for j in range(n):
            t=raw.intersection(box(b[0]+w*i,b[1]+h*j,b[0]+w*(i+1),b[1]+h*(j+1)))
            if t.is_empty: continue
            t=set_precision(t.simplify(0.00006),0.00001).buffer(0); area+=t.area
            if not t.is_empty: out.append({"type":"Feature","properties":{},"geometry":mapping(t)})
    if c=="toronto": # parts of the map that this flood data does not cover
        ca=json.load(open(f"{W}/ca.json")); u=lambda t:unary_union([make_valid(shape(q["geometry"])) for q in ca if ("Toronto" in q["properties"]["CA_Name"])==t])
        no=set_precision(u(False).difference(u(True).buffer(0.0005)).intersection(box(*b)).simplify(0.0003),0.00001).buffer(0)
        for q in getattr(no,"geoms",[no]):
            if q.area<0.0004: continue
            out.append({"type":"Feature","properties":{"no":1},"geometry":mapping(q)}); x0,y0,x1,y1=q.bounds; k=4
            for i in range(k):
                for j in range(k):
                    t=q.intersection(box(x0+(x1-x0)*i/k,y0+(y1-y0)*j/k,x0+(x1-x0)*(i+1)/k,y0+(y1-y0)*(j+1)/k))
                    if t.area>0.0012: z=t.representative_point(); out.append({"type":"Feature","properties":{"no":1},"geometry":{"type":"Point","coordinates":[round(z.x,5),round(z.y,5)]}})
    s=json.dumps({"type":"FeatureCollection","features":out},separators=(",",":")); open(f"{R}/{c}/flood.json","w").write(s)
    k=raw.intersection(box(*b)).area; print(c,len(SRC[c]),"zones",round(len(s)/1e6,1),"MB, area kept",round(100*area/k,2),"%, extent",[round(v,2) for v in raw.bounds])
