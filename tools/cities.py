"""The list of cities on the map lives in cities.json. This file reads and writes it,
and copies the list into app.js and index.html, so every tool and the app agree.
Usage: python3 tools/cities.py   (rewrites app.js and index.html from cities.json)"""
import json,os,re,subprocess
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..")
FILE=os.path.join(ROOT,"cities.json")
TICK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>'

def load(): return json.load(open(FILE))
def save(d):
    d["siteMB"]=site_mb()
    with open(FILE,"w") as f: json.dump(d,f,indent=1,ensure_ascii=False); f.write("\n")
def table(only=None):
    """{slug: (name, bounds, centre)} for the map tools. only: slugs with commas (vancouver,chicago), or None for all."""
    want=None if only is None else set(only.split(","))
    t={c["slug"]:(c["name"],tuple(c["bounds"]),tuple(c["centre"])) for c in load()["cities"] if want is None or c["slug"] in want}
    assert want is None or set(t)==want,f"not in cities.json: {sorted(want-set(t))}"
    return t

def site_mb():
    """Size of everything GitHub Pages publishes: every file in the repo except .git."""
    try: names=subprocess.run(["git","ls-files","-co","--exclude-standard"],cwd=ROOT,capture_output=True,text=True,check=True).stdout.split("\n")
    except Exception: names=[os.path.relpath(os.path.join(a,f),ROOT) for a,_,fs in os.walk(ROOT) if "/.git" not in a+"/" for f in fs]
    return round(sum(os.path.getsize(os.path.join(ROOT,n)) for n in names if n and os.path.isfile(os.path.join(ROOT,n)))/1e6)

def esc(s): return s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;").replace('"',"&quot;")
def write_app():
    cs=load()["cities"]
    js="const CITY = {\n"+",\n".join(f"  {c['slug'] if re.fullmatch(r'[a-z_][a-z0-9_]*',c['slug']) else json.dumps(c['slug'])}: {{ name: {json.dumps(c['name'],ensure_ascii=False)}, centre: {json.dumps(c['centre'])}, bounds: {json.dumps(c['bounds'])}, miles: {'true' if c['miles'] else 'false'}, mb: {c['mb']}, lean: {c['lean']} }}" for c in cs)+"\n};"
    p=os.path.join(ROOT,"app.js"); s=open(p).read()
    s2=re.sub(r"const CITY = \{\n.*?\n\};",lambda m:js,s,count=1,flags=re.S)
    assert s2!=s or js in s,"CITY block not found in app.js"
    open(p,"w").write(s2)
    html="\n".join(f'      <button data-city="{c["slug"]}">{esc(c["name"])}{TICK}</button>' for c in cs)
    p=os.path.join(ROOT,"index.html"); s=open(p).read()
    s2=re.sub(r'(<div id="cities"[^>]*>\n)(?:      <button data-city="[^"]+">.*?</button>\n)+',lambda m:m.group(1)+html+"\n",s,count=1)
    assert s2!=s or html in s,"city buttons not found in index.html"
    open(p,"w").write(s2)

if __name__=="__main__": write_app(); print("app.js and index.html list",len(load()["cities"]),"cities")
