import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://www.tradifive.in",
  "https://tradifive.in",
  "https://fialgo-connect-main.vercel.app",
];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
}

// Generate a cryptographically strong temporary password
function generateTempPassword(length = 16) {
  const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*_-+=";
  const randomValues = new Uint32Array(length);
  crypto.getRandomValues(randomValues);
  let password = "";
  for (let i = 0; i < length; ++i) {
    password += charset.charAt(randomValues[i] % charset.length);
  }
  return password;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return new Response(JSON.stringify({ error: "Server misconfigured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

    // 1. Authenticate the requesting admin from the JWT
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "").trim();
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify caller is an active HR Manager, CEO, or Super Admin
    const { data: adminProfile, error: profileError } = await supabaseAdmin
      .from("admin_profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profileError ||
      !adminProfile ||
      adminProfile.is_active === false ||
      !['ceo', 'hr_manager', 'super_admin'].includes(adminProfile.role)
    ) {
      return new Response(JSON.stringify({ error: "Forbidden: Insufficient HR/Admin privileges" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Parse request body
    const body = await req.json().catch(() => ({}));
    const { email, full_name, department, role_level } = body;

    if (!email || !full_name) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Smart Role Mapping — strictly enforce hierarchy (hr_manager CANNOT create ceo/super_admin!)
    let targetRole = "employee";
    const level = role_level?.toLowerCase();
    const dept = department?.toLowerCase();

    if (level === "ceo") {
      if (!['ceo', 'super_admin'].includes(adminProfile.role)) {
        return new Response(JSON.stringify({ error: "Forbidden: Only CEO/Super Admin can provision CEO accounts" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      targetRole = "ceo";
    } else {
      if (dept === "technology") targetRole = "technical_lead";
      else if (dept === "operations" || dept === "ops") targetRole = "operations_executive";
      else if (dept === "trading & risk" || dept === "risk") targetRole = "risk_executive";
      else if (dept === "finance" || dept === "finance & compliance") targetRole = "finance_executive";
      else if (dept === "content & marketing" || dept === "content") targetRole = "community_manager";
      else if (dept === "hr & people" || dept === "hr") targetRole = "hr_manager";
      else if (dept === "support") targetRole = "support_executive";
      else if (dept === "sales") targetRole = "sales_executive";
    }

    if (
      ['ceo', 'super_admin', 'hr_manager', 'finance_executive'].includes(targetRole) &&
      !['ceo', 'super_admin'].includes(adminProfile.role)
    ) {
      return new Response(
        JSON.stringify({ error: "Forbidden: Only CEO/Super Admin can provision executive/HR/finance roles" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const tempPassword = generateTempPassword();

    // 4. Create the user in auth.users
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: String(email).trim().toLowerCase(),
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: String(full_name).trim(),
        department: String(department || '').trim(),
        needs_password_change: true,
      },
    });

    if (createError || !newUser?.user) {
      console.error("Error creating user:", createError);
      return new Response(JSON.stringify({ error: "Failed to provision user account" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: upsertErr } = await supabaseAdmin.from("admin_profiles").upsert({
      id: newUser.user.id,
      email: String(email).trim().toLowerCase(),
      full_name: String(full_name).trim(),
      role: targetRole,
      is_active: true,
    });

    if (upsertErr) {
      console.error("admin_profiles upsert failed:", upsertErr);
      return new Response(JSON.stringify({ error: "Failed to assign admin profile role" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        email: String(email).trim().toLowerCase(),
        tempPassword: tempPassword,
        userId: newUser.user.id,
        role: targetRole,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("provision-employee error:", err);
    return new Response(JSON.stringify({ error: "Internal Server Error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
