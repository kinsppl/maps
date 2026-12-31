"""Saves the newest Revival Cape website inside the app, for when there is no internet.
The copy never counts visits: the map promises that data stays on the phone.
Usage: python3 tools/sync_cape.py ../bluejesus/index.html, then python3 tools/make_test.py"""
import os,re,sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),".."); os.makedirs(R+"/cape",exist_ok=True)
s=open(sys.argv[1],newline="").read()
def cut(pattern,new=""):
    global s
    s,n=re.subn(pattern,lambda m:new,s,flags=re.S); assert n==1,(n,pattern)
cut(r'<script src="https://jaywhynot-server\.kinsppl\.workers\.dev/v\.js"[^>]*></script>')
cut(r"<script>\(\(\) => \{ const b = document\.getElementById\('count-me'\).*?</script>")
cut(r"<h3>Stop the counting</h3>.*?(?=<h3>)")
cut(r"We count visits to this website\. (?=<a href=\"#privacy\">)")
cut(r"<h3>When you visit</h3>","<h3>When you visit</h3><p>This copy inside the map does not count visits. This is what our website does:</p>")
assert "/v.js" not in s and "count-me" not in s
open(R+"/cape/index.html","w",newline="").write(s); print("cape website saved, without the visit counter")
