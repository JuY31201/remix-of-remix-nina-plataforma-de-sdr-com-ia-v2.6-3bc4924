import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

// A pasta dos documentos internos só existe no repositório de desenvolvimento. A versão que o membro
// recebe é um remix em que um rascunho do agente do Lovable apaga a pasta e as linhas que a citam.
// Este teste garante que esse rascunho só tem duas linhas para apagar (uma no CLAUDE.md e uma no
// AGENTS.md da raiz, com o texto exato abaixo) e que nada que o app usa para rodar, compilar ou testar
// mora na pasta. O nome é montado aos pedaços para que este arquivo não seja, ele mesmo, uma linha que
// cita a pasta. Colado a uma palavra (o código de erro "erro" + nome), não é citação.
const NOME = ["_", "interno"].join("");
const CITA = new RegExp(`(^|[^A-Za-z0-9])${NOME}`);
const RAIZ = resolve(__dirname, "../..");

/**
 * As únicas linhas de fora que podem citar a pasta. Com a pasta (desenvolvimento), cada uma aparece uma
 * vez: sem ela, o agente não acha as instruções da equipe. Sem a pasta (a cópia do membro), nenhuma.
 */
const PERMITIDAS: Record<string, string> = {
  "CLAUDE.md": `@${NOME}/desenvolvimento.md`,
  "AGENTS.md": `Instruções de desenvolvimento: \`${NOME}/AGENTS.md\`.`,
};

/** Código e configuração. Dentro da pasta, só os scripts da equipe (nenhum é usado pelo app). */
const CODIGO = /(\.([mc]?[jt]sx?|sql|json|jsonc|css|toml|sh|bash|ya?ml|lock|env)$|(^|\/)\.env)/i;
const SCRIPTS_DA_EQUIPE = `${NOME}/scripts/`;

const PULAR = new Set([
  "node_modules",
  ".git",
  "dist",
  ".output",
  ".vinxi",
  ".tanstack",
  ".nitro",
  ".claude",
]);

function arquivos(): string[] {
  try {
    return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
      cwd: RAIZ,
      encoding: "utf8",
      maxBuffer: 1e8,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\0")
      .filter(Boolean);
  } catch {
    // sem git (uma cópia baixada sem o histórico): percorre a pasta, sem o que não vai para o remix
    const lista: string[] = [];
    const andar = (dir: string) => {
      for (const nome of readdirSync(dir)) {
        if (PULAR.has(nome)) continue;
        const caminho = join(dir, nome);
        if (statSync(caminho).isDirectory()) andar(caminho);
        else lista.push(relative(RAIZ, caminho).split("\\").join("/"));
      }
    };
    andar(RAIZ);
    return lista;
  }
}

function texto(rel: string): string | null {
  const caminho = join(RAIZ, rel);
  try {
    const info = statSync(caminho);
    if (!info.isFile() || info.size > 20e6) return null;
    const buf = readFileSync(caminho);
    return buf.includes(0) ? null : buf.toString("utf8");
  } catch {
    return null; // apagado no disco e ainda no índice
  }
}

const todos = arquivos();
const dentro = (f: string) => f.split("/")[0] === NOME;

describe("pasta interna isolada", () => {
  it("fora dela, só as duas linhas permitidas a citam", () => {
    const citacoes: string[] = [];
    const permitidas: Record<string, number> = {};
    for (const f of todos.filter((f) => !dentro(f))) {
      const t = texto(f);
      if (t === null || !CITA.test(t)) continue;
      t.split("\n").forEach((linha, i) => {
        if (!CITA.test(linha)) return;
        if (PERMITIDAS[f] !== undefined && linha.trimEnd() === PERMITIDAS[f]) {
          permitidas[f] = (permitidas[f] ?? 0) + 1;
          return;
        }
        citacoes.push(`${f}:${i + 1}: ${linha.trim()}`);
      });
    }
    expect(citacoes).toEqual([]);
    // a pasta conta pelo disco (apagada e ainda no índice do git não conta)
    const temPasta = existsSync(join(RAIZ, NOME));
    for (const f of Object.keys(PERMITIDAS))
      expect([f, permitidas[f] ?? 0]).toEqual([f, temPasta ? 1 : 0]);
    // e as linhas apontam para documentos que existem
    if (temPasta)
      for (const doc of ["desenvolvimento.md", "AGENTS.md"])
        expect([doc, existsSync(join(RAIZ, NOME, doc))]).toEqual([doc, true]);
  });

  it("dentro dela não há código nem configuração, fora os scripts da equipe", () => {
    expect(
      todos.filter((f) => dentro(f) && CODIGO.test(f) && !f.startsWith(SCRIPTS_DA_EQUIPE)),
    ).toEqual([]);
  });
});
