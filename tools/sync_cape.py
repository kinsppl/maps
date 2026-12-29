"""Saves the newest Revival Cape website inside the app, for when there is no internet.
Usage: python3 tools/sync_cape.py ../bluejesus/index.html, then python3 tools/make_test.py"""
import os,shutil,sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),".."); os.makedirs(R+"/cape",exist_ok=True); shutil.copy(sys.argv[1],R+"/cape/index.html"); print("cape website saved")
