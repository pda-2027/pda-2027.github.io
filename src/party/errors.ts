/** The codes are the database's own, and the sentences are for the guests. */
const SENTENCES = {
  papel_ocupado: "Este papel já foi aberto noutro telemóvel. Fala com o narrador.",
  sem_papel: "Não tens papel nesta ronda.",
  poucos_jogadores: "Faltam pessoas. São precisas 5 com um mafioso, já com o narrador, e mais 2 por cada mafioso extra.",
  nao_narrador: "Só o narrador desta ronda pode ver os papéis.",
  missao_ocupada: "Esta missão já foi aberta noutro telemóvel. Pede ao admin para libertar o teu nome.",
  missao_ja_trocada: "Já usaste a tua troca. Ficas com esta missão.",
  missao_aprovada: "Esta missão já está aprovada.",
  sem_missoes: "Não há mais missões para dar. Fala com o admin.",
  codigo_invalido: "Esse não é o código da festa. Confirma na mensagem do convite.",
  anfitriao_invalido: "Esse não é o código de admin.",
  nome_invalido: "Escreve um nome com 2 a 30 letras.",
  texto_invalido: "O texto tem de ter entre 2 e 280 caracteres.",
  demasiados: "Já deixaste muitas entradas. Dá lugar aos outros!",
  festa_cheia: "A lista já está cheia. Fala com o admin.",
  pessoa_desconhecida: "O teu registo foi apagado. Regista-te outra vez.",
} as const;

export type ErrorCode = keyof typeof SENTENCES;
const CODES = Object.keys(SENTENCES) as ErrorCode[];

/** The database puts the reason somewhere inside the message. */
export function codeOf(error: unknown): ErrorCode | undefined {
  const text = error instanceof Error ? error.message : "";
  return CODES.find((code) => text.includes(code));
}

export function explain(error: unknown): string {
  const code = codeOf(error);
  return code ? SENTENCES[code] : "Não deu para ligar à festa. Verifica a internet e tenta outra vez.";
}
