from omnivoice import OmniVoice
import soundfile as sf
import torch
import sys
import time

print("Loading OmniVoice model (first run downloads from HuggingFace)...")
start = time.time()

model = OmniVoice.from_pretrained(
    "k2-fsa/OmniVoice",
    device_map="mps",
    dtype=torch.float16,
)

print(f"Model loaded in {time.time() - start:.1f}s")

# Voice design mode (no reference audio needed)
print("\nGenerating speech with voice design...")
start = time.time()

audio = model.generate(
    text="Hello! This is a test of the OmniVoice text to speech model running locally on a MacBook.",
    instruct="female, moderate pitch, american accent",
)

sf.write("output_designed.wav", audio[0], 24000)
print(f"Generated in {time.time() - start:.1f}s -> output_designed.wav")

print("\nDone! Check the output WAV files in this directory.")
