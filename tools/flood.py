"""Downloads official flood zones. Usage: python3 tools/flood.py <work folder>
Toronto: TRCA regulatory flood plain. Dallas: FEMA National Flood Hazard Layer, 1% yearly chance zones."""
import json,sys,os,time,urllib.request as r,urllib.parse as p
from concurrent.futures import ThreadPoolExecutor
W=sys.argv[1]; os.makedirs(W,exist_ok=True)
T="https://services1.arcgis.com/d0ZCwU7eGKVeNiEE/arcgis/rest/services/Floodline_TRCA_Polygon/FeatureServer/1/query"
F="https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query"
def g(u,**q):
    err=None
    for i in range(40):
        try:
            d=json.loads(r.urlopen(r.Request(u+"?"+p.urlencode(q),headers={"User-Agent":"offline-map-build"}),timeout=90).read())
            if "error" in d: raise Exception(str(d["error"])[:150])
            return d
        except Exception as e: err=e; time.sleep(min(2+i,12))
    raise err
def pages(u,step,**q):
    out=[];o=0
    while True:
        d=g(u,f="geojson",outSR=4326,resultOffset=o,resultRecordCount=step,**q); f=d.get("features",[]); out+=f
        if len(f)<step and not d.get("exceededTransferLimit") and not d.get("properties",{}).get("exceededTransferLimit"): return out
        o+=len(f)
def cell(b):
    n=f"{W}/f_{b[0]}_{b[1]}.json"
    if not os.path.exists(n):
        f=pages(F,500,where="SFHA_TF='T'",geometry=",".join(map(str,b)),geometryType="esriGeometryEnvelope",inSR=4326,spatialRel="esriSpatialRelIntersects",outFields="OBJECTID,FLD_ZONE",maxAllowableOffset=0.00008,geometryPrecision=6)
        json.dump(f,open(n,"w")); print(b,len(f),flush=True)
if __name__=="__main__":
    f=pages(T,300,where="1=1",outFields="*",geometryPrecision=6); json.dump(f,open(f"{W}/trca.json","w")); print("TRCA",len(f),f[0]["properties"],flush=True)
    C="https://services1.arcgis.com/d0ZCwU7eGKVeNiEE/arcgis/rest/services/CA_Boundaries_Update_2023/FeatureServer/0/query"
    f=pages(C,20,where="1=1",geometry="-79.8,43.4,-78.9,44.1",geometryType="esriGeometryEnvelope",inSR=4326,spatialRel="esriSpatialRelIntersects",outFields="CA_Name",maxAllowableOffset=0.0002,geometryPrecision=5); json.dump(f,open(f"{W}/ca.json","w")); print([q["properties"]["CA_Name"] for q in f],flush=True)
    cs=[(round(-97.55+.13*i,2),round(32.5+.125*j,3),round(-97.55+.13*(i+1),2),round(32.5+.125*(j+1),3)) for i in range(9) for j in range(6)]
    with ThreadPoolExecutor(3) as e: list(e.map(cell,cs))
    print("done",flush=True)
