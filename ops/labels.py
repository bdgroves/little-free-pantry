"""Generate the seven cabinet QR labels only for a tested installation URL."""
import sys,qrcode
from urllib.parse import urlsplit
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
url=sys.argv[1]
if urlsplit(url).scheme!='https' or '#' in url:raise SystemExit('Pass the verified HTTPS page URL.')
c=canvas.Canvas('cabinet-labels.pdf',pagesize=(612,792))
c.setTitle('Lakewood Rotary | Cabinet check labels')
for i,name in enumerate(['Lakewood Presbyterian','Kings Chapel','Newgrove Avenue','Tillicum Community Center','Springbrook Park','Steilacoom Community Center','Living Access Support Alliance']):
 x,y=25+285*(i%2),610-183*(i//2)
 dest=url+'#check-'+str(i+1)
 c.setStrokeColorRGB(.72,.77,.78);c.roundRect(x,y,277,160,6)
 c.drawImage(ImageReader(qrcode.make(dest).get_image()),x+7,y+30,102,102)
 c.setFillColorRGB(.05,.21,.31);c.setFont('Helvetica-Bold',13);c.drawString(x+111,y+103,'Pantry '+str(i+1))
 c.setFont('Helvetica',10);c.drawString(x+111,y+86,'Volunteer cabinet check')
 c.setFont('Helvetica-Bold',9);c.drawString(x+111,y+63,name)
 c.drawString(x+111,y+48,'Rotary Club of Lakewood')
 c.linkURL(dest,(x,y,x+277,y+160),relative=0)
c.save()
