# Nina

A Nina atende os leads da empresa no WhatsApp, qualifica e passa para a equipe na hora certa. Feita no [Lovable](https://lovable.dev), com o Lovable Cloud.

O passo a passo depois do remix e as regras para evoluir o projeto estão no `CLAUDE.md`, seção "Depois do remix".

## Rodar no computador

Precisa do Node.js 22 (ver `.nvmrc`). O `.env` aponta para o banco da sua cópia: o que você fizer logado grava dado de verdade.

```sh
npm i
npm run dev      # o app
npm test         # os testes (montam um banco local a partir de src/test/banco/base/)
npm run build    # o build
```
