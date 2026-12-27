import asyncio,edge_tts,pathlib
folder=pathlib.Path('assets/audio/coach')
folder.mkdir(exist_ok=True)
lines={'intro':'嗨，跟小狐听一听。','find':'听音，找图片。','help':'跟着星星，再听听。','try':'找到了！','say':'小声跟我说也可以哦。','done':'谢谢你陪我玩！下次见。'}
words='cat dog rabbit bird fish panda apple banana cake eye ear hand tiger lion monkey tree flower sun elephant fox giraffe duck bear butterfly'.split()
lines.update({w:('Touch your '+w+'.' if 9<=i<12 else 'I see '+('an ' if w in ['apple','elephant'] else 'a ')+w+'.') for i,w in enumerate(words)})
async def synth(k,s):
 async with limit:
  p=folder/(k+'.mp3')
  if p.exists():return
  for _ in range(2):
   try:
    b=b''.join([v['data'] async for v in edge_tts.Communicate(s,'en-US-AriaNeural' if k in words else 'zh-CN-XiaoxiaoNeural',rate='-15%' if k in words else '+5%').stream() if v['type']=='audio'])
    assert len(b)>1000
    p.write_bytes(b);print(k,flush=True);return
   except Exception as e:print(type(e).__name__,flush=True)
async def main():
 global limit
 limit=asyncio.Semaphore(3)
 await asyncio.gather(*(synth(k,s) for k,s in lines.items()))
asyncio.run(main())

