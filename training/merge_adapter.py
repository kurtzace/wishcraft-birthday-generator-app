"""Merge a reviewed QLoRA adapter into its matching base for later MLC conversion."""
import os
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

base = os.environ["BASE_MODEL"]
adapter = os.environ.get("ADAPTER_DIR", "training/output/adapter")
output = os.environ.get("MERGED_DIR", "training/output/merged")
model = AutoModelForCausalLM.from_pretrained(base, torch_dtype="auto", device_map="cpu")
PeftModel.from_pretrained(model, adapter).merge_and_unload().save_pretrained(output, safe_serialization=True)
AutoTokenizer.from_pretrained(base).save_pretrained(output)
print(f"Merged checkpoint written to {output}. Convert it using MLC LLM tooling; do not upload this directory to Git.")
