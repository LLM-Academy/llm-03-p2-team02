"""예시 서류를 실제로 읽은 결과를 저장한다. 시연 중 읽기가 멈추면 이 결과를 쓴다."""
import json,subprocess
U='http://localhost:3111';o={}
for k in('notice','biz','lease'):
    a=json.loads(subprocess.run(['curl','-s','--noproxy','localhost','-F',f'file=@public/samples/{k}.png',U+'/api/parse'],capture_output=True,text=True).stdout)['data']
    r=json.loads(subprocess.run(['curl','-s','--noproxy','localhost','-H','content-type: application/json','-d',json.dumps({'kind':k,'rawText':a['rawText'],'secondText':a['secondText']}),U+'/api/extract'],capture_output=True,text=True).stdout)['data']
    o[k]={'read':r,'lines':a['lines']};print(k,r['fields'],r['unclear'])
json.dump(o,open('public/samples/backup.json','w'),ensure_ascii=False)
