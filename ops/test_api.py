import os,sys,time,subprocess,requests,secrets,sqlite3,tempfile
with tempfile.TemporaryDirectory() as tmp:
 key=secrets.token_hex(22)
 db=tmp+'/test.db'
 server=subprocess.Popen([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'checks.py')],env={**os.environ,'PANTRY_DB':db,'PANTRY_WRITE_KEY':key})
 try:
  time.sleep(.4)
  u='http://127.0.0.1:8032/checks'
  auth={'Authorization':'Bearer '+key}
  assert requests.get(u).json()=={}
  assert requests.post(u,json={'id':3,'state':'empty'}).status_code==403
  assert requests.post(u,json={'id':9,'state':'low'},headers=auth).status_code==400
  assert requests.post(u,json={'id':2,'state':'low'},headers=auth).json()['2']['state']=='low'
  assert requests.get(u).json()['2']['state']=='low'
  with sqlite3.connect(db) as con:con.execute('update cabinet set at=0')
  assert requests.get(u).json()=={}
  print('checks passed')
 finally: server.terminate();server.wait()
