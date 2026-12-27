# Short Fabric

Turns a clip into a vertical split-screen short: the clip on top, a generated background below, Armenian captions in the middle. Everything runs in the browser; videos never leave the device.

Static site, no build step. Serve the folder over HTTP and open `index.html`.

- `js/backgrounds.js`: generated backgrounds, `make(seed)` with fixed 1/60 s steps
- `js/compose.js`: draws one frame, shared by the preview and the export
- `js/media.js`: reads the file and writes the MP4 (WebCodecs through Mediabunny)
- `js/asr-worker.js`: Armenian speech recognition (ONNX Runtime Web)
- `js/asr-precise.js`: slower, more accurate recognition with the model cut into eight parts to fit a phone's memory

## Third-party

- Speech model: [Chepr 2 Armenian](https://huggingface.co/cqwerity/chepr-armenian-2-onnx), CC BY 4.0, a fine-tune of [Lapillus-v2](https://huggingface.co/davitlive5/Lapillus-v2) by davitlive5, from NVIDIA's [stt_hy_fastconformer_hybrid_large_pc](https://huggingface.co/nvidia/stt_hy_fastconformer_hybrid_large_pc). Downloaded by the browser at first use. `js/vocab.json` is the model's vocabulary.
- Accurate mode: [GigaAM Multilingual v2](https://huggingface.co/ai-sage/GigaAM-Multilingual-v2), MIT, Copyright (c) 2026 Giga. The 4-bit encoder weights come from [gaber/gigaam-multilingual-v2-web-onnx](https://huggingface.co/gaber/gigaam-multilingual-v2-web-onnx) at first use; `models/` holds its simplified graph, cut into parts, and a decoder derived from [istupakov/gigaam-multilingual-v2-onnx](https://huggingface.co/istupakov/gigaam-multilingual-v2-onnx).
- [Mediabunny](https://github.com/Vanilagy/mediabunny) and its AAC encoder extension 1.66.8, MPL 2.0; the encoder contains a WebAssembly build of FFmpeg.
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT
- [Noto Sans Armenian](https://github.com/notofonts/armenian), SIL Open Font License 1.1
