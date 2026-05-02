"""Voice cloning example - provide a reference audio file to clone a voice."""
from omnivoice import OmniVoice
import soundfile as sf
import torch
import sys
import time

if len(sys.argv) < 4:
    print("Usage: uv run python clone_voice.py <ref_audio.wav> <ref_text> <target_text>")
    print()
    print("Example:")
    print('  uv run python clone_voice.py ref.wav "Hello world" "This is cloned speech."')
    sys.exit(1)

ref_audio = sys.argv[1]
ref_text = sys.argv[2]
target_text = sys.argv[3]

print("Loading OmniVoice model...")
start = time.time()

model = OmniVoice.from_pretrained(
    "k2-fsa/OmniVoice",
    device_map="mps",
    dtype=torch.float16,
)

print(f"Model loaded in {time.time() - start:.1f}s")

print(f"\nCloning voice from: {ref_audio}")
print(f"Reference text: {ref_text}")
print(f"Target text: {target_text}")
start = time.time()

audio = model.generate(
    text=target_text,
    ref_audio=ref_audio,
    ref_text=ref_text,
)

sf.write("output_cloned.wav", audio[0], 24000)
print(f"Generated in {time.time() - start:.1f}s -> output_cloned.wav")
