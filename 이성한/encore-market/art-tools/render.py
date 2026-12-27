# 3D 장면을 그려 복사기로 뜬 것 같은 흑백 그림으로 바꾼다. 사용: python art-tools/render.py src/art
import sys,io,base64,math,numpy as np
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
from PIL import Image
from scipy import ndimage as N
COMMON='''precision highp float;uniform vec2 R;uniform float K;
float h1(float n){return fract(sin(n*91.345)*47453.5);}float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cyl(vec3 p,float r,float h){vec2 d=abs(vec2(length(p.xy),p.z))-vec2(r,h);return min(max(d.x,d.y),0.)+length(max(d,0.));}
float tor(vec3 p,float a,float b){return length(vec2(length(p.xy)-a,p.z))-b;}
float seg(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
vec3 pm(vec3 p,float n){float a=atan(p.y,p.x),s=6.28318/n;a=mod(a+s*.5,s)-s*.5;return vec3(length(p.xy)*vec2(cos(a),sin(a)),p.z);}
'''
SC={
'speaker':('''float map(vec3 p){p.yz*=rot(.34);p.xz*=rot(-.42);float r=length(p.xy);
 float cone=p.z-(-.95+TT+.62*r+.022*sin(r*46.));float d=max(max(cone,-(cone+.05)),r-1.22);
 d=min(d,length(p-vec3(0,0,-.92+TT))-.36);d=min(d,tor(p-vec3(0,0,-.12),1.30,.11));d=min(d,max(cyl(p-vec3(0,0,-.2),1.72,.10),1.42-r));
 d=min(d,tor(p-vec3(0,0,-.08),1.70,.035));vec3 q=pm(p,8.);d=min(d,cyl(q-vec3(1.57,0,-.08),.065,.07));
 q=pm(p,4.);q.xy=pm(vec3(p.xy*rot(.785),p.z),4.).xy;d=min(d,box(q-vec3(2.02,0,-.3),vec3(.34,.16,.10),.03));
 vec3 b=p-vec3(0,0,-1.0);float f=max(box(b,vec3(2.35,2.9,.55),.12),1.66-r);f=max(f,-(abs(abs(b.x)-2.12)-.03));d=min(d,f);
 for(int i=0;i<4;i++){float y=2.12+float(i)*.17;d=min(d,box(p-vec3(0,y,-.42),vec3(1.7,.035,.06),.02));d=min(d,box(p-vec3(0,-y,-.42),vec3(1.7,.035,.06),.02));}
 return d;}''','vec3(0,0,6.2)','vec3(0,0,-.3)',1.95,(1200,1400)),
'mic':('''float map(vec3 p){p.xz*=rot(.55+TT);p.y-=.35;vec3 q=p;q.z*=1.25;float body=box(q,vec3(.92,1.32,.62),.60)*.8;
 float sl=abs(mod(p.x+.13,.26)-.13)-.062;float a=abs(p.y)-1.02;float cut=max(max(-sl,a),-(q.z*.0+.0));float d=max(body,-max(max(.062-abs(mod(p.x+.13,.26)-.13),abs(p.y)-1.05),-1.)*0.-1e3*0.);
 float inner=box(q,vec3(.80,1.2,.50),.5)*.8;float gap=max(.055-abs(mod(p.x+.13,.26)-.13),abs(p.y)-1.12);
 d=max(body,-max(abs(mod(p.x,.26)-.13)-.055,abs(p.y)-1.08));d=min(d,inner);
 for(int i=0;i<3;i++){float y=-.42+float(i)*.42;d=min(d,max(box(q,vec3(.965,1.36,.665),.62)*.8,abs(p.y-y)-.055));}
 d=min(d,box(p-vec3(0,0,.52),vec3(.14,1.22,.06),.05));d=min(d,cyl((p-vec3(0,-1.62,0)).xzy,.30,.22));d=min(d,cyl((p-vec3(0,-1.62,0)).xzy,.36,.05));
 d=min(d,tor((p-vec3(0,-1.42,0)).xzy,.33,.04));d=min(d,cyl((p-vec3(0,-3.4,0)).xzy,.13,1.7));d=min(d,cyl((p-vec3(0,-2.4,0)).xzy,.19,.16));
 vec3 c=p-vec3(.0,-2.2,-.2);float t=c.y*2.2;d=min(d,length(vec2(c.x-.55-.25*sin(t),c.z+.2*cos(t)))*.6-.045);return d*.8;}''','vec3(0,-.35,6.4)','vec3(0,-.25,0)',2.0,(1200,1400)),
'bridge':('''float map(vec3 p){p.z-=TT;float d=box(p-vec3(0,-.55,-20.),vec3(1.9,.10,40.),.02);d=min(d,box(vec3(abs(p.x)-1.85,p.y+.36,p.z+20.),vec3(.05,.12,40.),.02));
 vec3 q=p;q.z=mod(p.z+3.,12.)-6.;float x=abs(q.x);
 float lean=x-(2.15-.16*(q.y));d=min(d,box(vec3(lean,q.y-2.3,q.z),vec3(.20,4.2,.24),.04)*.95);d=min(d,box(vec3(lean,q.y-2.3,abs(q.z)-.25),vec3(.05,4.2,.05),.01)*.95);
 for(int i=0;i<4;i++){float y=.95+float(i)*1.45;d=min(d,box(q-vec3(0,y,0),vec3(1.95-.16*y,.13,.18),.03));}
 for(int i=0;i<3;i++){float y=1.67+float(i)*1.45;float w=1.95-.16*y;vec3 c=vec3(x,q.y,q.z);d=min(d,seg(c,vec3(0,y-.6,0),vec3(w,y+.6,0),.05));d=min(d,seg(c,vec3(w,y-.6,0),vec3(0,y+.6,0),.05));}
 float s=q.z/6.;float cy=.35+5.9*s*s;vec3 c=vec3(x-(2.05-.13*cy),p.y-cy,0);d=min(d,(length(c.xy)-.075)*.55);
 float hz=abs(mod(p.z,.8)-.4);d=min(d,max(length(vec2(x-(2.0-.12*p.y),hz-.0))-.022,p.y-cy)*.7);
 d=min(d,box(vec3(x-.75,p.y+.445,mod(p.z,1.6)-.8),vec3(.035,.012,.4),.0));return d;}''','vec3(0,.05,5.2)','vec3(0,1.9,-3.)',1.05,(1200,1400)),
# 장바구니: 뒤 손잡이와 앞판을 따로 그려 사이에 음반을 끼운다
'bagback':('''float map(vec3 p){vec3 q=p-vec3(.05,.05,-.22);float y=q.y-1.02;float a=y>0.?abs(length(q.xy-vec2(0,1.02))-.46):abs(abs(q.x)-.46);a-=.008*sin(q.y*9.);return max(max(a-.075,abs(q.z+.02*sin(q.x*8.))-.018),.3-q.y)*.7;}''','','',0,(900,1000)),
'bag':('''float map(vec3 p){vec3 q=p-vec3(0,-.27,0);float w=.007*sin(q.x*9.+2.4*sin(q.y*2.6)+1.)*smoothstep(-.2,1.,q.y)+.009*sin(q.x*3.1-q.y*4.6+.8)*sin(q.y*2.3+1.4)+.008*sin(q.y*8.+q.x*3.)*smoothstep(.45,1.,abs(q.x));float d=box(vec3(q.x*(1.+.035*q.y),q.y+.012*cos(q.x*1.6),q.z),vec3(1.,1.,.15),.07)-w;d=min(d,max(d-.012,abs(q.y-.9)-.008))*.62;
 vec3 h=p-vec3(0,0,.20);float y=h.y-1.02;float a=y>0.?abs(length(h.xy-vec2(0,1.02))-.46):abs(abs(h.x)-.46);a-=.007*sin(h.y*8.+1.);float s=max(max(a-.078,abs(h.z-.02*sin(h.y*5.))-.022),.36-h.y)*.7;return min(d,s);}''','','',0,(900,1000)),
}
MAIN='''uniform int U;float M(vec3 p){return map(p);}
void main(){vec2 u=(gl_FragCoord.xy*2.-R)/R.y;vec3 ro=RO,ta=TA,f=normalize(ta-ro),s=normalize(cross(f,vec3(0,1,0))),v=cross(s,f),rd=normalize(f*ZOOM+s*u.x+v*u.y);
float t=0.,d;int hit=0;for(int i=0;i<240;i++){d=M(ro+rd*t);if(d<.0008*t+.0004){hit=1;break;}t+=d*.85;if(t>42.)break;}
if(hit==0){gl_FragColor=vec4(0.,1.,.5,1.);return;}vec3 p=ro+rd*t;vec2 e=vec2(.0012*(1.+t*.15),0);vec3 n=normalize(vec3(M(p+e.xyy)-M(p-e.xyy),M(p+e.yxy)-M(p-e.yxy),M(p+e.yyx)-M(p-e.yyx)));
vec3 l1=normalize(LA),l2=normalize(LB);vec3 r=reflect(rd,n);float a=1.;for(int i=1;i<5;i++){float h=.06*float(i);a-=(h-M(p+n*h))*1.6;}a=clamp(a,0.,1.);
float sh=1.;float x=.03;for(int i=0;i<40;i++){float h=M(p+n*.01+l1*x);sh=min(sh,14.*h/x);x+=clamp(h,.02,.3);if(sh<.01||x>6.)break;}sh=clamp(sh,0.,1.);
float L=.75*max(dot(n,l1),0.)*sh+.9*pow(max(dot(r,l1),0.),18.)*sh+.55*pow(max(dot(r,l2),0.),10.)+.16*max(dot(n,l2),0.);L*=a*exp(-max(t-FOG,0.)*.11);
gl_FragColor=vec4(clamp(L,0.,1.),clamp(t/24.,0.,1.),n.x*.25+n.y*.25+.5,1.);}'''
LI={'speaker':('vec3(-.7,.9,.55)','vec3(.9,-.3,.35)','5.'),'mic':('vec3(-.9,.7,.35)','vec3(.95,.2,.1)','6.'),'bridge':('vec3(-.5,.35,.9)','vec3(.8,.9,.3)','9.'),'bag':('vec3(-.75,.6,.55)','vec3(.9,.2,.4)','90.'),'bagback':('vec3(-.75,.6,.55)','vec3(.9,.2,.4)','90.')}
JS='''([src,w,h])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});const p=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'],[g.FRAGMENT_SHADER,src]]){const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(o));g.attachShader(p,o)}g.linkProgram(p);g.useProgram(p);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.bindAttribLocation(p,0,'p');g.vertexAttribPointer(g.getAttribLocation(p,'p'),2,g.FLOAT,false,0,0);g.uniform2f(g.getUniformLocation(p,'R'),w,h);g.enable(g.SCISSOR_TEST);for(let y=0;y<h;y+=100){g.scissor(0,y,w,100);g.drawArrays(g.TRIANGLES,0,3);g.finish()}return c.toDataURL('image/png').split(',')[1]}'''
N_={'speaker':(8,lambda t:.11*math.sin(2*math.pi*t)),'mic':(10,lambda t:.8*math.sin(2*math.pi*t)),'bridge':(15,lambda t:12*t),'bag':(1,lambda t:0),'bagback':(1,lambda t:0)}
SIZE={'speaker':(960,1050),'mic':(840,930),'bridge':(1290,840)}
def frames(name):
    m,ro,ta,z,(w,h)=SC[name]; w,h=SIZE.get(name,(w,h)); a,b,f=LI[name]; n,mv=N_[name]; o=[]
    with sync_playwright() as p:
        br=p.chromium.launch(channel='msedge',headless=True); g=br.new_page()
        for k in range(n):
            src=COMMON+m.replace('TT','(%.4f)'%mv(k/n))+MAIN
            # 장바구니는 원근 없이 정면에서 본다
            if ro: src=src.replace('RO,ta=TA','%s,ta=%s'%(ro,ta)).replace('ZOOM','%.3f'%z)
            else: src=src.replace('vec3 ro=RO,ta=TA,f=normalize(ta-ro),s=normalize(cross(f,vec3(0,1,0))),v=cross(s,f),rd=normalize(f*ZOOM+s*u.x+v*u.y);','vec3 ro=vec3(u*1.5+vec2(0,.15),4.),rd=vec3(0,0,-1);')
            src=src.replace('LA',a).replace('LB',b).replace('FOG',f)
            o.append(np.asarray(Image.open(io.BytesIO(base64.b64decode(g.evaluate(JS,[src,w,h])))).convert('RGB'),float)/255)
        br.close()
    return o
