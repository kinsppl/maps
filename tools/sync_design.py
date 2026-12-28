"""Copies the Kinsppl parts this app uses, unchanged, from a copy of kinsppl/design-system into kins/.
Usage: python3 tools/sync_design.py <folder of kinsppl/design-system>   then: python3 tools/stamp.py
Never edit the files in kins/ by hand. Change the part in the design system first, then run this again."""
import os,subprocess,sys
D=os.path.abspath(sys.argv[1]); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),"..")); os.makedirs("kins",exist_ok=True)
rev=subprocess.run(["git","-C",D,"rev-parse","--short","HEAD"],capture_output=True,text=True).stdout.strip()
note=f"/* Copied unchanged from kinsppl/design-system {rev}. Do not edit here. */\n"
for f in ["tokens.css","glass.css","buttons.css","sheet.css"]: open("kins/"+f,"w").write(note+open(f"{D}/css/{f}").read())
want=[".tabs {",".tabs button {",".tabs button[aria",".panel {",".tag {",".btn.secondary.danger",".lab {",".two {"]
L=open(f"{D}/css/screens.css").read().split("\n"); out=[]
for w in want:
    m=[l for l in L if l.startswith(w)]
    if not m: sys.exit(f"The design system no longer has: {w}")
    out+=m
open("kins/screens.css","w").write(note+"\n".join(out)+"\n"); print("parts copied from",rev)
