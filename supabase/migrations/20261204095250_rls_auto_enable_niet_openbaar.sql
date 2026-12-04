-- Supabase-hulpfunctie die RLS automatisch aanzet op nieuwe tabellen.
-- Hij werkt als event trigger en hoeft niet via de API aanroepbaar te zijn.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
