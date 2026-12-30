// Connection to the database (Supabase). The "publishable" key is public by design.
// With empty fields, the app runs in test mode and keeps everything in this browser.
window.PDA_CONFIG = {
  supabaseUrl: "https://uogvtidqrphxlqhwemcy.supabase.co",
  supabaseKey: "sb_publishable_nO1lJEB7bPvBo5ssE_ASWA_vDmBY7_C",
  // Live games (trivia, missions, points). Empty = off, and the rest of the app still works.
  liveUrl: "wss://party-live.goncalo25.workers.dev/live",
  // Midnight in mainland Portugal.
  midnight: "2027-01-01T00:00:00+00:00"
};
