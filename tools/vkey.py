import regex, unicodedata
BAD = regex.compile(r"[^\p{L}\p{N}\s.,!?;:'\-]")
def norm(t):
    t = unicodedata.normalize('NFC', str(t)).replace('\u2019', "'").replace('\u2018', "'")
    t = BAD.sub(' ', t)
    t = regex.sub(r'\s+', ' ', t).strip()
    t = regex.sub(r'\s+([.,!?;:])', r'\1', t)
    return t
def split(t):
    t = norm(t)
    return [s for s in regex.split(r'(?<=[.!?])\s+', t) if regex.search(r'[\p{L}\p{N}]', s)]
def fnv(s, h):
    for b in s.encode('utf-8'):
        h ^= b; h = (h * 16777619) & 0xffffffff
    return h
def key(lang, s):
    s = lang + '|' + s
    return '%08x%08x' % (fnv(s, 2166136261), fnv(s, 0x811c9dc6 ^ 0x5bd1e995))
