# Como gerar o executável com Electron

Este projeto já está configurado com **Electron** e **electron-builder** para gerar executáveis desktop (Windows, macOS e Linux) mantendo os dados de estoque salvos localmente no computador.

## Pré-requisitos na sua máquina

- [Node.js](https://nodejs.org/) (versão 20 ou superior)

## 1. Instalar as dependências

Após baixar/exportar o projeto para o seu computador, abra o terminal na pasta do projeto e execute:

```bash
npm install
```

## 2. Testar em modo desktop (desenvolvimento)

Para abrir o aplicativo dentro de uma janela Electron com recarregamento em tempo real:

```bash
npm run electron:dev
```

Para testar a versão de produção localmente no Electron sem gerar o instalador:

```bash
npm run electron:start
```

## 3. Gerar o executável

Os arquivos gerados ficam salvos na pasta **`release/`**.

- **Para o sistema operacional atual (Windows, macOS ou Linux):**
  ```bash
  npm run electron:build
  ```
- **Windows (instalador `.exe` + executável portátil `.exe`):**
  ```bash
  npm run electron:build:win
  ```
- **macOS (`.dmg`):**
  ```bash
  npm run electron:build:mac
  ```
- **Linux (`.AppImage` e `.deb`):**
  ```bash
  npm run electron:build:linux
  ```

> **Dica:** Para gerar o executável do Windows (`.exe`), rode o comando em um computador Windows. Para macOS (`.dmg`), rode em um Mac.

## 4. Ícone personalizado (opcional)

Para trocar o ícone padrão do executável, adicione uma imagem PNG quadrada (mínimo `512x512` px) em:

```text
electron/resources/icon.png
```

O `electron-builder` converte automaticamente o arquivo para `.ico` (Windows) e `.icns` (macOS) ao gerar o pacote.
