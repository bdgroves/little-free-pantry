"""Optional private write API. Place behind HTTPS on the site's own origin."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import os,json,time,sqlite3,secrets
TOKEN=os.environ['PANTRY_WRITE_KEY']
DB=os.environ['PANTRY_DB']
if len(TOKEN)<24: raise ValueError('Use a long random team key.')
with sqlite3.connect(DB) as db:
 db.execute('CREATE TABLE IF NOT EXISTS cabinet (id INTEGER PRIMARY KEY, state TEXT, at INTEGER)')
class Checks(BaseHTTPRequestHandler):
 def reply(self,code,data):
  payload=json.dumps(data).encode()
  self.send_response(code)
  self.send_header('Content-Type','application/json')
  self.send_header('Cache-Control','no-store')
  self.send_header('Content-Length',str(len(payload)))
  self.end_headers()
  self.wfile.write(payload)
 def do_GET(self):
  if self.path!='/checks':return self.reply(404,{})
  with sqlite3.connect(DB) as db:
   rows=db.execute('SELECT id,state,at FROM cabinet WHERE at>?',(int(time.time()*1000)-86400000,))
   self.reply(200,{i:dict(state=s,at=t) for i,s,t in rows})
 def do_POST(self):
  if self.path!='/checks':return self.reply(404,{})
  if not secrets.compare_digest(self.headers.get('Authorization','').encode(),('Bearer '+TOKEN).encode()):
   return self.reply(403,{})
  try:
   length=int(self.headers.get('Content-Length','0'))
   if not 0<length<=200:raise ValueError
   obj=json.loads(self.rfile.read(length))
   i,s=obj['id'],obj['state']
   if type(i)!=int or not 1<=i<=7 or s not in ['full','low','empty','repair','unknown']:raise ValueError
  except (ValueError,TypeError,KeyError):return self.reply(400,{})
  with sqlite3.connect(DB) as db:
   if s=='unknown':db.execute('DELETE FROM cabinet WHERE id=?',(i,))
   else:db.execute('INSERT OR REPLACE INTO cabinet VALUES (?,?,?)',(i,s,int(time.time()*1000)))
  self.do_GET()
if __name__=='__main__':
 ThreadingHTTPServer(('127.0.0.1',int(os.getenv('PORT','8032'))),Checks).serve_forever()
