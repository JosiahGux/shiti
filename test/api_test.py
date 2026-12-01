"""仅测试本地开发服务；不连接云端，不删除用户数据。"""
import json, uuid, urllib.request, urllib.error, concurrent.futures
BASE="http://127.0.0.1:5178"
def request(path="/api/study",body=None,cookie=True,origin=None):
    headers={"Content-Type":"application/json"}
    if cookie: headers["Cookie"]=SESSION
    if origin: headers["Origin"]=origin
    req=urllib.request.Request(BASE+path,data=None if body is None else json.dumps(body).encode(),headers=headers)
    try:
        with urllib.request.urlopen(req,timeout=20) as r:return r.status,json.load(r)
    except urllib.error.HTTPError as e:
        raw=e.read()
        try: data=json.loads(raw)
        except (ValueError,UnicodeError): data={"error":"非 JSON 错误响应"}
        return e.code,data
def send(action,id=None):return request(body={"id":id or str(uuid.uuid4()),"action":action})
# 使用本地独立测试密码，不使用或修改生产账户。
login_req=urllib.request.Request(BASE+"/api/auth/login",data=json.dumps({"username":"admin","password":"LocalTestOnly!42"}).encode(),headers={"Content-Type":"application/json"})
with urllib.request.urlopen(login_req,timeout=20) as login_response:
    SESSION=login_response.headers["Set-Cookie"].split(";",1)[0]
checks=0
def check(ok,name):
    global checks
    assert ok,name
    checks+=1;print("PASS",name)
status,data=request(cookie=False);check(status==401,"未登录学习接口返回 401")
status,data=request();check(status==200 and len(data["bank"])==16,"从本地 D1 读取完整示例题库")
q=data["bank"][0];qid=q["id"];before=data["state"]["stats"].get(qid,{"total":0,"correct":0,"wrong":0});sid="api-"+str(uuid.uuid4())
status,data=send({"type":"start","mode":"single","sessionId":sid,"qid":qid});check(status==200 and data["state"]["activeId"]==sid,"创建并持久化练习会话")
status,data=send({"type":"draft","sessionId":sid,"qid":qid,"selected":q["answer"]});check(status==200 and data["state"]["sessions"][sid]["draft"]==q["answer"],"未提交选择保存到数据库")
mid=str(uuid.uuid4());answer={"type":"answer","sessionId":sid,"qid":qid,"selected":q["answer"]}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(lambda _:send(answer,mid),range(4)))
check(all(s==200 for s,d in results),"并发重传相同请求全部安全响应")
status,data=request();stat=data["state"]["stats"][qid];check(stat["total"]==before["total"]+1 and stat["correct"]==before["correct"]+1,"并发重传仅计一次正确作答")
status,data=send(answer);check(data["state"]["stats"][qid]["total"]==before["total"]+1,"不同请求 ID 重复提交同一题仍只计一次")
# 模拟两个设备并发更新不同收藏，必须都保留。
favs=data["state"]["favorites"];candidates=[q["id"] for q in data["bank"] if q["id"] not in favs][:2]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(lambda qid:send({"type":"favorite","qid":qid,"value":True}),candidates))
status,data=request();check(all(qid in data["state"]["favorites"] for qid in candidates),"两个设备并发更新收藏不互相覆盖")
for qid2 in candidates:send({"type":"favorite","qid":qid2,"value":False})
status,data=request(body={"id":str(uuid.uuid4()),"action":{"type":"settings","dailyCount":0,"reviewPercent":20}});check(status==400,"非法设置被接口拒绝")
status,data=request(body={"id":str(uuid.uuid4()),"action":{"type":"settings","dailyCount":10,"reviewPercent":20}},origin="https://untrusted.example");check(status==403,"跨来源写入被拒绝")
status,data=request("/api/questions/import",{"questions":[{"id":"bad"}]});check(status==400,"缺少解析的无效题目无法导入")
status,data=send({"type":"next","sessionId":sid,"qid":qid});check(status==200 and data["state"]["sessions"][sid]["index"]==1,"推进题目位置保存成功")
status,data=request();check(data["state"]["sessions"][sid]["index"]==1,"新连接能恢复练习位置")
print(f"通过 {checks} 项接口集成检查")
