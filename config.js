// Ligação à base de dados (Supabase). A chave "publishable" é pública por natureza.
// Com os campos vazios, a app corre em modo de teste e guarda tudo só neste browser.
window.PDA_CONFIG = {
  supabaseUrl: "https://uogvtidqrphxlqhwemcy.supabase.co",
  supabaseKey: "sb_publishable_nO1lJEB7bPvBo5ssE_ASWA_vDmBY7_C",
  // Jogos ao vivo (trivia, missões, pontos). Vazio = desligados, e o resto da app funciona na mesma.
  liveUrl: "wss://party-live.goncalo25.workers.dev/live",
  // Meia-noite em Portugal continental.
  midnight: "2027-01-01T00:00:00+00:00"
};
