// Ligação à base de dados do mural (Supabase).
// A "publishable/anon key" é pública por natureza: só permite o que as regras da base de dados deixam.
// Se estes campos estiverem vazios, o site corre em "modo de demonstração" (guarda só neste browser).
window.JAL_CONFIG = {
  supabaseUrl: "",
  supabaseKey: ""
};
