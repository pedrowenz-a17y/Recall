import hashlib
import importlib.util
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("prepare", Path(__file__).resolve().parents[1] / "scripts/prepare-ollama.py")
prepare = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prepare)


class RuntimeBundle(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.archive = Path(temp.name) / "ollama.zip"
        self.folder = Path(temp.name) / "runtime"
        with zipfile.ZipFile(self.archive, "w") as archive:
            for name in ["ollama.exe", "lib/ollama/llama-server.exe", "lib/ollama/ggml-cpu.dll",
                         "lib/ollama/cuda_v13/gpu.dll", "../unsafe.dll", "other.exe"]:
                archive.writestr(name, b"dummy")

    def test_integrity(self):
        with self.assertRaises(ValueError):
            prepare.stage(self.archive, self.folder)
        self.assertFalse(self.folder.exists())

    def test_cpu_only(self):
        with patch.object(prepare, "SHA256", hashlib.sha256(self.archive.read_bytes()).hexdigest()):
            prepare.stage(self.archive, self.folder)
        self.assertTrue((self.folder / "lib/ollama/ggml-cpu.dll").is_file())
        self.assertTrue((self.folder / "ollama.txt").is_file())
        self.assertFalse((self.folder / "lib/ollama/cuda_v13").exists())
        self.assertFalse((self.folder / "other.exe").exists())
        self.assertFalse((self.folder.parent / "unsafe.dll").exists())
