## Extensão de legendas para a versão web

O clique no ícone permite executar o adaptador na aba atual do Meet. A captura só inicia pelo botão de autorização e termina ao exportar ou fechar a aba. O texto fica em memória. O arquivo TXT usa o importador de transcrições do site. O adaptador reconhece regiões de legendas identificadas em inglês ou português.

Para reconstruir o ZIP em um ambiente com esbuild e zip, execute na raiz do repositório:

```sh
stage=$(mktemp -d)
node_modules/.bin/esbuild apps/meet-web/capture.ts --bundle --format=iife --outfile="$stage/capture.js"
cp apps/meet-web/manifest.json apps/meet-web/background.js "$stage/"
zip -j apps/auth/public/Recall-Meet.zip "$stage/capture.js" "$stage/manifest.json" "$stage/background.js"
```
