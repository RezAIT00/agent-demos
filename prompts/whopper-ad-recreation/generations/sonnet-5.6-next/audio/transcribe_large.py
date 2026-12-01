import whisper, json, numpy as np


m16=np.fromfile(r'C:/Users/Ryner/AppData/Local/Temp/claude/aa794bc034f83578/ad443f7c-cdbc-4b30-89c3-08fac5d7d443/scratchpad/m16.f32',dtype=np.float32)  # ffmpeg -i audio/original.wav -ac 1 -ar 16000 -f f32le
model=whisper.load_model('large-v3-turbo', device='cpu')
res={}
for name,prompt in [('plain',None),('prompted','Burger King jingle: Whopper, Whopper, Whopper, Whopper. Junior, Double, Triple Whopper. Flame-grilled taste with perfect toppers. I rule this day.')]:
    r=model.transcribe(m16,language='en',word_timestamps=True,initial_prompt=prompt,condition_on_previous_text=False,temperature=0.0)
    words=[(round(w['start'],2),round(w['end'],2),w['word'],round(w['probability'],2)) for s in r['segments'] for w in s['words']]
    res[name]=words
    print('=====',name); print(r['text'])
    for w in words: print(w)
json.dump(res,open('audio/transcript_large.json','w'),indent=1)
