"""Robo'nun hazır ses kütüphanesini üretir (GitHub Actions'ta çalışır).
Kaynaklar: audio/texts.json  [[lang, text], ...]  +  weeks/*.json (İngilizce haftalar)
Çıktı: audio/<lang>/<key>.mp3 ve audio/manifest.json"""
import asyncio, json, os, glob, sys
import edge_tts
from vkey import split, key
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICES = {'tr': ['tr-TR-EmelNeural', 'tr-TR-AhmetNeural'], 'en': ['en-US-AvaNeural', 'en-US-JennyNeural', 'en-US-AriaNeural']}
RATE = {'tr': '-6%', 'en': '-12%'}
def week_texts(p):
    out = []
    E = lambda t: t and out.append(['en', t])
    for w in p.get('words', []):
        E(w.get('en')); E(w.get('ex'))
        if w.get('tr'): out.append(['tr', w['tr']])
    st = p.get('story') or {}
    for s in st.get('sentences', []): E(s)
    E(st.get('title'))
    E(p.get('title'))
    def qs(L):
        for q in L or []:
            E(q.get('q'))
            for o in q.get('options') or []: E(o)
            if q.get('tr'): out.append(['tr', q['tr']])
    def cl(L):
        for c in L or []:
            if c.get('s') and c.get('a'): E(c['s'].replace('___', c['a']))
            for o in c.get('options') or []: E(o)
    qs(p.get('questions')); cl(p.get('cloze'))
    for b in p.get('build') or []: E(b)
    for g in p.get('grammar') or []:
        if g.get('s') and g.get('a'): E(g['s'].replace('___', g['a']))
    ex = p.get('exam') or {}
    qs(ex.get('questions')); cl(ex.get('cloze'))
    return out
def collect():
    items = []
    tf = os.path.join(ROOT, 'audio', 'texts.json')
    if os.path.exists(tf): items += json.load(open(tf, encoding='utf-8'))
    for f in sorted(glob.glob(os.path.join(ROOT, 'weeks', '*.json'))):
        if f.endswith('index.json'): continue
        try: items += week_texts(json.load(open(f, encoding='utf-8'))['pack'])
        except Exception as e: print('skip', f, e)
    todo = {}
    for lang, t in items:
        for s in split(t):
            todo[(lang, key(lang, s))] = s
    return todo
async def one(lang, k, s, sem, stats):
    path = os.path.join(ROOT, 'audio', lang, k + '.mp3')
    if os.path.exists(path) and os.path.getsize(path) > 500: stats['have'] += 1; return True
    async with sem:
        for v in VOICES[lang]:
            for attempt in range(3):
                try:
                    c = edge_tts.Communicate(s, v, rate=RATE[lang])
                    await c.save(path + '.tmp')
                    if os.path.getsize(path + '.tmp') > 500:
                        os.replace(path + '.tmp', path); stats['new'] += 1; return True
                except Exception as e:
                    print('ERR', lang, v, repr(s)[:60], type(e).__name__, str(e)[:120])
                    await asyncio.sleep(2 + attempt * 3)
        stats['fail'] += 1
        return False
async def main():
    todo = collect()
    for l in VOICES: os.makedirs(os.path.join(ROOT, 'audio', l), exist_ok=True)
    print('sentences', len(todo))
    sem = asyncio.Semaphore(6); stats = {'have': 0, 'new': 0, 'fail': 0}
    await asyncio.gather(*[one(l, k, s, sem, stats) for (l, k), s in todo.items()])
    man = {l: sorted(os.path.basename(f)[:-4] for f in glob.glob(os.path.join(ROOT, 'audio', l, '*.mp3'))) for l in VOICES}
    json.dump(man, open(os.path.join(ROOT, 'audio', 'manifest.json'), 'w'), separators=(',', ':'))
    print(stats, {l: len(v) for l, v in man.items()})
    if stats['new'] == 0 and stats['fail'] > 0: sys.exit(1)
asyncio.run(main())
