"""仅对本地默认账户验证；不使用生产凭据，不改学习记录。"""
import json,urllib.request,urllib.error,os
BASE='http://127.0.0.1:5178'
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
opener=urllib.request.build_opener(NoRedirect)
def call(path,body=None,cookie='',extra=None):
    headers={'Content-Type':'application/json'}
    if cookie: headers['Cookie']=cookie
    headers.update(extra or {})
    req=urllib.request.Request(BASE+path,data=None if body is None else json.dumps(body).encode(),headers=headers)
    try:r=opener.open(req,timeout=20)
    except urllib.error.HTTPError as e:r=e
    raw=r.read()
    try:data=json.loads(raw)
    except (ValueError,UnicodeError):data={}
    return r.status,data,r.headers
checks=0
def check(ok,name):
    global checks
    assert ok,name
    checks+=1;print('PASS',name)
check(call('/')[0]==307 and call('/')[2].get('Location')=='/login','首页未登录只跳到本站登录页')
check(call('/login')[0]==200,'登录页无需 ChatGPT 身份')
check(call('/api/study',cookie='__sites_local_auth=1')[0]==401,'旧平台身份 Cookie 不授予默认账户权限')
check(call('/api/questions/import',{'questions':[]})[0]==401,'题库导入接口拒绝匿名写入')
check(call('/api/study',cookie='shiti_session=1.9999999999.'+'a'*32+'.'+'b'*64)[0]==401,'伪造会话不能读取学习数据')
check(call('/api/auth/login',{'username':'admin','password':'wrong'})[0]==401,'错误密码拒绝登录')
status,data,headers=call('/api/auth/login',{'username':'admin','password':'LocalTestOnly!42'})
check(status==200,'正确默认账户可以登录')
old=headers['Set-Cookie'].split(';',1)[0]
check('HttpOnly' in headers['Set-Cookie'] and 'SameSite=Lax' in headers['Set-Cookie'] and 'Max-Age=2592000' in headers['Set-Cookie'],'会话使用 HttpOnly 同站策略与 30 天有效期')
status,before,_=call('/api/study',cookie=old);check(status==200,'登录后可读取题库与进度')
check(call('/api/questions/import',{'questions':[]},extra={'Authorization':'Bearer local-import-test-only'})[0]==400,'独立导入密钥通过鉴权后进入题库校验')
check(call('/api/auth/password',{'currentPassword':'wrong','newPassword':'LocalTestOnly!43'},old)[0]==400,'错误当前密码不能改密')
check(call('/api/auth/password',{'currentPassword':'LocalTestOnly!42','newPassword':'LocalTestOnly!43'},old,{'Origin':'https://untrusted.example'})[0]==403,'跨站改密请求拒绝')
status,data,headers=call('/api/auth/password',{'currentPassword':'LocalTestOnly!42','newPassword':'LocalTestOnly!43'},old)
check(status==200,'修改密码成功并获得新会话')
new=headers['Set-Cookie'].split(';',1)[0]
check(call('/api/study',cookie=old)[0]==401,'修改后其他旧会话立即失效')
status,after,_=call('/api/study',cookie=new);check(status==200 and before['state']==after['state'],'当前新会话保留全部学习记录')
# 恢复本地测试密码，生产账户完全不受影响。
status,_,headers=call('/api/auth/password',{'currentPassword':'LocalTestOnly!43','newPassword':'LocalTestOnly!42'},new)
check(status==200,'本地测试密码已恢复')
latest=headers['Set-Cookie'].split(';',1)[0]
status,_,headers=call('/api/auth/logout',{},latest);check(status==303 and headers.get('Location')=='/login' and 'Max-Age=0' in headers['Set-Cookie'],'退出会清除登录状态并回到本站')
# 独立测试来源，仅触发此来源的限频，不影响浏览器使用。
statuses=[call('/api/auth/login',{'username':'admin','password':'wrong'},extra={'CF-Connecting-IP':'192.0.2.77'})[0] for _ in range(6)]
check(statuses[-1]==429,'连续错误尝试触发登录限频')
print(f'通过 {checks} 项默认账户接口检查')
