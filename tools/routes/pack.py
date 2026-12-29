"""Adds roads, addresses and place names to maps/<city>, after ext.py, poi.py, g and enc have run.
Usage: python3 tools/routes/pack.py <work folder> <version> [vancouver,chicago]"""
import json,sys,os,hashlib,shutil
W,V=sys.argv[1],sys.argv[2]; R=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","maps")
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
from cities import table
for c in table(sys.argv[3] if len(sys.argv)>3 else None):
    j=json.load(open(f"{W}/{c}.json")); p=json.load(open(f"{W}/{c}.pois.json")); kinds=sorted({q[1] for q in p}); ki={k:i for i,k in enumerate(kinds)}
    seen=set(); pl=[]
    for k,d,n,x,y,pop in j["places"]:
        if (n,x>>12,y>>12) in seen: continue
        seen.add((n,x>>12,y>>12)); pl.append([n,d or k,x,y])
    d=os.path.join(R,c)
    json.dump({"names":j["names"],"places":pl,"kinds":kinds,"pois":[[n,ki[k],x,y] for n,k,x,y in p]},open(f"{d}/search.json","w"),ensure_ascii=False,separators=(",",":"))
    shutil.copy(f"{W}/{c}.roads.bin",f"{d}/roads.bin"); shutil.copy(f"{W}/{c}.addr.bin",f"{d}/addr.bin")
    m=json.load(open(f"{d}/manifest.json")); m["files"]=[f for f in m["files"] if f["name"] not in("roads.bin","addr.bin","search.json","flood.json")]
    for n in("roads.bin","addr.bin","search.json","flood.json"):
        if not os.path.exists(f"{d}/{n}"): continue   # some cities have no flood map yet
        b=open(f"{d}/{n}","rb").read(); m["files"].append({"name":n,"size":len(b),"sha256":hashlib.sha256(b).hexdigest()})
    m["version"]=V; m["total"]=sum(f["size"] for f in m["files"]); json.dump(m,open(f"{d}/manifest.json","w")); print(c,round(m["total"]/1e6,1),"MB")
