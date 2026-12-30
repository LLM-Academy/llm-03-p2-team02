"""서버(3111)로 예시 서류를 읽어 두고, 체험판이 쓸 결과를 public/samples/docs.json 에 저장한다."""
import json,subprocess,urllib.request,uuid
out={}
for k in('lease','biz'):
    b=uuid.uuid4().hex;d=open(f'public/samples/{k}.png','rb').read()
    body=f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="{k}.png"\r\nContent-Type: image/png\r\n\r\n'.encode()+d+f'\r\n--{b}--\r\n'.encode()
    out[k]=json.load(urllib.request.urlopen(urllib.request.Request('http://localhost:3111/api/parse',body,{'Content-Type':f'multipart/form-data; boundary={b}'})))['data']
json.dump(out,open('/tmp/raw.json','w'))
subprocess.run(['npx','tsx','test/docs.ts'],check=True)
