import { json } from '@sveltejs/kit';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$env/static/public';

/** Waarmee de minigames verbinden. Dit zijn de openbare gegevens die elke pagina van de app al bevat. */
export const GET = () => json({ url: PUBLIC_SUPABASE_URL, sleutel: PUBLIC_SUPABASE_ANON_KEY });
