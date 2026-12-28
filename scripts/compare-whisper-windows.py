"""Compare the two Windows models on fixed synthetic fixtures. Log metrics only."""
from array import array
import io
import math
import os
from pathlib import Path
import random
import re
import subprocess
import time
import unicodedata
import wave

ENGINE = Path("apps/desktop/src-tauri/whisper")
MODELS = {"Small": Path("small.bin"), "Turbo": ENGINE / "ggml-large-v3-turbo-q5_0.bin"}


# Whisper consumes 50 encoder positions per second. Keep at least one extra
# second of context and round up to a multiple of 32 without cutting speech.
def short_context(pcm):
    return max(256, min(1500, math.ceil((len(pcm) / 640 + 50) / 32) * 32))


def words(text):
    text = unicodedata.normalize("NFD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.findall("[a-z0-9]+", re.sub(r"\b3\b", "tres", text))


def errors(reference, output):
    row = list(range(len(output) + 1))
    for i, x in enumerate(reference):
        new = [i + 1]
        for j, y in enumerate(output):
            new.append(min(row[j + 1] + 1, new[j] + 1, row[j] + (x != y)))
        row = new
    return row[-1]


def noisy(pcm):
    samples = array("h", pcm)
    rms = math.sqrt(sum(v * v for v in samples) / len(samples))
    rng = random.Random(67)
    # Add reproducible white noise with a target signal-to-noise ratio of 10 dB.
    return array("h", (max(-32768, min(32767, round(v + rng.gauss(0, rms / math.sqrt(10)))))
                       for v in samples)).tobytes()


def wav(pcm):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as stream:
        stream.setparams((1, 2, 16000, 0, "NONE", ""))
        stream.writeframes(pcm)
    return buffer.getvalue()


def compare():
    import imageio_ffmpeg
    first = Path("tests/fixtures/whisper-pt.pcm").read_bytes()
    second = subprocess.check_output([
        imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", "apps/auth/src/exemplo.mp3",
        "-ac", "1", "-ar", "16000", "-f", "s16le", "-",
    ])
    fixtures = [
        (first, words("Hoje vamos fazer um teste de áudio. A reunião começa às três horas da tarde.")),
        (second, words("Vamos gravar o primeiro episódio na terça-feira. A Júlia ficou de revisar o roteiro até segunda. O Pedro vai testar os microfones antes da gravação.")),
    ]
    models = {**MODELS, **{f"Filtro-{width}": MODELS["Turbo"] for width in (384, 704, 960)}}
    trial = int(os.getenv("TRIAL_WIDTH", 0))
    if trial:
        models = {f"Teste-{trial}-{i}": MODELS["Turbo"] for i in range(3)}
    for condition in (["ruido-10dB"] if trial else ["limpo", "ruido-10dB"]):
        totals = {name: [0, 0.0] for name in models}
        for pcm, expected in fixtures:
            raw = noisy(pcm) if condition != "limpo" else pcm
            for name, path in models.items():
                options = []
                start = time.monotonic()
                data = raw
                if trial:
                    options = ["--audio-ctx", str(trial)]
                    data = subprocess.check_output([str(Path("filter.exe").resolve()), name.split("-")[-1]], input=raw)
                elif name.startswith("Filtro-"):
                    width = int(name.split("-")[1])
                    options = ["--audio-ctx", str(max(short_context(raw), width))]
                    data = subprocess.check_output([str(Path("filter.exe").resolve())], input=raw)
                    if len(data) != len(raw):
                        raise ValueError("Comprimento de áudio alterado")
                data = wav(data)
                result = subprocess.run([
                    ENGINE / "whisper-cli.exe", "-m", path, "--temperature", "0",
                    "--no-fallback", "--suppress-nst", "-l", "pt", "-nt", "-np",
                    "-of", "recall", *options, "-f", "-",
                ], input=data, check=True, capture_output=True, timeout=120)
                totals[name][1] += time.monotonic() - start
                totals[name][0] += errors(expected, words(result.stdout.decode("utf-8")))
        for name, (count, elapsed) in totals.items():
            total = sum(len(ref) for _, ref in fixtures)
            seconds = sum(len(pcm) for pcm, _ in fixtures) / 32000
            print(f"::notice::{name} {condition} erros={count}/{total} tempo={elapsed:.2f}s audio={seconds:.2f}s")


if __name__ == "__main__":
    compare()