def copy(a,seed):
    """가장자리와 강한 빛만 남기고, 줄 단위로 조금씩 빠지게 한다"""
    L,dp,n=a[...,0],a[...,1],a[...,2]; r=np.random.default_rng(seed); H,W=L.shape
    ed=np.hypot(*np.gradient(N.gaussian_filter(dp,.6)))*42+np.hypot(*np.gradient(N.gaussian_filter(n,.8)))*3.0; near=np.clip(1.25-dp*1.5,.15,1); ed=np.clip(ed*near,0,1)
    g=N.gaussian_filter(L,.7); lc=(g-N.gaussian_filter(g,26))*1.2
    drop=N.gaussian_filter(r.normal(size=(H,W)),(.6,9)); drop/=drop.std(); big=N.zoom(N.gaussian_filter(r.normal(size=(H//10,W//10)),6),(H/(H//10),W/(W//10)),order=1); big/=big.std()
    v=g*1.15+lc+ed*.62+.075*drop+.10*big+r.normal(size=(H,W))*.055
    b=(v>.50).astype(float); b[N.gaussian_filter(b,1.3)<.13]=0
    return np.clip(N.gaussian_filter(b,.55)*1.12,0,1)
def hexs(*c): return [np.array([int(x[i:i+2],16) for i in(1,3,5)],float) for x in c]
INK={'speaker':('#ef5a2c','#ef5a2c','#1f1712'),'mic':('#fff0c2','#fff0c2','#1d7a56'),'bridge':('#ffd3a6','#ffb9cf','#2b49c4')}
def job(k):
    F=frames(k); W,H=F[0].shape[1],F[0].shape[0]
    if k in INK:
        w,h=W*2//3,H*2//3; S=Image.new('RGB',(w*len(F),h)); t,u,d=hexs(*INK[k]); y=np.linspace(0,1,H)[:,None,None]
        for i,a in enumerate(F):
            m=copy(a,7)[...,None]; S.paste(Image.fromarray((d+(t*(1-y)+u*y-d)*m).astype('uint8')).resize((w,h),Image.LANCZOS),(i*w,0))
        S.save(f'{sys.argv[1]}/{k}.webp',quality=58,method=5)
    else:
        a=F[0]; L,dp=a[...,0],a[...,1]; al=N.gaussian_filter((dp<.99).astype(float),.8); r=np.random.default_rng(4)
        weave=N.gaussian_filter(r.normal(size=(H,W)),(.5,5))+N.gaussian_filter(r.normal(size=(H,W)),(5,.5)); weave/=weave.std(); g=N.gaussian_filter(L,1.2); e=np.hypot(*np.gradient(N.gaussian_filter(dp,.8)))*300
        t,m,d=hexs('#f8e6c0','#e2c496','#2a2118'); sh=np.clip((g-.20+.05*weave)/.16,0,1)[...,None]; c=m+(t-m)*sh; ink=np.clip(((.11+.03*weave)-g)/.03,0,1)*.85; ink=np.maximum(ink,np.clip(e-.35,0,1))[...,None]; c=c+(d-c)*N.gaussian_filter(ink,(.5,.5,0))
        Image.fromarray(np.dstack([np.clip(c,0,255),al*255]).astype('uint8'),'RGBA').save(f'{sys.argv[1]}/{k}.webp',quality=74,method=5)
    return k,len(F),(W,H)
if __name__=='__main__':
    with ThreadPoolExecutor(3) as x: print(list(x.map(job,N_)))
