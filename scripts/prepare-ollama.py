"""Build-time only. Bundle the pinned Windows CPU runtime, never a network bootstrapper."""
import hashlib
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
VERSION = "v0.40.25"
NAME = "ollama-windows-amd64.zip"
URL = f"https://github.com/ollama/ollama/releases/download/{VERSION}/{NAME}"
SHA256 = "200af8fb0c11526e1f35fff6302edd18908e571da77d30a228eeed49a73b0ec1"


def verified(path):
    if not path.is_file():
        return False
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest() == SHA256


def stage(archive, destination):
    if not verified(archive):
        raise ValueError("SHA-256 do Ollama incorreto")
    with zipfile.ZipFile(archive) as bundle:
        for member in bundle.infolist():
            path = PurePosixPath(member.filename.replace("\\", "/"))
            if member.is_dir() or ".." in path.parts or path.is_absolute() or ":" in str(path):
                continue
            # CPU libraries and llama-server are direct children. GPU packs are nested.
            if str(path.parent) not in (".", "lib/ollama"):
                continue
            if (path.name not in ("ollama.exe", "llama-server.exe")
                    and path.suffix.lower() != ".dll" and "license" not in path.name.lower()):
                continue
            target = destination / path
            target.parent.mkdir(parents=True, exist_ok=True)
            with bundle.open(member) as source, target.open("xb") as output:
                shutil.copyfileobj(source, output)
    for file in ["ollama.exe", "lib/ollama/llama-server.exe"]:
        if not (destination / file).is_file():
            raise ValueError("Runtime incompleto: " + file)
    for license_file in (ROOT / "scripts/licenses").glob("ollama*.txt"):
        shutil.copyfile(license_file, destination / license_file.name)


def main():
    cache = ROOT / "target/ollama-downloads"
    cache.mkdir(parents=True, exist_ok=True)
    archive = cache / f"{VERSION}-{NAME}"
    installed = ROOT / "apps/desktop/src-tauri/ollama"
    with tempfile.TemporaryDirectory(dir=cache) as folder:
        if not verified(archive):
            partial = Path(folder) / NAME
            with urllib.request.urlopen(URL, timeout=180) as source, partial.open("wb") as output:
                shutil.copyfileobj(source, output)
            if not verified(partial):
                raise ValueError("Download do Ollama inválido")
            partial.replace(archive)
        payload = Path(folder) / "runtime"
        stage(archive, payload)
        if installed.exists():
            shutil.rmtree(installed)
        payload.replace(installed)


if __name__ == "__main__":
    main()
