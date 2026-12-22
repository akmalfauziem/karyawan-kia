const SUPABASE_URL = "https://rntoddeiogdsscqauxvv.supabase.co";
const SUPABASE_KEY = "sb_publishable_7qEmpxtySjrrgDHoUCsmIA_YmsltJxb";
const TABLE_NAME = "db_karyawan";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

function escapeHtml(val) {
  if (val === null || val === undefined) return "";
  return String(val)
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, "");
}
