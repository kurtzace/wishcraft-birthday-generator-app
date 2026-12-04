"""QLoRA SFT for a supported Qwen base. Input JSONL must be manually approved."""
import os
from datasets import load_dataset
from peft import LoraConfig, TaskType
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import SFTConfig, SFTTrainer
import torch

BASE = os.getenv("BASE_MODEL", "Qwen/Qwen3-0.6B")
DATA = os.getenv("TRAIN_DATA", "artifacts/approved_train.jsonl")
OUT = os.getenv("OUTPUT_DIR", "training/output/adapter")
tokenizer = AutoTokenizer.from_pretrained(BASE)
tokenizer.pad_token = tokenizer.pad_token or tokenizer.eos_token
dataset = load_dataset("json", data_files=DATA, split="train")
def format_row(row):
    return {"text": tokenizer.apply_chat_template([{"role":"user","content":row["instruction"]},{"role":"assistant","content":row["output"]}], tokenize=False)}
dataset = dataset.map(format_row, remove_columns=dataset.column_names)
bnb = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype=torch.float16, bnb_4bit_use_double_quant=True)
model = AutoModelForCausalLM.from_pretrained(BASE, quantization_config=bnb, device_map="auto")
model.config.use_cache = False
trainer = SFTTrainer(model=model, train_dataset=dataset, processing_class=tokenizer,
  peft_config=LoraConfig(r=16, lora_alpha=32, lora_dropout=.05, bias="none", task_type=TaskType.CAUSAL_LM, target_modules=["q_proj","k_proj","v_proj","o_proj","gate_proj","up_proj","down_proj"]),
  args=SFTConfig(output_dir=OUT, num_train_epochs=3, per_device_train_batch_size=1, gradient_accumulation_steps=8, learning_rate=2e-4, logging_steps=5, save_total_limit=2, max_length=512, optim="paged_adamw_8bit", gradient_checkpointing=True, gradient_checkpointing_kwargs={"use_reentrant": False}))
trainer.train(); trainer.model.save_pretrained(OUT); tokenizer.save_pretrained(OUT)
