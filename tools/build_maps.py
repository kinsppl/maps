"""Cuts the city maps out of a Protomaps daily build.
Usage: python3 tools/build_maps.py 20261228 [vancouver,chicago]
Needs: pip install pmtiles mapbox-vector-tile
Writes maps/<city>/NNN.bin (4 MB pieces), help.json and manifest.json."""
import sys,os,math,gzip,json,hashlib,time,shutil,urllib.request
from concurrent.futures import ThreadPoolExecutor
from pmtiles.tile import deserialize_header,deserialize_directory,zxy_to_tileid,find_tile,TileType,Compression
from pmtiles.writer import Writer
import mapbox_vector_tile as M
DAY=sys.argv[1]; U=f"https://build.protomaps.com/{DAY}.pmtiles"; PIECE=4*1024*1024
CITY={"toronto":("Toronto",(-79.80,43.40,-78.90,44.10),(-79.383,43.653)),
      "dallas":("Dallas",(-97.55,32.50,-96.38,33.25),(-96.797,32.777)),
      "chicago":("Chicago",(-88.15,41.55,-87.45,42.20),(-87.629,41.878)),"newyork":("New York",(-74.30,40.48,-73.65,41.00),(-73.985,40.750)),
      "losangeles":("Los Angeles",(-118.70,33.65,-117.75,34.35),(-118.250,34.050)),"vancouver":("Vancouver",(-123.30,49.00,-122.40,49.42),(-123.117,49.281))}
if len(sys.argv)>2: CITY={k:CITY[k] for k in sys.argv[2].split(",")}
KIND={"hospital":"hospital","pharmacy":"pharmacy","supermarket":"food","grocery":"food","drinking_water":"water"}
def get(o,l):
    err=None
    for i in range(6):
        try:
            r=urllib.request.Request(U,headers={"Range":f"bytes={o}-{o+l-1}","User-Agent":"curl/8"})
            d=urllib.request.urlopen(r,timeout=90).read(); assert len(d)==l; return d
        except Exception as e: err=e; time.sleep(1+i)
    raise err
H=deserialize_header(get(0,127)); root=deserialize_directory(get(H["root_offset"],H["root_length"])); leaf={}
META=json.loads(gzip.decompress(get(H["metadata_offset"],H["metadata_length"])))
def look(t):
    e=find_tile(root,t)
    while e and e.run_length==0:
        if e.offset not in leaf: leaf[e.offset]=deserialize_directory(get(H["leaf_directory_offset"]+e.offset,e.length))
        e=find_tile(leaf[e.offset],t)
    return e
def xy(lon,lat,z):
    n=2**z; return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def lonlat(x,y,z):
    n=2**z; return x/n*360-180,math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n))))
root_dir=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","maps")
for c,(name,b,centre) in CITY.items():
    want=[]
    for z in range(16):
        x0,y0=xy(b[0],b[3],z);x1,y1=xy(b[2],b[1],z)
        for x in range(x0,x1+1):
            for y in range(y0,y1+1):
                t=zxy_to_tileid(z,x,y); e=look(t)
                if e: want.append((t,z,x,y,e.offset,e.length))
    want.sort(); blobs=sorted({(w[4],w[5]) for w in want}); runs=[]
    for o,l in blobs:
        if runs and o-runs[-1][1]<200000 and o+l-runs[-1][0]<8000000: runs[-1][1]=max(runs[-1][1],o+l); runs[-1][2].append((o,l))
        else: runs.append([o,o+l,[(o,l)]])
    print(c,len(want),"tiles",len(runs),"requests",flush=True); data={}
    def fetch(r):
        d=get(H["tile_data_offset"]+r[0],r[1]-r[0])
        for o,l in r[2]: data[o]=d[o-r[0]:o-r[0]+l]
    with ThreadPoolExecutor(8) as p: list(p.map(fetch,runs))
    out=os.path.join(root_dir,c); shutil.rmtree(out,ignore_errors=True); os.makedirs(out)
    tmp=f"/tmp/{c}.pmtiles"; pts={}
    with open(tmp,"wb") as f:
        w=Writer(f)
        for t,z,x,y,o,l in want:
            w.write_tile(t,data[o])
            if z==15:
                for q in M.decode(gzip.decompress(data[o])).get("pois",{}).get("features",[]):
                    k=KIND.get(q["properties"].get("kind"))
                    if not k or q["geometry"]["type"]!="Point": continue
                    px,py=q["geometry"]["coordinates"]
                    if not(0<=px<4096 and 0<=py<4096): continue
                    lon,lat=lonlat(x+px/4096,y+1-py/4096,15)
                    pts[(k,round(lon,5),round(lat,5))]=q["properties"].get("name:en") or q["properties"].get("name") or ""
        w.finalize({"tile_type":TileType.MVT,"tile_compression":Compression.GZIP,"min_zoom":0,"max_zoom":15,
          "min_lon_e7":int(b[0]*1e7),"min_lat_e7":int(b[1]*1e7),"max_lon_e7":int(b[2]*1e7),"max_lat_e7":int(b[3]*1e7),
          "center_zoom":12,"center_lon_e7":int(centre[0]*1e7),"center_lat_e7":int(centre[1]*1e7)},
          {"attribution":"© OpenStreetMap contributors, Protomaps","vector_layers":META.get("vector_layers",[])})
    files=[];size=os.path.getsize(tmp)
    def put(n,d): open(os.path.join(out,n),"wb").write(d); files.append({"name":n,"size":len(d),"sha256":hashlib.sha256(d).hexdigest()})
    with open(tmp,"rb") as f:
        i=0
        while d:=f.read(PIECE): put(f"{i:03d}.bin",d); i+=1
    # drop repeats of the same named place within about 60 m
    keep=[]
    for (k,lo,la),n in sorted(pts.items(),key=lambda v:(v[0][0],v[1])):
        if n and any(q[0]==k and q[1]==n and abs(q[2]-lo)<.0007 and abs(q[3]-la)<.0006 for q in keep[-40:]): continue
        keep.append([k,n,lo,la])
    put("help.json",json.dumps(keep,ensure_ascii=False,separators=(",",":")).encode())
    total=sum(q["size"] for q in files)
    json.dump({"city":c,"name":name,"version":DAY,"piece":PIECE,"mapSize":size,"total":total,"bounds":b,"centre":centre,"files":files},open(os.path.join(out,"manifest.json"),"w"))
    n={}
    for q in keep: n[q[0]]=n.get(q[0],0)+1
    print(c,round(total/1e6,1),"MB",len(files),"files",n,flush=True)
