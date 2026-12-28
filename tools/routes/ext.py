import gzip,sys,struct,json,collections
from pmtiles.reader import MmapSource,all_tiles
import mapbox_vector_tile as M
c=sys.argv[1]; names={"":0}; nl=[""]; cls=collections.Counter(); ow=collections.Counter(); acc=collections.Counter()
def nid(n):
    if n not in names: names[n]=len(nl); nl.append(n)
    return names[n]
kinds={}
R=open(f"{c}.roads","wb");A=open(f"{c}.addr","wb");P=[]
with open(f"/tmp/{c}.pmtiles","rb") as f:
    for (z,x,y),d in all_tiles(MmapSource(f)):
        if z!=15: continue
        t=M.decode(gzip.decompress(d)); X=x*4096; Y=(y+1)*4096
        for q in t.get("roads",{}).get("features",[]):
            p=q["properties"]; k=p.get("kind")
            if k in("rail","aeroway","ferry"): continue
            kd=p.get("kind_detail") or k; cls[(k,kd)]+=1; ow[p.get("oneway")]+=1; acc[p.get("access")]+=1
            g=q["geometry"]; L=g["coordinates"] if g["type"]=="MultiLineString" else [g["coordinates"]] if g["type"]=="LineString" else []
            fl=(1 if p.get("is_bridge") else 0)|(2 if p.get("is_tunnel") else 0)|(4 if p.get("oneway") in("yes","1","true",True) else 0)|(8 if p.get("oneway") in("-1","reverse") else 0)|(16 if p.get("access") in("no","private") else 0)
            n=nid(p.get("name:en") or p.get("name") or p.get("ref") or ""); ki=kinds.setdefault(kd,len(kinds))
            for l in L:
                R.write(struct.pack("<7i",x,y,n,ki,fl,len(l),0)); R.write(struct.pack(f"<{2*len(l)}i",*[v for a,b in l for v in(X+a,Y-b)]))
        for q in t.get("buildings",{}).get("features",[]):
            p=q["properties"]
            if p.get("kind")!="address" or q["geometry"]["type"]!="Point": continue
            a,b=q["geometry"]["coordinates"]
            if 0<=a<4096 and 0<=b<4096:
                h=str(p["addr_housenumber"]).encode()[:12]; A.write(struct.pack("<2i12s",X+a,Y-b,h))
        for q in t.get("places",{}).get("features",[]):
            p=q["properties"]; a,b=q["geometry"]["coordinates"]
            if 0<=a<4096 and 0<=b<4096 and p.get("name"): P.append([p["kind"],p.get("kind_detail"),p.get("name:en") or p["name"],X+a,Y-b,p.get("population",0)])
json.dump({"names":nl,"kinds":list(kinds),"places":P},open(f"{c}.json","w"))
print(c,cls.most_common(40),ow,acc,len(nl),collections.Counter((p[0],p[1]) for p in P),flush=True)
