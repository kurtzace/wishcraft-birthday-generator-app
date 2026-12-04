# Wishcraft (By Kurtzace)

Public frontend repository for a private, browser-only birthday and anniversary message generator. The adjacent `../data` directory is deliberately not part of this repository and must never be copied into it.

Repository: https://github.com/kurtzace/wishcraft-birthday-generator-app  
Deployed application: https://kurtzace.github.io/wishcraft-birthday-generator-app/

## Run
```bash
npm ci --legacy-peer-deps
npm run dev
```
Open http://localhost:5173/wishcraft-birthday-generator-app/ after Vite starts. Generation needs a WebGPU-capable browser. The first generation downloads the configured 4-bit MLC model and runs it in a worker; no hosted inference is used. Set `VITE_MODEL_ID` only to a supported MLC model ID.

## Private corpus workflow
```bash
python3 scripts/extract_messages.py --input-dir ../data
python3 scripts/curate_poetry.py --data-dir ../data
```
Both outputs are review-only and retain original names/message text for better personalization. Approve only birthday/anniversary-relevant messages with permission and rights metadata, then generate JSONL outside Git. Do not upload WhatsApp, Kaggle, Folger, or training outputs to the public repository.

## Training
Training data and checkpoints stay local and are ignored by Git.

```bash
python3 -m venv .venv
.venv/bin/pip install -r training/requirements.txt
.venv/bin/python scripts/extract_messages.py --input-dir ../data
.venv/bin/python scripts/build_training_jsonl.py
TRAIN_DATA=artifacts/approved_train.jsonl OUTPUT_DIR=training/output/adapter \
  .venv/bin/python training/train_qlora.py
```

QLoRA requires a CUDA-capable GPU for 4-bit bitsandbytes training. Apple Silicon can prepare the dataset but should use a CUDA/Colab runner for the training command. Do not disable TLS validation when downloading the base model; configure the machine’s trusted CA instead.

After training, merge the adapter with its matching base model:

```bash
BASE_MODEL=Qwen/Qwen3-0.6B \
ADAPTER_DIR=training/output/adapter \
MERGED_DIR=training/output/merged \
.venv/bin/python training/merge_adapter.py
```

Test the merged model locally (Windows PowerShell):

```powershell
.\.venv\Scripts\python.exe -c "
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM

model_dir = 'training/output/merged'
tok = AutoTokenizer.from_pretrained(model_dir)
model = AutoModelForCausalLM.from_pretrained(model_dir, dtype=torch.float16, device_map='auto')

messages = [{'role': 'user', 'content': 'Generate Birthday message for my wife Avnika Bhandari - special place in my heart'}]
text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
inputs = tok(text, return_tensors='pt').to(model.device)
out = model.generate(**inputs, max_new_tokens=200, do_sample=True, temperature=0.7, top_p=0.9)
print(tok.decode(out[0][inputs['input_ids'].shape[1]:], skip_special_tokens=True))
"
```

Convert the merged Hugging Face checkpoint with MLC tooling to a browser-compatible 4-bit WebLLM package. QLoRA adapter files and bitsandbytes checkpoints are not browser-loadable by themselves.

## S3 model artifacts
The default model bucket is `kurtzace-public-llms` in `ap-south-1`. It already exists; import it into Terraform state before using Terraform to manage it. The deployed GitHub Pages origin is `https://kurtzace.github.io` (the repository path is not part of the CORS origin). Provide the repository identity and existing GitHub OIDC provider ARN:

```bash
cd infra/model-artifacts
terraform init
terraform import aws_s3_bucket.models kurtzace-public-llms
terraform apply
```

The GitHub Pages workflow publishes `dist/` on pushes to `main`. Enable **Settings → Pages → Source: GitHub Actions** in the repository. The Vite base path is `/wishcraft-birthday-generator-app/`.

Place the MLC-converted model outside the repository at this S3 layout:

```text
s3://kurtzace-public-llms/models/birthday-wish-qwen3-0.6B-q4f16_1-MLC/mlc-chat-config.json
s3://kurtzace-public-llms/models/birthday-wish-qwen3-0.6B-q4f16_1-MLC/ndarray-cache.json
s3://kurtzace-public-llms/models/birthday-wish-qwen3-0.6B-q4f16_1-MLC/params_shard_*.bin
s3://kurtzace-public-llms/models/birthday-wish-qwen3-0.6B-q4f16_1-MLC/tokenizer.*
s3://kurtzace-public-llms/models/birthday-wish-qwen3-0.6B-q4f16_1-MLC/model.wasm
s3://kurtzace-public-llms/models/manifest.json
```

Only `models/*` is public-read. Never upload corpora, logs, adapters, or credentials. `manifest.json` must list every object and SHA-256 hash.

## GitHub Actions model loading
Because the model objects are public-read, the verification and Pages workflows download `manifest.json` over HTTPS with `curl`; they need no AWS credentials, OIDC permissions, or AWS CLI. Configure these GitHub **Variables**, not secrets:

| Variable | Value |
|---|---|
| `MODEL_BUCKET` | `kurtzace-public-llms` |
| `AWS_REGION` | `ap-south-1` |
| `MODEL_ID` | `birthday-wish-qwen3-0.6B-q4f16_1-MLC` |

The workflow sets `VITE_MODEL_ARTIFACT_BASE_URL` to `https://BUCKET.s3.REGION.amazonaws.com/models`. At runtime, WebLLM fetches the selected model and `model.wasm` directly from that public read-only S3 prefix; no AWS key is shipped to the browser. Ensure S3 CORS allows the deployed app origin before release.

AWS OIDC is reserved for a separate protected publishing workflow that uploads verified model artifacts. It is not required to read public model files.

## Privacy
Generated history stays in IndexedDB and can be individually or fully deleted. The app renders user/model output as text, not HTML. Deploy over HTTPS with CSP and other headers.


## references
https://www.parivaarpro.in/hindi-rishte-ke-naam

