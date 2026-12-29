"""Adds one city to the map: cuts its map, roads, addresses and places, then lists it in the app.
Usage: python3 tools/add_city.py "Chicago" US 41.9 -87.6
The GitHub workflow .github/workflows/add-city.yml runs this when the visitor bot asks for a new city.
New cities have no flood zones (those exist only for Toronto and Dallas).
Needs: pip install pmtiles mapbox-vector-tile pygeomag, and g++."""
import sys,os,json,math,re,shutil,subprocess,tempfile,unicodedata,urllib.request,datetime
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,".."); sys.path.insert(0,HERE)
import cities as C
LAT_HALF=0.35          # the box reaches about 39 km north and south of the centre
LON_KM_HALF=0.40       # and a little wider east and west, like Toronto's and Dallas's boxes
LIMIT_MB=900           # GitHub Pages publishes at most 1 GB, so stop here and keep room for the app

def slug(name):
    s=unicodedata.normalize("NFKD",name).encode("ascii","ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+","",s)[:40]   # like losangeles and newyork

def box(lat,lon):
    w=LON_KM_HALF/max(.2,math.cos(math.radians(lat)))
    return [round(lon-w,2),round(lat-LAT_HALF,2),round(lon+w,2),round(lat+LAT_HALF,2)]

def overlaps(a,b): return a[0]<b[2] and b[0]<a[2] and a[1]<b[3] and b[1]<a[3]

def newest_day():
    """The newest Protomaps daily build, trying today and the days before."""
    if os.environ.get("PMTILES_SOURCE"): return datetime.date.today().strftime("%Y%m%d")
    for back in range(0,8):
        d=(datetime.date.today()-datetime.timedelta(days=back)).strftime("%Y%m%d")
        try:
            r=urllib.request.Request(f"https://build.protomaps.com/{d}.pmtiles",headers={"Range":"bytes=0-126","User-Agent":"curl/8"})
            if len(urllib.request.urlopen(r,timeout=30).read())==127: return d
        except Exception: pass
    raise SystemExit("No Protomaps build found in the last week")

def run(cmd,cwd=None): print("+"," ".join(cmd),flush=True); subprocess.run(cmd,cwd=cwd,check=True)

def main():
    name,country,lat,lon=sys.argv[1].strip(),sys.argv[2].strip().upper(),float(sys.argv[3]),float(sys.argv[4])
    s=slug(name); d=C.load(); b=box(lat,lon)
    if not s or not re.fullmatch(r"[A-Z]{2}",country) or not (-85<lat<85 and -180<lon<180): raise SystemExit("Name, country or place is not valid")
    for c in d["cities"]:
        if c["slug"]==s: raise SystemExit(f"{name} is already on the map")
        if overlaps(b,c["bounds"]): raise SystemExit(f"{name} overlaps {c['name']}, which is already on the map")
    if max(C.site_mb(),d.get("repoMB",0))+90>LIMIT_MB: raise SystemExit(f"No room: the site is {C.site_mb()} MB and the repo about {d.get('repoMB',0)} MB, and GitHub suggests 1 GB")
    day=newest_day(); ver=day+".1"; py=sys.executable
    from pygeomag import GeoMag   # the compass lean, from the World Magnetic Model
    lean=round(GeoMag(coefficients_file="wmm/WMM_2025.COF").calculate(glat=lat,glon=lon,alt=0,time=datetime.date.today().year+.99).d)
    d["cities"].append({"slug":s,"name":name,"country":country,"centre":[round(lon,3),round(lat,3)],"bounds":b,"miles":country=="US","mb":90,"lean":lean})
    C.save(d); out=os.path.join(ROOT,"maps",s)
    try:
        run([py,os.path.join(HERE,"build_maps.py"),day,s])
        w=tempfile.mkdtemp(prefix="routes-"); R=os.path.join(HERE,"routes")
        run([py,os.path.join(R,"ext.py"),s],cwd=w); run([py,os.path.join(R,"poi.py"),s],cwd=w)
        open(os.path.join(w,s+".kinds"),"w").write("\n".join(json.load(open(os.path.join(w,s+".json")))["kinds"])+"\n")
        for prog in ("g","enc"): run(["g++","-O2","-std=c++17","-o",os.path.join(w,prog),os.path.join(R,prog+".cpp")])
        run(["./g",s],cwd=w); run(["./enc",s],cwd=w)
        run([py,os.path.join(R,"pack.py"),w,ver,s]); run([py,os.path.join(HERE,"slim_maps.py"),ver,s])
        shutil.rmtree(w,ignore_errors=True)
        m=json.load(open(os.path.join(out,"manifest.json")))
        d=C.load(); next(c for c in d["cities"] if c["slug"]==s)["mb"]=math.ceil(m["total"]/1e6)
        # GitHub keeps every old copy, so the repo grows by the whole new map. GitHub's own size number can be days behind.
        d["repoMB"]=d.get("repoMB",0)+math.ceil(m["total"]/1e6)
        C.save(d); C.write_app(); run([py,os.path.join(HERE,"make_test.py")])
        d=C.load(); C.save(d)   # siteMB again, now with the test copy
        if d["siteMB"]>LIMIT_MB: raise SystemExit(f"{name} is too big: the site would be {d['siteMB']} MB")
    except BaseException:
        d=C.load(); d["cities"]=[c for c in d["cities"] if c["slug"]!=s]; shutil.rmtree(out,ignore_errors=True); C.save(d); C.write_app(); raise
    print(f"Added {name}: {math.ceil(m['total']/1e6)} MB. The site is now {C.site_mb()} MB of 1,000.")

if __name__=="__main__": main()
