"""Run after any change to the app files: python3 tools/stamp.py
Lists every app file with its fingerprint, and gives the app a new version."""
import hashlib,json,os,re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
F=["index.html","styles.css","app.js","store.js","engine.js","trail.js","steps.js","ring.js","legal.js","locate.js","manifest.webmanifest","cape/index.html"]+sorted("kins/"+f for f in os.listdir("kins"))+sorted("vendor/"+f for f in os.listdir("vendor"))+sorted("icons/"+f for f in os.listdir("icons"))
L=[{"path":f,"sha256":hashlib.sha256(open(f,"rb").read()).hexdigest()} for f in F]
v=hashlib.sha256(json.dumps(L).encode()).hexdigest()[:10]
json.dump({"version":v,"files":L},open("shell.json","w"),indent=1)
s=re.sub(r"const VERSION = '.*?'",f"const VERSION = '{v}'",open("sw.js").read()); open("sw.js","w").write(s); print(v,len(L),"files")
