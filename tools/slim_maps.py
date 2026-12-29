"""Makes the saved maps smaller. Run after build_maps.py, tools/routes/pack.py and flood_pack.py.
Usage: python3 tools/slim_maps.py 20261229.1 [vancouver,chicago]
Removes building shapes and shop points from the map tiles (house numbers stay) and compresses the other files.
Everything else in the tiles is copied as it is."""
import sys,os,glob,gzip,json,hashlib
from multiprocessing import Pool
from pmtiles.reader import all_tiles,Reader
from pmtiles.tile import zxy_to_tileid
from pmtiles.writer import Writer
try: from mapbox_vector_tile.Mapbox import vector_tile_pb2 as V
except ImportError: from mapbox_vector_tile import vector_tile_pb2 as V
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","maps")
def slim(d):
    t=V.tile(); t.ParseFromString(gzip.decompress(d)); o=V.tile()
    for l in t.layers:
        if l.name=="pois": continue
        if l.name!="buildings": o.layers.add().CopyFrom(l); continue
        keep=[f for f in l.features if f.type==1]
        if not keep: continue
        n=o.layers.add(); n.name=l.name; n.version=l.version; n.extent=l.extent; K={}; W={}
        for f in keep:
            g=n.features.add(); g.type=f.type; g.geometry.extend(f.geometry)
            if f.HasField("id"): g.id=f.id
            for i in range(0,len(f.tags),2):
                k=l.keys[f.tags[i]]; v=l.values[f.tags[i+1]]
                if k not in("kind","addr_housenumber","min_zoom"): continue
                b=v.SerializeToString()
                if k not in K: K[k]=len(K); n.keys.append(k)
                if b not in W: W[b]=len(W); n.values.add().CopyFrom(v)
                g.tags.extend([K[k],W[b]])
    return gzip.compress(o.SerializeToString(),9,mtime=0)
if __name__=="__main__":
    ver=sys.argv[1]
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
    from cities import table
    for c in table(sys.argv[2] if len(sys.argv)>2 else None):
        D=f"{R}/{c}"; m=json.load(open(D+"/manifest.json")); B=b"".join(open(f,"rb").read() for f in sorted(glob.glob(D+"/[0-9]*.bin"))); g=lambda o,l:B[o:o+l]
        r=Reader(g); h=r.header(); meta=r.metadata(); T=sorted(((zxy_to_tileid(*k),d) for k,d in all_tiles(g)),key=lambda v:v[0]); tmp=f"/tmp/slim-{c}.pmtiles"
        with Pool() as p: N=p.map(slim,[d for _,d in T],chunksize=64)
        with open(tmp,"wb") as f:
            w=Writer(f)
            for (t,_),d in zip(T,N): w.write_tile(t,d)
            w.finalize({k:h[k] for k in("tile_type","tile_compression","min_zoom","max_zoom","min_lon_e7","min_lat_e7","max_lon_e7","max_lat_e7","center_zoom","center_lon_e7","center_lat_e7")},meta)
        extra=[f["name"] for f in m["files"] if not f["name"][0].isdigit()]; E={}
        for n in extra:
            b=open(f"{D}/{n}","rb").read(); E[n]=b if b[:2]==b"\x1f\x8b" else gzip.compress(b,9,mtime=0)
        for f in glob.glob(D+"/[0-9]*.bin"): os.remove(f)
        files=[]
        def put(n,d): open(f"{D}/{n}","wb").write(d); files.append({"name":n,"size":len(d),"sha256":hashlib.sha256(d).hexdigest()})
        d=open(tmp,"rb").read(); P=m["piece"]
        for i in range(0,len(d),P): put(f"{i//P:03d}.bin",d[i:i+P])
        for n in extra: put(n,E[n])
        old=m["total"]; m.update(version=ver,mapSize=len(d),files=files,total=sum(f["size"] for f in files)); json.dump(m,open(D+"/manifest.json","w"))
        print(c,len(T),"tiles",round(old/1e6,1),"->",round(m["total"]/1e6,1),"MB,",len(files),"files",flush=True)
