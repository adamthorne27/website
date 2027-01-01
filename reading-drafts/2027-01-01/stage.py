import collections
import ftplib
import hashlib
import io
import json
import os
from pathlib import Path
import ssl
import urllib.request
import uuid

DAY = '2027-01-01'
TARGET = DAY + '.json'
PREFIX = '.jan01-' + uuid.uuid4().hex
STAGED = PREFIX + '.staging'
data = Path('reading-drafts/2027-01-01/publish.json').read_bytes()
feed = json.loads(data)
articles = feed['articles']
assert feed['date'] == DAY and len(articles) == 20
assert len({a['id'] for a in articles}) == len({a['originalURL'] for a in articles}) == 20
assert all(len(a['questions']) == 5 and a['blocks'] and a['rights']['licenseURL'] for a in articles)
assert len(collections.Counter((a['category'], a['level']) for a in articles)) == 20

def live_empty():
    request = urllib.request.Request('https://adamthorne.com/api/lessons?date=' + DAY, headers={'User-Agent': 'curl/8.0', 'Accept': 'application/json'})
    with urllib.request.urlopen(request, timeout=30) as response:
        current = json.load(response)
    if current.get('date') != DAY or current.get('articles') != []:
        raise RuntimeError('Live feed is not an empty January 1 edition; stopping.')

def read(ftp, name):
    received = io.BytesIO()
    ftp.retrbinary('RETR ' + name, received.write)
    return received.getvalue()

def ensure_absent(ftp, name):
    names = {Path(n).name for n in ftp.nlst()}
    if name in names:
        raise RuntimeError('Remote destination already exists: ' + name)
    try:
        ftp.size(name)
    except ftplib.error_perm as exc:
        if not str(exc).startswith('550'):
            raise
    else:
        raise RuntimeError('Remote destination already exists: ' + name)

live_empty()
for a in articles:
    with urllib.request.urlopen(a['thumbnail'], timeout=30) as response:
        cover = response.read()
    local = Path('reading-covers/2027-01-01') / Path(a['thumbnail']).name
    if hashlib.sha256(cover).digest() != hashlib.sha256(local.read_bytes()).digest():
        raise RuntimeError('Public cover does not match: ' + a['id'])
print('Preflight: 20 public covers match; exact-date feed is empty.', flush=True)

ftp = ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=45)
ftp.connect(os.environ['CPANEL_FTP_SERVER'], 21)
ftp.login(os.environ['CPANEL_FTP_USERNAME'], os.environ['CPANEL_FTP_PASSWORD'])
ftp.prot_p()
ftp.cwd(os.environ['CPANEL_FTP_SERVER_DIR'].rstrip('/') + '/api/lessons/days')
ftp.voidcmd('TYPE I')
try:
    print('Quota inquiry:', ftp.sendcmd('SITE QUOTA'), flush=True)
except ftplib.error_perm as exc:
    print('Quota inquiry unavailable:', str(exc), flush=True)
ensure_absent(ftp, TARGET)
ensure_absent(ftp, STAGED)

# Check the server's rename behavior using only uniquely named, newly created
# probe files. Never test or remove a pre-existing file.
src, dst, spare = (PREFIX + '-probe-' + x for x in ('src', 'dst', 'spare'))
for name in (src, dst, spare):
    ensure_absent(ftp, name)
created = []
try:
    ftp.storbinary('STOR ' + src, io.BytesIO(b'a')); created.append(src)
    ftp.storbinary('STOR ' + dst, io.BytesIO(b'b')); created.append(dst)
    try:
        ftp.rename(src, dst)
    except ftplib.error_perm as exc:
        if read(ftp, src) != b'a' or read(ftp, dst) != b'b':
            raise RuntimeError('Rejected rename nevertheless changed probe files.') from exc
        ftp.rename(src, spare)
        created.remove(src); created.append(spare)
        if read(ftp, spare) != b'a' or read(ftp, dst) != b'b':
            raise RuntimeError('Rename to an absent probe did not preserve data.')
        print('Server rejects rename onto an existing file and permits an absent destination.', flush=True)
    else:
        created.remove(src)
        raise RuntimeError('Server permits rename onto an existing file; cannot safely guarantee no overwrite.')
finally:
    for name in created:
        ftp.delete(name)

print('Staging', STAGED, 'bytes', len(data), flush=True)
try:
    ftp.storbinary('STOR ' + STAGED, io.BytesIO(data))
except Exception as exc:
    print('Staging failed; partial staging file, if any, was left untouched:', STAGED, flush=True)
    print('Exact FTP error:', type(exc).__name__, str(exc), flush=True)
    raise
ftp.voidcmd('TYPE I')
remote_size = ftp.size(STAGED)
remote_data = read(ftp, STAGED)
if remote_size != len(data) or remote_data != data:
    raise RuntimeError('Staged size or bytes differ; staging file left untouched: ' + STAGED)
print('Staged bytes verified:', remote_size, hashlib.sha256(data).hexdigest(), flush=True)
live_empty()
ensure_absent(ftp, TARGET)
ftp.rename(STAGED, TARGET)
print('Atomic rename completed:', TARGET, flush=True)
if ftp.size(TARGET) != len(data) or read(ftp, TARGET) != data:
    raise RuntimeError('Published remote file failed read-back.')
ftp.quit()
request = urllib.request.Request('https://adamthorne.com/api/lessons?date=' + DAY, headers={'User-Agent': 'curl/8.0', 'Accept': 'application/json'})
with urllib.request.urlopen(request, timeout=30) as response:
    public = response.read()
if public != data:
    raise RuntimeError('Public response differs from the staged edition.')
print('LIVE VERIFIED: exact bytes, 20 readings, 100 questions, and 20 matching public covers.', flush=True)
