# Birthday Wish Qwen3 Model Cards

This tracked document is the source copy of the model cards placed beside the
generated artifacts in `training/output/`. The checkpoints and generated MLC
weights remain excluded from Git.

Replace `YOUR_NAMESPACE` with the Hugging Face account or organization before
publishing.

## Birthday Wish Qwen3 0.6B

### Summary

Birthday Wish Qwen3 0.6B is a supervised fine-tune of
[Qwen/Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) for personalized
birthday, anniversary, and other occasion messages.

It accepts a structured request containing information such as the recipient,
relationship, tone, interests, and occasion. The application asks it to
produce two original, card-ready messages.

The merged Transformers checkpoint is published as:

`YOUR_NAMESPACE/birthday-wish-qwen3-0.6B`

### Intended use

Use this model for drafting occasion messages that a person reviews before
sending. It is not intended for automated decisions, impersonation, deceptive
outreach, spam, harassment, or medical, legal, financial, or emergency
communication.

### Output contract

The application requests:

```json
{"messages":["first message","second message"]}
```

Supported length targets:

| Class | Target |
|---|---:|
| `micro` | under 160 characters |
| `short` | under 400 characters |
| `medium` | under 1,000 characters |
| `long` | under 2,000 characters |

These are prompt-level targets and must be validated by the consuming
application.

### Transformers usage

```python
from transformers import AutoModelForCausalLM, AutoTokenizer

model_id = "YOUR_NAMESPACE/birthday-wish-qwen3-0.6B"
tokenizer = AutoTokenizer.from_pretrained(model_id)
model = AutoModelForCausalLM.from_pretrained(
    model_id, torch_dtype="auto", device_map="auto"
)

messages = [{
    "role": "user",
    "content": (
        'Create exactly two original birthday messages for Priya, my sister. '
        'Tone: warm and playful. Keep each under 400 characters. '
        'Return only JSON: {"messages":["first message","second message"]}.'
    ),
}]
prompt = tokenizer.apply_chat_template(
    messages, tokenize=False, add_generation_prompt=True
)
inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
outputs = model.generate(
    **inputs, max_new_tokens=220, do_sample=True,
    temperature=0.8, top_p=0.9
)
print(tokenizer.decode(
    outputs[0][inputs["input_ids"].shape[1]:],
    skip_special_tokens=True,
))
```

### Training details

- Base: `Qwen/Qwen3-0.6B`
- Method: supervised fine-tuning with QLoRA
- Training load: 4-bit NF4
- Adapter computation: float16
- LoRA rank/alpha/dropout: 16 / 32 / 0.05
- Target modules: `q_proj`, `k_proj`, `v_proj`, `o_proj`,
  `gate_proj`, `up_proj`, `down_proj`
- Epochs: 3
- Per-device batch size: 1
- Gradient accumulation: 8
- Learning rate: `2e-4`
- Maximum sequence length: 512 tokens
- Optimizer: paged AdamW 8-bit
- Gradient checkpointing: enabled

The adapter was merged into the matching base model before release.

### Data, privacy, and limitations

Training examples were manually approved for occasion-message use. Every
source must have documented provenance and permission or a compatible license
for fine-tuning and derivative distribution.

Do not publish the source corpus, private messages, logs, or identifying
examples. Audit the training data and generated samples for personal
information, memorized text, and unclear redistribution rights.

The model may be repetitive, incomplete, awkward, or factually inventive.
JSON formatting and character limits are not guaranteed. Quality varies by
language, culture, and relationship description. Always review output.

### License and attribution

The model is based on Qwen3 and is subject to the applicable Qwen license,
attribution requirements, and training-data obligations. Confirm that all
training sources permit public derivative-model distribution before publishing.

## Birthday Wish Qwen3 0.6B — WebLLM / MLC

### Summary

This is the browser-compatible MLC/WebLLM conversion of the merged model above:

`YOUR_NAMESPACE/birthday-wish-qwen3-0.6B-q4f16_1-MLC`

It runs locally in a WebGPU-capable browser after download and does not
require a hosted inference API.

### Package contents

The repository should contain:

```text
mlc-chat-config.json
ndarray-cache.json
params_shard_*.bin
tokenizer.*
model.wasm
```

Do not load this package with Transformers. Use WebLLM or another MLC runtime.

### Conversion details

- Quantization: `q4f16_1`
- Target: WebAssembly/WebGPU
- Conversation template: `qwen3_8_nothink`
- Intended context window: 2,048 tokens

The no-thinking template prevents user-facing reasoning traces from appearing
in birthday messages.

### WebGPU requirements

Users need a current WebGPU-capable browser, hardware acceleration, HTTPS in
deployed environments, and sufficient GPU memory and browser storage. The
initial use downloads and caches the model package.

Applications should initialize WebLLM in a Web Worker, show download progress,
handle WebGPU failures, validate JSON, enforce hard length limits, and avoid
logging prompts or generated messages.

### Privacy and security

Inference runs locally in the browser after the model is downloaded. The model
package must be hosted with public read-only access and appropriate CORS.
Application history, browser caches, diagnostics, and hosting access logs may
still contain user information depending on the deployment.

### License and attribution

This package remains subject to the Qwen base-model license, attribution
requirements, and the obligations of all training data used to create the
fine-tune. Confirm those obligations before making the repository public.
