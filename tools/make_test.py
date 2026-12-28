"""Copies the app into /test/, a separate test link that shares the city maps. Usage: python3 tools/make_test.py"""
import os,shutil,json,re,hashlib,subprocess,sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),".."); os.chdir(R); subprocess.run([sys.executable,"tools/stamp.py"],check=True)
shutil.rmtree("test",ignore_errors=True); os.makedirs("test")
L=json.load(open("shell.json"))
for f in L["files"]:
    os.makedirs(os.path.dirname("test/"+f["path"]) or "test",exist_ok=True); shutil.copy(f["path"],"test/"+f["path"])
shutil.copy("sw.js","test/sw.js")
m=json.load(open("test/manifest.webmanifest")); m["name"]=m["short_name"]="Map Test"; json.dump(m,open("test/manifest.webmanifest","w"))
h=open("test/index.html").read().replace('content="Offline Map"','content="Map Test"').replace("<title>Offline Map","<title>Map Test"); open("test/index.html","w").write(h)
for f in L["files"]: f["sha256"]=hashlib.sha256(open("test/"+f["path"],"rb").read()).hexdigest()
json.dump(L,open("test/shell.json","w"),indent=1); print("test copy ready")
