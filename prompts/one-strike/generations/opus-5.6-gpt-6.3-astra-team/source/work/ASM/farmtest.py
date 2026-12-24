import os,sys,json,subprocess,time,glob,shutil
R=os.path.abspath("tmp/farmtest"); shutil.rmtree(R,ignore_errors=True); os.makedirs(R+"/scenes"); shutil.copy("render/scenes/S08.blend",R+"/scenes/S08.blend")
env={**os.environ,"FARM_R":R}; PY=sys.executable; J=lambda *a:os.path.join(R,*a)
json.dump({"S08":{"rev":1,"percent":50,"samples":16}},open(J("APPROVED.json"),"w")); json.dump({"procs":2},open(J("farm.json"),"w"))
F=lambda *a:subprocess.run([PY,"render/farm.py",*a],env=env,capture_output=True,text=True).stdout
n=lambda:len(glob.glob(J("frames","S08","0*.exr")))
p=subprocess.Popen([PY,"-u","render/farm.py","run"],env=env,stdout=open(J("run.txt"),"w"),stderr=subprocess.STDOUT)
def until(k,s=40):
    t=time.time()
    while n()<k and time.time()-t<s: time.sleep(.2)
    return n()
print("frames",until(12)); F("pause"); time.sleep(4); a=n(); time.sleep(2); print("paused holds:",a==n(),a); F("resume"); print("resumed",until(a+8))
# crash only workers of this test: blender processes whose command line holds the sandbox path
subprocess.run(["powershell","-NoProfile","-Command","Get-CimInstance Win32_Process -Filter \"name='blender.exe'\" | ? { $_.CommandLine -like '*farmtest*' } | % { Stop-Process -Id $_.ProcessId -Force }"])
print("after crash",until(72,60)); time.sleep(3); json.dump({"S08":{"rev":2,"percent":50,"samples":16,"frames":"10-14"}},open(J("APPROVED.json"),"w")); time.sleep(4); print("rev2",until(72)); time.sleep(3)
print(F("status")); p.kill(); p.wait(); print(open(J("run.txt")).read()); print("left over", glob.glob(J("frames","S08","*.lock"))+glob.glob(J("frames","S08","_tmp*")), "old", len(glob.glob(J("frames","_old","*","*"))))
