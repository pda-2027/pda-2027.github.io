const SENTENCES = {
  aparelho_diferente: "Este nome já joga noutro telemóvel. Pede ao admin para o libertar.",
  apresentador: "Quem está como admin vê as respostas, por isso não pode carregar.",
  equipa_bloqueada: "A tua equipa já falhou esta pergunta.",
  missao_terminada: "Essa missão já acabou. Vê a próxima.",
  missoes_desligadas: "As missões estão desligadas.",
  sem_sessao: "Ainda estamos a ligar. Tenta outra vez.",
  sem_equipas: "Falta sortear as equipas.",
  tarde_demais: "Alguém foi mais rápido.",
};

/** The sentence for a refusal, or nothing when the player does not need to know. */
export function explainRefusal(code) {
  return SENTENCES[code] ?? "";
}
