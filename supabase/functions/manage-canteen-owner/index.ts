import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response({ error: 'Method not allowed.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response({ error: 'Supabase function credentials are not configured.' }, 500);
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return response({ error: 'Authentication required.' }, 401);
  }

  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData.user) {
    return response({ error: 'Invalid session.' }, 401);
  }

  const { data: isAdmin, error: adminError } = await caller.rpc('is_admin');
  if (adminError || isAdmin !== true) {
    return response({ error: 'Super Admin access required.' }, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return response({ error: 'Invalid JSON body.' }, 400);
  }

  const service = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const action = body.action;

  if (action === 'create_owner') {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const canteenId = isUuid(body.canteenId) ? body.canteenId : null;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return response({ error: 'Enter a valid owner email address.' }, 400);
    }
    if (password.length < 8) {
      return response({ error: 'Password must be at least 8 characters.' }, 400);
    }
    if (fullName.length < 2) {
      return response({ error: 'Enter the owner full name (at least 2 characters).' }, 400);
    }

    const baseUsername =
      email
        .split('@')[0]
        ?.replace(/[^a-zA-Z0-9_]/g, '_')
        .replace(/^[^a-zA-Z]+/, '')
        .slice(0, 14) || 'canteen';
    const generatedUsername = `${baseUsername}_${Math.floor(1000 + Math.random() * 9000)}`;

    const { data: created, error: createError } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        username: generatedUsername,
      },
    });

    if (createError || !created.user) {
      return response({ error: createError?.message ?? 'Could not create owner account.' }, 400);
    }

    const ownerId = created.user.id;

    // Ensure profile exists and has canteen_owner role (include email for profiles NOT NULL constraint)
    const { data: existingProfile, error: existingProfileError } = await service
      .from('profiles')
      .select('id')
      .eq('id', ownerId)
      .maybeSingle();

    if (existingProfileError) {
      await service.auth.admin.deleteUser(ownerId);
      return response({ error: `Could not verify owner profile: ${existingProfileError.message}` }, 500);
    }

    const { error: profileError } = existingProfile
      ? await service
          .from('profiles')
          .update({
            email,
            full_name: fullName,
            role: 'canteen_owner',
          })
          .eq('id', ownerId)
      : await service.from('profiles').insert({
          id: ownerId,
          email,
          full_name: fullName,
          username: generatedUsername,
          role: 'canteen_owner',
        });

    if (profileError) {
      await service.auth.admin.deleteUser(ownerId);
      return response({ error: `Could not create owner profile: ${profileError.message}` }, 500);
    }

    // If assigning to a canteen that already has an owner, clear previous owner assignment cleanly
    if (canteenId) {
      await service.from('canteen_owners').update({ canteen_id: null }).eq('canteen_id', canteenId);
      await service.from('canteens').update({ owner_id: ownerId }).eq('id', canteenId);
    }

    const { data: ownerRow, error: ownerInsertError } = await service
      .from('canteen_owners')
      .insert({
        user_id: ownerId,
        canteen_id: canteenId,
        email,
        full_name: fullName,
        is_active: true,
      })
      .select('*')
      .single();

    if (ownerInsertError) {
      if (canteenId) {
        await service.from('canteens').update({ owner_id: null }).eq('id', canteenId);
      }
      await service.auth.admin.deleteUser(ownerId);
      return response({ error: ownerInsertError.message }, 500);
    }

    return response({ owner: ownerRow });
  }

  if (action === 'assign_canteen') {
    const ownerUserId = body.ownerUserId;
    const canteenId = body.canteenId === null ? null : isUuid(body.canteenId) ? body.canteenId : undefined;

    if (!isUuid(ownerUserId) || canteenId === undefined) {
      return response({ error: 'Valid ownerUserId and canteenId (or null) are required.' }, 400);
    }

    // Detach this owner from any previous canteen first
    await service.from('canteens').update({ owner_id: null }).eq('owner_id', ownerUserId);

    if (canteenId) {
      await service.from('canteen_owners').update({ canteen_id: null }).eq('canteen_id', canteenId);
      const { error: canteenErr } = await service
        .from('canteens')
        .update({ owner_id: ownerUserId })
        .eq('id', canteenId);
      if (canteenErr) return response({ error: canteenErr.message }, 500);
    }

    const { data: updatedOwner, error: ownerErr } = await service
      .from('canteen_owners')
      .update({ canteen_id: canteenId })
      .eq('user_id', ownerUserId)
      .select('*')
      .single();

    if (ownerErr) return response({ error: ownerErr.message }, 500);
    return response({ owner: updatedOwner });
  }

  if (action === 'set_owner_active') {
    const ownerUserId = body.ownerUserId;
    const isActive = body.isActive;
    if (!isUuid(ownerUserId) || typeof isActive !== 'boolean') {
      return response({ error: 'Valid ownerUserId and boolean isActive are required.' }, 400);
    }

    const { error: authBanErr } = await service.auth.admin.updateUserById(ownerUserId, {
      ban_duration: isActive ? 'none' : '876000h',
    });
    if (authBanErr) return response({ error: authBanErr.message }, 500);

    const { data: updatedOwner, error: ownerErr } = await service
      .from('canteen_owners')
      .update({ is_active: isActive })
      .eq('user_id', ownerUserId)
      .select('*')
      .single();

    if (ownerErr) return response({ error: ownerErr.message }, 500);
    return response({ owner: updatedOwner });
  }

  return response({ error: 'Unknown action.' }, 400);
});
