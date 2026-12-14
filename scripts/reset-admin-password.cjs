
const { createClient } = require("@supabase/supabase-js");
const readline = require("readline");

require("dotenv").config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !secretKey) {
  console.error("Missing Supabase URL or secret key in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question("Enter the new administrator password: ", async (password) => {
  rl.close();

  if (!password || password.length < 12) {
    console.error("Password must be at least 12 characters.");
    process.exit(1);
  }

  const { data, error: listError } =
    await supabase.auth.admin.listUsers();

  if (listError) {
    console.error("Could not retrieve users:", listError.message);
    process.exit(1);
  }

  const user = data.users.find(
    (u) =>
      u.email?.toLowerCase() ===
      "medcraft.telehealthacademy@gmail.com"
  );

  if (!user) {
    console.error("Administrator account not found.");
    process.exit(1);
  }

  const { error } = await supabase.auth.admin.updateUserById(
    user.id,
    { password }
  );

  if (error) {
    console.error("Password update failed:", error.message);
    process.exit(1);
  }

  console.log("Administrator password updated successfully.");
  console.log("The existing administrator account and role remain unchanged.");
  process.exit(0);
});
