import sys,json
A=sys.argv[1]
shell=open(f"{A}/src/shell.html",encoding="utf-8").read()
seed=open(f"{A}/data.json",encoding="utf-8").read().replace("</","<\\/")
xl=open(f"{A}/lib/package/dist/xlsx.full.min.js",encoding="utf-8").read().replace("</script","<\\/script")
app=open(f"{A}/src/app.js",encoding="utf-8").read()
out=shell.replace("/*SEED*/",seed,1).replace("/*XLSX*/",xl,1).replace("/*APP*/",app,1)
open(f"{A}/GMP_Inspection_Workbench.html","w",encoding="utf-8").write(out)
print(len(out))
