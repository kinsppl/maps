import gzip,sys,json
from pmtiles.reader import MmapSource,all_tiles
import mapbox_vector_tile as M
c=sys.argv[1];S={}
skip={"bench","waste_basket","tree","bollard","gate","artwork","toilets","atm","vending_machine","charging_station","fence","address"}
with open(f"/tmp/{c}.pmtiles","rb") as f:
    for (z,x,y),d in all_tiles(MmapSource(f)):
        if z!=15: continue
        for q in M.decode(gzip.decompress(d)).get("pois",{}).get("features",[]):
            p=q["properties"];n=p.get("name:en") or p.get("name")
            if not n or p.get("kind") in skip or q["geometry"]["type"]!="Point": continue
            a,b=q["geometry"]["coordinates"]
            if 0<=a<4096 and 0<=b<4096: S.setdefault((n,p["kind"],(x*4096+a)>>9,((y+1)*4096-b)>>9),(x*4096+a,(y+1)*4096-b))
json.dump([[k[0],k[1],*v] for k,v in S.items()],open(f"{c}.pois.json","w"));print(c,len(S))
