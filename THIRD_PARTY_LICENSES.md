# Dependências e licenças

A relação completa de versões fica em `Cargo.lock` e `package-lock.json`. As licenças abaixo correspondem aos componentes diretos de maior impacto. Antes de distribuir, inclua avisos de terceiros de todas as dependências resolvidas e confirme as permissões de cada modelo e conteúdo.

| Componente | Licença declarada | Uso |
| --- | --- | --- |
| React, Vite, React Flow | MIT | Interface e editor de mapas |
| TypeScript, Playwright | Apache-2.0 | Verificação e testes |
| Lucide | ISC | Ícones de interface |
| Inter e DM Serif Text | SIL Open Font License 1.1 | Fonte incluída com a interface |
| Tauri | MIT / Apache-2.0 | WebView e IPC desktop |
| Rusqlite e Axum | MIT | SQLite e serviços locais |
| SQLCipher Community Edition | BSD-3-Clause | Banco criptografado |
| OpenSSL 3 | Apache-2.0 | Criptografia do SQLCipher |
| Ollama 0.40.25 e llama.cpp | MIT | Runtime CPU no instalador Windows x64. Avisos em scripts/licenses/ollama*.txt |
| Qwen2.5 1.5B Instruct | Apache-2.0 | Modelo opcional baixado sob solicitação via Ollama |
| VERO (dictionary-pt 4.0.0) | MPL-2.0 ou LGPL-3.0 | Vocabulário e flexões do português brasileiro |
| Hunspell 1.7.3 e bindings @farscrl/hunspell-wasm 1.0.1 | Hunspell sob MPL/GPL/LGPL, bindings MIT | Revisão ortográfica offline |
| Silero VAD 6.2 | MIT | Detecção local de voz antes da transcrição |
| Transformers.js 4.3.2 e ONNX Runtime Web | Apache-2.0 e MIT | Execução do Voxtral no navegador |
| [Voxtral Mini 4B Realtime](https://huggingface.co/mistralai/Voxtral-Mini-4B-Realtime-2602) | Apache-2.0 | [Conversão ONNX](https://huggingface.co/onnx-community/Voxtral-Mini-4B-Realtime-2602-ONNX) baixada separadamente |
| sirv 3.0.2 | MIT | Servidor do pacote Mistral Apps |
| whisper.cpp e Whisper Small multilíngue (Q5_1) | MIT | Transcrição local no Windows e leitura opcional do modelo no navegador |
| @fugood/node-whisper-wasm 1.2.0-rc.3 | MIT | Motor WebAssembly de uma thread em apps/auth/public/whisper/local |

A arquitetura observou o repositório [google-meet-captions-exporter](https://github.com/nikooo777/google-meet-captions-exporter) em `ae70f8a`. O checkout consultado não apresentou um arquivo de licença. O Recall implementa seu próprio adaptador e não incorpora código ou recursos gráficos daquele repositório.

[Agent Skills](https://agentskills.io/specification) é uma referência conceitual. O formato declarativo local é documentado em [Guia do usuário](docs/USER_GUIDE.md).

O modelo [NVIDIA Parakeet TDT 0.6B v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) é distribuído sob CC BY 4.0. O Recall usa a conversão ONNX INT8 de ysdede e parakeet.js 1.4.4 (MIT). [Créditos e licenças](apps/auth/public/parakeet-license.txt).
