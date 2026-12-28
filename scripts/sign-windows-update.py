"""Prepare the signed Windows channel after verifying the published release.
Run from the repository root. This does not push anything or store private keys in Git.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

REPOSITORY = 'pedrowenz-a17y/Recall'
NAME = 'Recall-AI-Setup-Windows-x64.exe'
FEED = Path('releases/windows.json')


def prepare(installer, expected):
    config = json.loads(Path('apps/desktop/src-tauri/tauri.conf.json').read_text())
    version = config['version']
    if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version):
        raise ValueError('Versão inválida')
    if installer.name != NAME:
        raise ValueError('Selecione o instalador da release')
    if FEED.exists():
        previous = json.loads(FEED.read_text())['version']
        if tuple(map(int, previous.split('.'))) >= tuple(map(int, version.split('.'))):
            raise ValueError('O canal já oferece esta versão ou uma mais recente')
    with installer.open('rb') as file:
        if hashlib.file_digest(file, 'sha256').hexdigest() != expected:
            raise ValueError('O SHA-256 não corresponde ao instalador verificado')
    key = Path(os.getenv('TAURI_SIGNING_PRIVATE_KEY_PATH', Path.home()/'.local/share/recall-release/windows.key')).resolve()
    if key.is_relative_to(Path.cwd().resolve()):
        raise ValueError('Mantenha a chave fora do repositório')
    if Path(str(key) + '.pub').read_text().strip() != config['plugins']['updater']['pubkey']:
        raise ValueError('A chave pública não corresponde ao aplicativo')
    env = dict(os.environ)
    env.setdefault('TAURI_SIGNING_PRIVATE_KEY_PASSWORD', '')
    subprocess.run(['node','node_modules/@tauri-apps/cli/tauri.js','signer','sign',
                    '--private-key-path',str(key),'--app-version',version,str(installer)],
                   check=True,env=env,stdout=subprocess.DEVNULL)
    signature = Path(str(installer)+'.sig').read_text().strip()
    comment = base64.b64decode(signature, validate=True).decode().splitlines()[2]
    if 'version:'+version not in comment.split('\t'):
        raise ValueError('Assinatura sem versão')
    feed = {'version': version, 'platforms': {'windows-x86_64': {
        'url':f'https://github.com/{REPOSITORY}/releases/download/v{version}/{NAME}',
        'signature': signature,
    }}}
    FEED.parent.mkdir(exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w', dir=FEED.parent, delete=False) as output:
        json.dump(feed,output,indent=2)
        output.write('\n')
    os.replace(output.name,FEED)
    print(f'Canal Windows preparado para {version}. Confira o manifesto antes de publicar.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('installer',type=Path)
    parser.add_argument('sha256')
    args = parser.parse_args()
    prepare(args.installer.resolve(),args.sha256)
