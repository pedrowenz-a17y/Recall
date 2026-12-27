"""Stage verified offline Whisper resources for the Windows installer."""
import hashlib
import shutil
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / "apps/desktop/src-tauri/whisper"
cache = Path(sys.argv[1]) if len(sys.argv) == 2 else root / "target/whisper-downloads"
cache.mkdir(parents=True, exist_ok=True)
out.mkdir(parents=True, exist_ok=True)


def sha256(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def verified(name, digest, url):
    path = cache / name
    if path.exists() and sha256(path) == digest:
        return path
    with tempfile.TemporaryDirectory(dir=cache) as folder:
        download = Path(folder) / name
        with urllib.request.urlopen(url, timeout=120) as response, download.open("wb") as target:
            shutil.copyfileobj(response, target, length=1024 * 1024)
        if sha256(download) != digest:
            raise ValueError("Falha de integridade: " + name)
        download.replace(path)
    return path


archive = verified("whisper-bin-x64.zip", "49dcc16de826f20bd53d44f947a1ae49dfa81f86cad67a64d80820cb192d674a",
                   "https://github.com/ggml-org/whisper.cpp/releases/download/v1.9.2/whisper-bin-x64.zip")
model = verified("ggml-large-v3-turbo-q5_0.bin", "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2",
                 "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin")
vad = verified("silero-v6.2.0-ggml.bin", "2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987",
               "https://raw.githubusercontent.com/ggml-org/whisper.cpp/v1.9.2/models/for-tests-silero-v6.2.0-ggml.bin")
with zipfile.ZipFile(archive) as bundle:
    for member in bundle.namelist():
        folder, _, name = member.partition("/")
        if folder == "Release" and "/" not in name and ((name.endswith(".dll") and name != "SDL2.dll" and name != "parakeet.dll") or name in ("whisper-cli.exe", "whisper-vad-speech-segments.exe")):
            (out / name).write_bytes(bundle.read(member))
shutil.copyfile(model, out / model.name)
shutil.copyfile(vad, out / vad.name)
# Drop the previous bundled model when rebuilding in the same checkout.
for obsolete in ("ggml-tiny.bin", "ggml-small-q5_1.bin"):
    (out / obsolete).unlink(missing_ok=True)
for license_file in (root / "scripts/licenses").glob("whisper*.txt"):
    shutil.copyfile(license_file, out / license_file.name)
