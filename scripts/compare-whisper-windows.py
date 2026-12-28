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
MODEL = ENGINE / "ggml-large-v3-turbo-q5_0.bin"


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


def noisy(pcm, seed=67, db=10):
    samples = array("h", pcm)
    rms = math.sqrt(sum(v * v for v in samples) / len(samples))
    rng = random.Random(seed)
    # Add reproducible white noise with a target signal-to-noise ratio in dB.
    return array("h", (max(-32768, min(32767, round(v + rng.gauss(0, rms / math.sqrt(10 ** (db/10))))))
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
    conditions = {"limpo": lambda x: x, "branco-10dB": noisy}
    if os.getenv("EXTRA_CASES") == "1":
        conditions = {"branco-15dB": lambda x: noisy(x, 1529, 15),
                      "branco-7dB": lambda x: noisy(x, 1573, 7)}
    for condition, perturb in conditions.items():
        totals = {"Turbo-0.6.7": [0, 0.0], "Turbo-adaptativo": [0, 0.0]}
        for pcm, expected in fixtures:
            raw = perturb(pcm)
            for name in totals:
                options = []
                start = time.monotonic()
                data = raw
                if name == "Turbo-adaptativo":
                    processed = subprocess.run([str(Path("filter.exe").resolve())], input=raw,
                                               capture_output=True, check=True, timeout=10)
                    data = processed.stdout
                    width = int(processed.stderr)
                    if len(data) != len(raw) or not len(raw) <= width * 640 <= 1500 * 640:
                        raise ValueError("Comprimento de áudio ou contexto inválido")
                    options = ["--audio-ctx", str(width)]
                data = wav(data)
                result = subprocess.run([
                    ENGINE / "whisper-cli.exe", "-m", MODEL, "--temperature", "0",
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
